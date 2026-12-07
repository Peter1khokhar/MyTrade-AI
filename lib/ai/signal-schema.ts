import { z } from 'zod';

export const CONFLUENCE_KEYS = [
  'killzone',
  'htfBias',
  'midTFConfirm',
  'entryTFSetup',
  'orderBlock',
  'fvg',
  'liquidity',
  'volume',
  'trendAlign',
  'vwap',
] as const;

export type ConfluenceKey = (typeof CONFLUENCE_KEYS)[number];

const score = z.coerce.number().min(0).max(1);

/** What the model is allowed to decide. Prices are NOT part of it — those are computed in code. */
export const aiVerdictSchema = z.object({
  signal: z.enum(['BUY', 'SELL', 'HOLD']),
  confidence: z.coerce.number().min(0).max(100),
  strategy: z.string().min(1).max(80).catch('ICT / SMC'),
  reason: z.string().min(10).max(1500),
  bestTimeToEnter: z.string().max(300).catch(''),
  invalidation: z.string().max(300).catch(''),
  warnings: z.array(z.string().max(300)).max(10).catch([]),
  confluenceBreakdown: z.object(Object.fromEntries(CONFLUENCE_KEYS.map((k) => [k, score])) as Record<ConfluenceKey, typeof score>),
});

export type AiVerdict = z.infer<typeof aiVerdictSchema>;

/** Extract and validate the model's JSON. Returns a readable error instead of throwing. */
export function parseAiVerdict(text: string): { ok: true; data: AiVerdict } | { ok: false; error: string } {
  const match = text.match(/\{[\s\S]*\}/);
  if (!match) return { ok: false, error: 'No JSON object in model output' };
  let raw: unknown;
  try {
    raw = JSON.parse(match[0]);
  } catch (e) {
    return { ok: false, error: `Invalid JSON: ${(e as Error).message}` };
  }
  const parsed = aiVerdictSchema.safeParse(raw);
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    return { ok: false, error: `${issue.path.join('.') || 'root'}: ${issue.message}` };
  }
  return { ok: true, data: parsed.data };
}

/**
 * Quality is derived from the confluence breakdown, not taken from the model,
 * so the grade always matches the checklist. Factors we have no reliable data
 * for (e.g. volume on spot FX) are excluded rather than guessed.
 */
export function scoreConfluence(breakdown: Record<ConfluenceKey, number>, unavailable: ConfluenceKey[] = []): number {
  const used = CONFLUENCE_KEYS.filter((k) => !unavailable.includes(k));
  if (used.length === 0) return 0;
  const sum = used.reduce((a, k) => a + breakdown[k], 0);
  return Math.round((sum / used.length) * 10);
}
