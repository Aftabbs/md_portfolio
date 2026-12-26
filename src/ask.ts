// "Ask my agent": the question is screened on-device first; only allowed questions go to the
// server, which answers from public data. Each answer shows the steps it took.
import { guard, hasPersonalData, isBlocked } from './guard';
import { escapeHtml, shortRepo, type Site } from './data';

type Trace = { model?: string; ms?: number; tokens?: number; context?: string; cached?: boolean };
type Reply = { answer: string; trace: Trace };
type ApiError = { error: { code: string; message: string } };

function offlineAnswer(q: string, site: Site): string {
  const os = site.openSource, top = os.repos.slice(0, 4).map((r) => shortRepo(r.repo)).join(', ');
  if (/open.?source|contribut|repo|pull/i.test(q)) return `${os.total} merged pull requests across ${os.repos.length} open-source projects, mostly ${top}.`;
  if (/writ|article|note|blog/i.test(q)) return `Recent notes: ${site.notes.slice(0, 3).map((n) => `"${n.title}"`).join(', ')}.`;
  return 'He builds AI systems that have to be right: agents that use tools, retrieval over messy documents, guardrails against prompt injection, and the evals that measure all of it.';
}

export function initAsk(site: Site, isReduced: boolean): void {
  const form = document.getElementById('askf') as HTMLFormElement, input = document.getElementById('q') as HTMLInputElement;
  const msg = document.getElementById('msg')!, tr = document.getElementById('tr')!, submit = form.querySelector<HTMLButtonElement>('button[type=submit]')!;
  const chips = (items: string[]) => { tr.innerHTML = items.map((x) => `<span>${escapeHtml(x)}</span>`).join(''); };
  const triggers = [submit, ...document.querySelectorAll<HTMLButtonElement>('#qs button')];
  const setBusy = (isBusy: boolean) => triggers.forEach((b) => { b.disabled = isBusy; });
  let run = 0;
  const type = (text: string, done: () => void) => {
    const mine = run;
    if (isReduced) { msg.textContent = text; done(); return; }
    let k = 0; msg.textContent = '';
    const step = () => { if (mine !== run) return; k += 3; msg.textContent = text.slice(0, k); if (k < text.length) setTimeout(step, 14); else done(); };
    step();
  };
  const SERVER_MESSAGES: Record<string, string> = {
    BLOCKED: 'Blocked by the server guardrail before it reached the model.',
    RATE_LIMITED: 'The live agent is resting for a bit. Try again in an hour.',
    UPSTREAM_LIMIT: "The model's free quota is used up for now. Try again later.",
    BAD_QUESTION: 'Questions can be up to 300 characters.',
  };

  const ask = async (q: string) => {
    q = q.trim().slice(0, 300);
    if (!q) return;
    run++;
    setBusy(true); msg.textContent = 'Checking your question…'; tr.innerHTML = '';
    const done = () => setBusy(false);
    const v = await guard.check(q);
    const guardChip = `guard ${v.score.toFixed(2)} (${v.source === 'model' ? 'on device' : 'rules'})`;
    if (isBlocked(v)) { msg.textContent = 'Blocked by the guardrail before it reached the model. Nice try.'; chips([guardChip, 'not sent']); done(); return; }
    if (hasPersonalData(q)) { msg.textContent = 'Please leave contact details out: the question was not sent.'; chips([guardChip, 'personal data found', 'not sent']); done(); return; }
    msg.textContent = 'Thinking…';
    try {
      const res = await fetch('/api/ask', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ question: q }), signal: AbortSignal.timeout(20000) });
      const data = (await res.json()) as Reply | ApiError;
      if ('error' in data && SERVER_MESSAGES[data.error.code]) {
        msg.textContent = SERVER_MESSAGES[data.error.code]; chips([guardChip, data.error.code.toLowerCase().replace('_', ' ')]); done(); return;
      }
      if ('error' in data) throw new Error(data.error.code);
      const t = data.trace;
      type(data.answer, () => { chips([guardChip, t.context ?? 'public data', t.model ?? '', t.ms ? `${t.ms} ms` : '', t.tokens ? `${t.tokens} tokens` : ''].filter(Boolean)); done(); });
    } catch (err) {
      console.warn('Live agent unavailable', err);
      type(offlineAnswer(q, site), () => { chips([guardChip, 'answered from synced data', 'live agent offline right now']); done(); });
    }
  };

  form.addEventListener('submit', (e) => { e.preventDefault(); void ask(input.value); });
  input.addEventListener('focus', () => guard.warm(), { once: true });
  document.querySelectorAll<HTMLButtonElement>('#qs button').forEach((b) => b.addEventListener('click', () => { input.value = b.textContent ?? ''; void ask(input.value); }));
}
