// ═══════════════════════════════════════════════════════════
// LLM access — one place to swap providers.
// ═══════════════════════════════════════════════════════════

import { GoogleGenAI } from '@google/genai';
import connectDB from '@/lib/db/connect';
import AiCache from '@/lib/db/models/AiCache';

let client: GoogleGenAI | null = null;

function gemini() {
  if (!client) {
    if (!process.env.GEMINI_API_KEY) throw new Error('GEMINI_API_KEY is not set');
    client = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
  }
  return client;
}

export class AiProviderError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

function statusOf(err: unknown): number | undefined {
  const s = (err as { status?: unknown })?.status;
  return typeof s === 'number' ? s : undefined;
}

function toProviderError(err: unknown): Error {
  const status = statusOf(err);
  if (status === 402) return new AiProviderError('AI provider billing: prepaid credits are exhausted. Unlink billing from the Gemini project to use the free tier, or top up.', 503);
  if (status === 401 || status === 403) return new AiProviderError('AI provider rejected the API key. Check GEMINI_API_KEY.', 503);
  if (status === 429) return new AiProviderError('No AI model is available: free quota used up or all models busy.', 503);
  return new AiProviderError(`AI provider failed: ${err instanceof Error ? err.message : String(err)}`, 503);
}

/** Models with a free tier. Each has its own quota, so when one runs out the next one is tried. */
function modelChain(): string[] {
  const list = [process.env.GEMINI_MODEL, process.env.GEMINI_FALLBACK_MODEL, 'gemini-3.6-flash', 'gemini-3.1-flash-lite'];
  return [...new Set(list.filter((m): m is string => !!m))];
}

// Models (or the whole key) we know will refuse for a while; asking again only wastes time and quota.
const blockedUntil = new Map<string, number>();
const block = (id: string, ms: number) => blockedUntil.set(id, Date.now() + ms);
const isBlocked = (id: string) => (blockedUntil.get(id) ?? 0) > Date.now();
let keyError: Error | null = null;
let lastAnswerAt = 0;

async function readCache(key: string): Promise<string | null> {
  try {
    await connectDB();
    const hit = await AiCache.findOne({ key, expiresAt: { $gt: new Date() } }).lean();
    return hit?.text ?? null;
  } catch {
    return null;
  }
}

export interface GenerateOptions {
  temperature?: number;
  /** Reuse a saved reply for the same question. */
  cache?: { key: string; ttlSec: number };
  /** Only replies that pass are saved. */
  isValid?: (text: string) => boolean;
}

/** Free models are often overloaded, so waiting is limited per model and in total (routes may run for 60s). */
const MODEL_TIMEOUT_MS = 12_000;
const TOTAL_TIMEOUT_MS = 32_000;

/** Send a prompt and get raw JSON text back, using as few requests as possible. */
export async function generateJson(prompt: string, opts: GenerateOptions = {}): Promise<string> {
  if (opts.cache) {
    const saved = await readCache(opts.cache.key);
    if (saved) return saved;
  }
  if (isBlocked('key') && keyError) throw keyError;

  let lastError: unknown = Object.assign(new Error('quota'), { status: 429 });
  const deadline = Date.now() + TOTAL_TIMEOUT_MS;
  for (const model of modelChain()) {
    if (isBlocked(model)) continue;
    const timeout = Math.min(MODEL_TIMEOUT_MS, deadline - Date.now());
    if (timeout < 3_000) break;
    try {
      const res = await gemini().models.generateContent({
        model,
        contents: prompt,
        config: { responseMimeType: 'application/json', temperature: opts.temperature ?? 0.2, abortSignal: AbortSignal.timeout(timeout) },
      });
      const text = res.text || '';
      lastAnswerAt = Date.now();
      if (opts.cache && text && (opts.isValid?.(text) ?? true)) {
        const { key, ttlSec } = opts.cache;
        await AiCache.updateOne({ key }, { $set: { text, expiresAt: new Date(Date.now() + ttlSec * 1000) } }, { upsert: true }).catch(() => {});
      }
      return text;
    } catch (err) {
      lastError = err;
      const status = statusOf(err);
      if (status === 401 || status === 402 || status === 403) {
        // Applies to the whole key, so no other model will work either.
        keyError = toProviderError(err);
        block('key', 5 * 60_000);
        throw keyError;
      }
      const message = err instanceof Error ? err.message : String(err);
      console.warn(`[ai] ${model} failed (${status ?? 'network'}), trying the next model`);
      if (status === 429) block(model, /PerDay/i.test(message) ? 60 * 60_000 : 60_000);
      else if (status === 404) block(model, 24 * 60 * 60_000);
      else block(model, 3 * 60_000); // overloaded or too slow: use the others meanwhile
    }
  }
  throw toProviderError(lastError);
}

export type AiState = 'online' | 'ready' | 'busy' | 'off';

/** What this server really knows about the AI right now, without spending a request. */
export function aiState(): AiState {
  if (!process.env.GEMINI_API_KEY || isBlocked('key')) return 'off';
  if (modelChain().every(isBlocked)) return 'busy';
  return Date.now() - lastAnswerAt < 30 * 60_000 ? 'online' : 'ready';
}
