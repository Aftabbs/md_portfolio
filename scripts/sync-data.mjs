// Builds public/data/site.json from public sources: GitHub (showcase repos, merged PRs),
// PyPI downloads and the Medium RSS feed. Runs daily in CI and before every build.
// A failed source keeps its previous data instead of emptying the section.
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { execSync } from 'node:child_process';

const USER = 'Aftabbs';
const MEDIUM = 'aftab001x';
const OUT = new URL('../public/data/site.json', import.meta.url);
// Friends' personal repos are left out so the open-source count reflects community projects.
const EXCLUDED_OWNERS = ['Ashfaqbs'];

function token() {
  if (process.env.GITHUB_TOKEN) return process.env.GITHUB_TOKEN;
  try { return execSync('gh auth token', { stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim(); } catch { return ''; }
}
const TOKEN = token();
const gh = async (path) => {
  const r = await fetch(`https://api.github.com${path}`, { headers: { Accept: 'application/vnd.github+json', 'User-Agent': 'portfolio-sync', ...(TOKEN ? { Authorization: `Bearer ${TOKEN}` } : {}) } });
  if (r.status === 404) return null;
  if (!r.ok) throw new Error(`GitHub ${path}: ${r.status}`);
  return r.status === 202 ? 'pending' : r.json();
};
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function activity(repo) {
  for (let i = 0; i < 4; i++) {
    const w = await gh(`/repos/${USER}/${repo}/stats/commit_activity`);
    if (Array.isArray(w)) {
      const weeks = w.map((x) => x.total);
      const out = [];
      for (let m = 0; m < 13; m++) out.push(weeks.slice(m * 4, m * 4 + 4).reduce((a, b) => a + b, 0));
      return out;
    }
    await sleep(2500);
  }
  return [];
}

async function pypiDownloads(name) {
  try {
    const r = await fetch(`https://pypistats.org/api/packages/${name}/recent`, { headers: { 'User-Agent': 'portfolio-sync' } });
    if (!r.ok) return null;
    return (await r.json()).data?.last_month ?? null;
  } catch { return null; }
}

async function projects() {
  const repos = (await gh(`/users/${USER}/repos?per_page=100&type=owner&sort=pushed`)) || [];
  const show = repos.filter((r) => !r.fork && !r.private && !r.archived && (r.topics || []).includes('showcase'));
  const out = [];
  for (const r of show) {
    const rel = await gh(`/repos/${USER}/${r.name}/releases/latest`);
    const onPypi = (r.topics || []).includes('python') ? await pypiDownloads(r.name) : null;
    out.push({
      name: r.name, title: r.name.split('-').map((w) => w[0].toUpperCase() + w.slice(1)).join(' '),
      description: r.description || '', url: r.html_url, homepage: r.homepage || '', language: r.language || '',
      stars: r.stargazers_count, pushedAt: r.pushed_at, release: rel?.tag_name || '', pypiMonth: onPypi,
      activity: await activity(r.name),
    });
  }
  return out.sort((a, b) => b.pushedAt.localeCompare(a.pushedAt));
}

async function mergedPRs() {
  const items = [];
  for (let page = 1; page <= 5; page++) {
    const q = encodeURIComponent(`is:pr author:${USER} is:merged -user:${USER}`);
    const r = await gh(`/search/issues?q=${q}&per_page=100&page=${page}&sort=updated`);
    items.push(...(r?.items || []));
    if (!r || r.items.length < 100) break;
  }
  const byRepo = {};
  let latest = null;
  for (const it of items) {
    const repo = it.repository_url.split('/repos/')[1];
    if (EXCLUDED_OWNERS.includes(repo.split('/')[0])) continue;
    (byRepo[repo] ||= []).push({ title: it.title, url: it.html_url, mergedAt: it.pull_request?.merged_at || it.closed_at });
    const at = it.pull_request?.merged_at || it.closed_at;
    if (!latest || at > latest.at) latest = { repo, title: it.title, url: it.html_url, at };
  }
  const repos = Object.entries(byRepo).map(([repo, prs]) => ({ repo, count: prs.length, prs })).sort((a, b) => b.count - a.count);
  return { total: repos.reduce((n, r) => n + r.count, 0), repos, latest };
}

async function notes() {
  const r = await fetch(`https://medium.com/feed/@${MEDIUM}`, { headers: { 'User-Agent': 'Mozilla/5.0 portfolio-sync' } });
  if (!r.ok) throw new Error(`Medium ${r.status}`);
  const xml = await r.text();
  const pick = (s, tag) => (s.match(new RegExp(`<${tag}>(?:<!\\[CDATA\\[)?([\\s\\S]*?)(?:\\]\\]>)?</${tag}>`)) || [])[1]?.trim() || '';
  return [...xml.matchAll(/<item>([\s\S]*?)<\/item>/g)].slice(0, 8).map(([, s]) => ({
    title: pick(s, 'title'), url: pick(s, 'link').split('?')[0], date: new Date(pick(s, 'pubDate')).toISOString(), source: 'Medium',
  }));
}

const prev = JSON.parse(await readFile(OUT, 'utf8').catch(() => '{}'));
const safe = async (name, fn) => { try { return await fn(); } catch (e) { console.warn(`sync: ${name} failed, keeping previous data (${e.message})`); return prev[name]; } };
const data = {
  syncedAt: new Date().toISOString(),
  projects: (await safe('projects', projects)) || [],
  openSource: (await safe('openSource', mergedPRs)) || { total: 0, repos: [], latest: null },
  notes: (await safe('notes', notes)) || [],
};
await mkdir(new URL('.', OUT), { recursive: true });
await writeFile(OUT, JSON.stringify(data, null, 1) + '\n');
console.log(`sync: ${data.projects.length} projects, ${data.openSource.total} merged PRs in ${data.openSource.repos.length} repos, ${data.notes.length} notes`);
