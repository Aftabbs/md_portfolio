import './style.css';

import { initAsk } from './ask';
import { ago, escapeHtml, loadSite, type Note } from './data';
import { initFilm } from './film';
import { initGame } from './game';
import { initLabs } from './labs';
import { renderProjects } from './projects';
import { initSky } from './sky';

const isReduced = matchMedia('(prefers-reduced-motion: reduce)').matches;

function initNav(): void {
  const nav = document.getElementById('nav')!, lights = [...document.querySelectorAll<HTMLElement>('.light')];
  const update = () => nav.classList.toggle('lite', lights.some((s) => { const r = s.getBoundingClientRect(); return r.top <= 24 && r.bottom > 24; }));
  addEventListener('scroll', update, { passive: true });
  update();
}

function renderNotes(notes: Note[]): void {
  document.getElementById('feed')!.innerHTML = notes.slice(0, 6)
    .map((n) => `<a href="${escapeHtml(n.url)}"><span>${escapeHtml(ago(n.date))}</span>${escapeHtml(n.title)}</a>`).join('');
}

requestAnimationFrame(() => initFilm(isReduced));
initNav();
initGame(isReduced);
loadSite().then((site) => {
  initLabs(site, isReduced);
  renderProjects(site.projects, site.syncedAt);
  initSky(site.openSource, isReduced);
  renderNotes(site.notes);
  initAsk(site, isReduced);
});
