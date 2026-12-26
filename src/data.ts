// Shape of public/data/site.json, written daily by scripts/sync-data.mjs.
export type Project = {
  name: string; title: string; description: string; url: string; homepage: string; language: string;
  stars: number; pushedAt: string; release: string; pypiMonth: number | null; activity: number[];
};
export type RepoPrs = { repo: string; count: number; prs: { title: string; url: string; mergedAt: string }[] };
export type OpenSource = { total: number; repos: RepoPrs[]; latest: { repo: string; title: string; url: string; at: string } | null };
export type Note = { title: string; url: string; date: string; source: string };
export type Site = { syncedAt: string; projects: Project[]; openSource: OpenSource; notes: Note[] };

const EMPTY: Site = { syncedAt: '', projects: [], openSource: { total: 0, repos: [], latest: null }, notes: [] };

export async function loadSite(): Promise<Site> {
  try {
    const res = await fetch('/data/site.json');
    if (!res.ok) throw new Error(`site.json returned ${res.status}`);
    return { ...EMPTY, ...(await res.json()) };
  } catch (err) {
    console.warn('Site data unavailable', err);
    return EMPTY;
  }
}

export const escapeHtml = (s: string): string =>
  s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);

export function ago(iso: string): string {
  const days = Math.floor((Date.now() - new Date(iso).getTime()) / 86400000);
  if (days < 1) return 'today';
  if (days < 2) return 'yesterday';
  if (days < 30) return `${days} days ago`;
  const months = Math.floor(days / 30);
  return months < 12 ? `${months} month${months > 1 ? 's' : ''} ago` : `${Math.floor(months / 12)} year${months >= 24 ? 's' : ''} ago`;
}

export const shortRepo = (full: string): string => full.split('/')[1] || full;
