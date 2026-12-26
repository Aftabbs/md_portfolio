// Star map of merged pull requests: one glowing star per PR, clustered by project on a sphere.
import { ago, escapeHtml, shortRepo, type OpenSource } from './data';

type Star = { group: number; repo: string; count: number; x: number; y: number; z: number };
type Point = { x: number; y: number; z: number; s?: number };

function sprite(): HTMLCanvasElement {
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const g = c.getContext('2d')!, gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  gr.addColorStop(0, '#ffffffff'); gr.addColorStop(0.15, '#e6ecffcc'); gr.addColorStop(0.45, '#5b86ff33'); gr.addColorStop(1, '#00000000');
  g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
  return c;
}

function placeStars(os: OpenSource): Star[] {
  const stars: Star[] = [], n = Math.max(os.repos.length, 1);
  os.repos.forEach(({ repo, count }, g) => {
    const th = g * 2.399, ph = Math.acos(1 - 2 * (g + 0.5) / n);
    const cx = Math.sin(ph) * Math.cos(th), cy = Math.cos(ph), cz = Math.sin(ph) * Math.sin(th);
    for (let k = 0; k < count; k++) {
      const spread = Math.sqrt(k + 1) * 0.7;
      stars.push({ group: g, repo: shortRepo(repo), count, x: cx + Math.sin(k * 2.1) * 0.09 * spread, y: cy + Math.cos(k * 2.9) * 0.07 * spread, z: cz + Math.sin(k * 1.7) * 0.07 });
    }
  });
  return stars;
}

function renderText(os: OpenSource): void {
  const haystack = os.repos.filter((r) => r.repo.startsWith('deepset-ai/')).reduce((a, r) => a + r.count, 0);
  document.getElementById('stats')!.innerHTML = [[os.total, 'pull requests merged'], [os.repos.length, "projects, none of them mine"], [haystack, 'into the Haystack ecosystem']]
    .map(([n, l]) => `<div><b>${n}</b><span>${l}</span></div>`).join('');
  if (os.latest) document.getElementById('latest')!.innerHTML = `Latest: <a href="${escapeHtml(os.latest.url)}">${escapeHtml(os.latest.title)}</a> · ${escapeHtml(shortRepo(os.latest.repo))} · ${ago(os.latest.at)}`;
  document.getElementById('repolist')!.innerHTML = os.repos.map((r) => `<li>${escapeHtml(r.repo)}: ${r.count} merged</li>`).join('');
}

export function initSky(os: OpenSource, isReduced: boolean): void {
  renderText(os);
  const canvas = document.getElementById('sky') as HTMLCanvasElement, ctx = canvas.getContext('2d')!, glow = sprite();
  const stars = placeStars(os), dust: Point[] = [];
  for (let i = 0; i < 500; i++) { const u = Math.random() * 6.283, v = Math.acos(2 * Math.random() - 1), R = 1.4 + Math.random() * 1.5; dust.push({ x: Math.sin(v) * Math.cos(u) * R, y: Math.cos(v) * R, z: Math.sin(v) * Math.sin(u) * R, s: Math.random() }); }
  let w = 0, h = 0, yaw = 0, pitch = 0.25, drag: number[] | null = null, hover: Star | null = null, isOn = false;
  const resize = () => { const r = Math.min(devicePixelRatio || 1, 1.5); w = canvas.clientWidth; h = canvas.clientHeight; canvas.width = w * r; canvas.height = h * r; ctx.setTransform(r, 0, 0, r, 0, 0); };
  resize(); addEventListener('resize', resize);
  new IntersectionObserver((e) => { isOn = e[0].isIntersecting; }).observe(canvas);
  const project = (s: Point) => {
    const x = s.x * Math.cos(yaw) - s.z * Math.sin(yaw); let z = s.x * Math.sin(yaw) + s.z * Math.cos(yaw);
    const y = s.y * Math.cos(pitch) - z * Math.sin(pitch); z = s.y * Math.sin(pitch) + z * Math.cos(pitch);
    const f = 2.6 / (2.6 + z), R = Math.min(w, h) * 0.42;
    return [w / 2 + x * R * f, h / 2 + y * R * f, f, z];
  };
  canvas.addEventListener('pointerdown', (e) => { drag = [e.clientX, e.clientY]; canvas.setPointerCapture(e.pointerId); });
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture'] as const) canvas.addEventListener(type, () => { drag = null; });
  canvas.addEventListener('pointermove', (e) => {
    const r = canvas.getBoundingClientRect(), mx = e.clientX - r.left, my = e.clientY - r.top;
    if (drag) { yaw += (e.clientX - drag[0]) * 0.006; pitch = Math.max(-1, Math.min(1, pitch + (e.clientY - drag[1]) * 0.004)); drag = [e.clientX, e.clientY]; }
    hover = stars.find((s) => { const [x, y] = project(s); return Math.hypot(x - mx, y - my) < 14; }) || null;
  });

  const draw = () => {
    ctx.clearRect(0, 0, w, h); ctx.globalCompositeOperation = 'lighter';
    for (const d of dust) { const [x, y, f] = project(d); ctx.globalAlpha = 0.25 + (d.s ?? 0) * 0.35; ctx.drawImage(glow, x - 3 * f, y - 3 * f, 6 * f, 6 * f); }
    const pts = stars.map((s) => ({ s, p: project(s) }));
    ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1; ctx.lineWidth = 1;
    os.repos.forEach((_, g) => {
      const q = pts.filter((t) => t.s.group === g); if (q.length < 2) return;
      ctx.strokeStyle = hover?.group === g ? '#bfd0ffcc' : '#7e9bff55';
      ctx.beginPath(); q.forEach((t, k) => (k ? ctx.lineTo(t.p[0], t.p[1]) : ctx.moveTo(t.p[0], t.p[1]))); ctx.stroke();
    });
    ctx.globalCompositeOperation = 'lighter';
    for (const { s, p } of pts) { const size = (22 + s.count * 2) * p[2] * (hover?.group === s.group ? 1.6 : 1); ctx.globalAlpha = Math.min(1, 0.55 + p[2] * 0.3); ctx.drawImage(glow, p[0] - size / 2, p[1] - size / 2, size, size); }
    ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1; ctx.font = '500 13px Inter, system-ui, sans-serif'; ctx.fillStyle = '#f5f5f7b3'; ctx.textAlign = 'left';
    os.repos.forEach((r, g) => {
      const isHover = hover?.group === g; if (r.count < 3 && !isHover) return;
      const first = pts.find((t) => t.s.group === g); if (!first || first.p[3] > 0.3) return;
      ctx.fillText(isHover ? `${shortRepo(r.repo)} · ${r.count} merged` : shortRepo(r.repo), first.p[0] + 14, first.p[1] - 12);
    });
  };
  const loop = () => { requestAnimationFrame(loop); if (!isOn) return; if (!drag && !isReduced) yaw += 0.0016; draw(); };
  requestAnimationFrame(loop);
}
