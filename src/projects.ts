// Project cards from the synced data. Each cover is drawn in code from the repo name (colour)
// and its commit activity (shape), so a new project gets its own artwork with no design work.
import { ago, escapeHtml, type Project } from './data';

const COVER_LINES = 46;
const COVER_STEPS = 60;

function hashRandom(text: string): () => number {
  let h = 2166136261;
  for (const ch of text) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  return () => (h = Math.imul(h ^ (h >>> 15), 2246822507) >>> 0) / 4294967296;
}

function drawCover(canvas: HTMLCanvasElement, p: Project): void {
  const r = canvas.getBoundingClientRect(), dpr = Math.min(devicePixelRatio || 1, 2), w = r.width, h = r.height;
  if (!w) return;
  canvas.width = w * dpr; canvas.height = h * dpr;
  const ctx = canvas.getContext('2d')!; ctx.scale(dpr, dpr);
  const rnd = hashRandom(p.name), hue = rnd() * 360;
  const act = p.activity.length > 1 ? p.activity : [1, 2, 1, 3, 2, 1];
  const peak = Math.max(...act, 1);
  ctx.fillStyle = '#0a0a0c'; ctx.fillRect(0, 0, w, h);
  ctx.globalCompositeOperation = 'lighter'; ctx.lineWidth = 1.2;
  for (let l = 0; l < COVER_LINES; l++) {
    ctx.beginPath();
    ctx.strokeStyle = `hsla(${hue + l * 1.6},70%,${55 + l * 0.6}%,${0.05 + 0.1 * rnd()})`;
    for (let i = 0; i <= COVER_STEPS; i++) {
      const t = i / COVER_STEPS, k = t * (act.length - 1), j = Math.floor(k), next = act[Math.min(j + 1, act.length - 1)];
      const v = act[j] + (next - act[j]) * (k - j);
      const y = h * 0.82 - (v / peak) * h * 0.6 * (0.55 + l / 90) + Math.sin(t * 6 + l * 0.3 + rnd() * 0.2) * 6;
      if (i) ctx.lineTo(t * w, y); else ctx.moveTo(0, y);
    }
    ctx.stroke();
  }
}

function card(p: Project, i: number): string {
  const meta = [p.language, p.release, `★ ${p.stars}`, p.pypiMonth ? `${p.pypiMonth} PyPI installs a month` : '', `updated ${ago(p.pushedAt)}`].filter(Boolean);
  const live = p.homepage ? `<a href="${escapeHtml(p.homepage)}">Open ↗</a>` : '';
  return `<article class="prod"><canvas class="cover" data-i="${i}" aria-hidden="true"></canvas>
    <div><h3>${escapeHtml(p.title)}</h3><p>${escapeHtml(p.description)}</p></div>
    <div class="meta">${meta.map((m) => `<span>${escapeHtml(m)}</span>`).join('')}</div>
    <div class="go"><a href="${escapeHtml(p.url)}">Code ↗</a>${live}</div></article>`;
}

export function renderProjects(projects: Project[], syncedAt: string): void {
  const grid = document.getElementById('projects')!;
  if (syncedAt) document.getElementById('synct')!.textContent = `Synced from GitHub ${ago(syncedAt)} · new launches appear on their own`;
  grid.innerHTML = projects.map(card).join('');
  const paint = () => grid.querySelectorAll<HTMLCanvasElement>('.cover').forEach((c) => drawCover(c, projects[Number(c.dataset.i)]));
  paint();
  let t = 0;
  addEventListener('resize', () => { clearTimeout(t); t = window.setTimeout(paint, 200); });
}
