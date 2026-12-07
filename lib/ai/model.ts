// ═══════════════════════════════════════════════════════════
// LLM access — one place to swap providers.
// ═══════════════════════════════════════════════════════════

import { GoogleGenAI } from '@google/genai';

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

function isTransient(err: unknown) {
  const status = statusOf(err);
  if (status === 401 || status === 402 || status === 403 || status === 400) return false;
  const msg = err instanceof Error ? err.message : String(err);
  return status === 429 || status === 500 || status === 503 || /UNAVAILABLE|overloaded|ECONNRESET|fetch failed/i.test(msg);
}

function toProviderError(err: unknown): Error {
  const status = statusOf(err);
  if (status === 402) return new AiProviderError('AI provider billing: prepaid credits are exhausted. Top up the Gemini project to resume signals.', 503);
  if (status === 401 || status === 403) return new AiProviderError('AI provider rejected the API key. Check GEMINI_API_KEY.', 503);
  if (status === 429) return new AiProviderError('AI provider rate limit reached — try again in a minute.', 503);
  return err instanceof Error ? err : new Error(String(err));
}

/** Send a prompt and get raw JSON text back. Retries transient failures with backoff. */
export async function generateJson(prompt: string, opts: { temperature?: number } = {}): Promise<string> {
  const model = process.env.GEMINI_MODEL || 'gemini-2.5-flash';
  let lastError: unknown;
  for (let attempt = 1; attempt <= 3; attempt++) {
    try {
      const res = await gemini().models.generateContent({
        model,
        contents: prompt,
        config: { responseMimeType: 'application/json', temperature: opts.temperature ?? 0.2 },
      });
      return res.text || '';
    } catch (err) {
      lastError = err;
      if (attempt < 3 && isTransient(err)) {
        await new Promise((r) => setTimeout(r, attempt * 2500));
        continue;
      }
      throw toProviderError(err);
    }
  }
  throw toProviderError(lastError);
}
