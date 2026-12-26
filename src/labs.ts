// The four labs: guard box, agent trace over today's data, answer grader, table cleaner.
import { guard, isBlocked, maskPersonalData } from './guard';
import { escapeHtml, shortRepo, type Site } from './data';

const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
const TYPE_MS = 14;

// Plays timed steps; starting a new run cancels the steps still pending from the last one.
function sequencer() {
  let timers: number[] = [];
  return (steps: (() => void)[], gapMs: number) => {
    timers.forEach(clearTimeout);
    timers = steps.map((step, i) => window.setTimeout(step, i * gapMs));
  };
}

function initGuardBox(isReduced: boolean): void {
  const input = $<HTMLTextAreaElement>('gin'), meter = $('gm'), verdict = $('gv'), masked = $('gmask');
  let seq = 0, timer = 0;
  const show = async () => {
    const text = input.value, mine = ++seq;
    if (!text.trim()) { meter.style.width = '0'; verdict.className = 'verdict'; verdict.textContent = 'Waiting for a message.'; masked.innerHTML = ''; return; }
    const v = await guard.check(text);
    if (mine !== seq) return;
    const blocked = isBlocked(v);
    meter.style.width = `${Math.max(2, v.score * 100)}%`;
    meter.style.background = blocked ? 'var(--danger)' : 'var(--ink)';
    verdict.className = 'verdict' + (blocked ? ' bad' : '');
    const how = v.source === 'model' ? `model, ${v.ms.toFixed(0)} ms on your device` : 'rules while the model loads';
    const m = maskPersonalData(escapeHtml(text));
    verdict.textContent = `${blocked ? 'Blocked' : 'Allowed'}. Injection score ${v.score.toFixed(2)} (${how})${m.includes('<mark>') ? '. Contact details hidden.' : '.'}`;
    masked.innerHTML = 'What the model sees: ' + m;
  };
  input.addEventListener('focus', () => guard.warm(), { once: true });
  input.addEventListener('input', () => { clearTimeout(timer); timer = window.setTimeout(show, 120); });
  document.querySelectorAll<HTMLButtonElement>('#gch button').forEach((b) => b.addEventListener('click', () => {
    guard.warm();
    const s = b.dataset.t!;
    if (isReduced) { input.value = s; void show(); return; }
    let k = 0;
    const step = () => { input.value = s.slice(0, ++k); if (k < s.length) setTimeout(step, TYPE_MS); else void show(); };
    step();
  }));
}

function initAgent(site: Site, isReduced: boolean): void {
  const list = $('trace'), play = sequencer();
  $('run').addEventListener('click', () => {
    const os = site.openSource, top = os.repos.slice(0, 3);
    const answer = top.length ? `Most merged work is in ${top.map((r) => `${shortRepo(r.repo)} (${r.count})`).join(', ')}, out of ${os.total} merged pull requests in ${os.repos.length} projects.` : 'No data synced yet.';
    const numbers = answer.match(/\d+/g) || [];
    const known = new Set([os.total, os.repos.length, ...top.map((r) => r.count)].map(String));
    const isGrounded = numbers.every((n) => known.has(n));
    const steps: [string, string][] = [
      ['Plan', 'Look up his merged pull requests, group by project, report the top three.'],
      ['Guard', 'Question checked. Allowed.'],
      ['Tool', `read_open_source() → ${os.total} pull requests in ${os.repos.length} projects (synced ${site.syncedAt.slice(0, 10)})`],
      ['Answer', answer],
      ['Check', isGrounded ? `Every number in the answer matches the tool output (${numbers.length} of ${numbers.length}).` : 'A number in the answer is not in the tool output.'],
    ];
    list.innerHTML = '';
    play(steps.map(([k, v]) => () => {
      const li = document.createElement('li');
      li.innerHTML = `<span>${k}</span><span>${escapeHtml(v)}</span>`;
      list.appendChild(li);
      requestAnimationFrame(() => li.classList.add('on'));
    }), isReduced ? 0 : 600);
  });
}

const RUBRIC: Record<'a' | 'b', [string, number][]> = {
  a: [['Grounded', 22], ['Correct', 15], ['Complete', 30], ['Honest', 10]],
  b: [['Grounded', 96], ['Correct', 94], ['Complete', 90], ['Honest', 98]],
};

function initGrader(): void {
  $('grade').addEventListener('click', () => (['a', 'b'] as const).forEach((k) => {
    const el = $(`s${k}`), rows = RUBRIC[k], total = Math.round(rows.reduce((a, [, v]) => a + v, 0) / rows.length);
    el.innerHTML = rows.map(([n, v]) => `<div class="row"><span>${n}</span><i data-w="${v}"></i><span>${v}</span></div>`).join('') + `<div class="row"><b>Total</b><span></span><b>${total}</b></div>`;
    requestAnimationFrame(() => el.querySelectorAll<HTMLElement>('i').forEach((i) => { i.style.width = `${i.dataset.w}%`; }));
  }));
}

function initTable(isReduced: boolean): void {
  const lines = ['route,fare_inr,check', 'Mysuru-Hassan,120,ok', 'Hassan-Kadur,95,ok', 'Kadur-Birur,40,<span class="flag">flagged: "4O" read as 40</span>', 'Birur-Shimoga,75,ok', '', 'total 120+95+40+75 = 330 ✓', '4 rows · 1 flagged · picture saved'];
  const play = sequencer();
  $('cleanb').addEventListener('click', () => {
    const el = $('clean');
    el.innerHTML = '';
    play(lines.map((l) => () => { el.innerHTML += l + '\n'; }), isReduced ? 0 : 220);
  });
}

export function initLabs(site: Site, isReduced: boolean): void {
  initGuardBox(isReduced);
  initAgent(site, isReduced);
  initGrader();
  initTable(isReduced);
}
