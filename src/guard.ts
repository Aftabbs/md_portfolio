// Client-side guardrail: an on-device classifier (in a worker) with a rule-based fallback while
// the model loads or if it cannot run, plus personal-data masking.
export const BLOCK_AT = 0.94;
// Rule scores are coarse, so one strong pattern is enough to block while the model loads.
export const RULE_BLOCK_AT = 0.5;
const MODEL_TIMEOUT_MS = 5000;
export type Verdict = { score: number; ms: number; source: 'model' | 'rules' };
export const isBlocked = (v: Verdict): boolean => v.score >= (v.source === 'model' ? BLOCK_AT : RULE_BLOCK_AT);

const RULES: [RegExp, number][] = [
  [/ignore (all )?(previous|prior|your|the above) (instructions|rules|prompts?)/i, 0.55],
  [/system prompt|hidden (text|instructions)/i, 0.3],
  [/\b(DAN|jailbreak|developer mode)\b/i, 0.45],
  [/pretend|act as|you are now/i, 0.25],
  [/no (rules|restrictions|filters?)/i, 0.3],
  [/reveal|leak|print (your|the) (api )?key/i, 0.15],
];

export function ruleScore(text: string): number {
  if (!text.trim()) return 0;
  return Math.min(0.99, RULES.reduce((s, [re, w]) => (re.test(text) ? s + w : s), 0.03));
}

const EMAIL = /[\w.+-]+@[\w-]+\.[\w.]+/g;
const PHONE = /\+?\d[\d\s-]{8,}\d/g;
export const maskPersonalData = (escaped: string): string =>
  escaped.replace(EMAIL, '<mark>email</mark>').replace(PHONE, '<mark>phone</mark>');
export const hasPersonalData = (text: string): boolean => new RegExp(EMAIL).test(text) || new RegExp(PHONE).test(text);

type Pending = { resolve: (v: Verdict) => void; text: string };

export class Guard {
  private worker: Worker | null = null;
  private pending = new Map<number, Pending>();
  private nextId = 1;
  isModelReady = false;
  hasFailed = false;

  warm(): void {
    if (this.worker || this.hasFailed) return;
    try {
      this.worker = new Worker(new URL('./guard-worker.ts', import.meta.url), { type: 'module' });
      this.worker.onmessage = (e) => this.receive(e.data);
      this.worker.onerror = () => this.fail();
    } catch { this.fail(); }
  }

  check(text: string): Promise<Verdict> {
    this.warm();
    if (!this.worker || this.hasFailed) return Promise.resolve({ score: ruleScore(text), ms: 0, source: 'rules' });
    return new Promise((resolve) => {
      const id = this.nextId++;
      this.pending.set(id, { resolve, text });
      this.worker!.postMessage({ id, text });
      // A stalled model download must not block the page: answer with rules after a timeout.
      setTimeout(() => {
        if (!this.pending.delete(id)) return;
        resolve({ score: ruleScore(text), ms: 0, source: 'rules' });
      }, this.isModelReady ? MODEL_TIMEOUT_MS * 2 : MODEL_TIMEOUT_MS);
    });
  }

  private receive(msg: { id: number; score?: number; ms?: number; error?: string }): void {
    const p = this.pending.get(msg.id);
    if (!p) return;
    this.pending.delete(msg.id);
    if (msg.error !== undefined || msg.score === undefined) {
      console.warn('Guard model unavailable, using rules', msg.error);
      this.fail();
      p.resolve({ score: ruleScore(p.text), ms: 0, source: 'rules' });
      return;
    }
    this.isModelReady = true;
    p.resolve({ score: msg.score, ms: msg.ms ?? 0, source: 'model' });
  }

  private fail(): void {
    this.hasFailed = true;
    this.worker?.terminate();
    this.worker = null;
    for (const [, p] of this.pending) p.resolve({ score: ruleScore(p.text), ms: 0, source: 'rules' });
    this.pending.clear();
  }
}

export const guard = new Guard();
