// Daily refresh: rewrites the marked README sections and assets/stats-*.svg from the GitHub API.
// Needs GITHUB_TOKEN. WAKATIME_API_KEY is optional.
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { themes, fonts } from './theme.mjs';
import { esc, replaceSection } from './build.mjs';

const USER = 'Agamsma';
const SELF = `${USER}/${USER}`;
const fmtDate = (iso) => new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Asia/Kolkata' });

// Days are oldest first. Today with zero contributions does not break the streak yet.
export function streaks(days) {
  let longest = 0, run = 0;
  for (const d of days) { run = d.contributionCount > 0 ? run + 1 : 0; longest = Math.max(longest, run); }
  let i = days.length - 1, current = 0;
  if (i >= 0 && days[i].contributionCount === 0) i--;
  while (i >= 0 && days[i].contributionCount > 0) { current++; i--; }
  return { current, longest, active: days.filter((d) => d.contributionCount > 0).length };
}

// publicRepos: full names of repos that are public now; old events can point at repos made private since.
export function activityLines(events, publicRepos) {
  const lines = [];
  const seen = new Set();
  for (const e of events) {
    if (e.repo.name === SELF || !publicRepos.has(e.repo.name)) continue;
    const repo = `[${e.repo.name.replace(`${USER}/`, '')}](https://github.com/${e.repo.name})`;
    const p = e.payload || {};
    let text = null;
    if (e.type === 'PushEvent') text = `Pushed to ${repo}`;
    else if (e.type === 'CreateEvent') { if (p.ref_type === 'repository') text = `Created ${repo}`; else if (p.ref_type === 'tag') text = `Tagged \`${p.ref}\` in ${repo}`; }
    else if (e.type === 'PullRequestEvent') text = `${p.pull_request?.merged ? 'Merged' : p.action[0].toUpperCase() + p.action.slice(1)} PR #${p.number} in ${repo}`;
    else if (e.type === 'IssuesEvent') text = `${p.action[0].toUpperCase() + p.action.slice(1)} issue #${p.issue?.number} in ${repo}`;
    else if (e.type === 'ReleaseEvent') text = `Released \`${p.release?.tag_name}\` in ${repo}`;
    if (!text) continue;
    const key = `${fmtDate(e.created_at)}|${text}`;
    if (seen.has(key)) continue; // collapse repeated pushes on the same day
    seen.add(key);
    lines.push(`- ${text} <sub>${fmtDate(e.created_at)}</sub>`);
    if (lines.length === 5) break;
  }
  return lines.length ? lines.join('\n') : '_No public activity in the last 90 days. Most of my work lives in private repos._';
}

export function repoLines(repos) {
  const picked = repos
    .filter((r) => !r.fork && !r.archived && !r.private && r.full_name !== SELF && r.size > 0 && r.created_at >= '2022')
    .sort((a, b) => b.pushed_at.localeCompare(a.pushed_at))
    .slice(0, 5);
  return picked.map((r) => {
    const bits = [r.language, `updated ${fmtDate(r.pushed_at)}`].filter(Boolean).join(' · ');
    return `- **[${r.name}](${r.html_url})**${r.description ? `: ${r.description}` : ''} <sub>${bits}</sub>`;
  }).join('\n');
}

export function statsSvg(t, s) {
  const items = [['Contributions, last year', s.total], ['Current streak', `${s.current} days`], ['Longest streak', `${s.longest} days`], ['Active days', s.active]];
  const W = 880, H = 130, colW = (W - 48) / items.length;
  const cols = items.map(([label, value], i) => `<g transform="translate(${24 + i * colW + colW / 2} 0)">
<text y="66" text-anchor="middle" font-family="${fonts.sans}" font-size="34" font-weight="700" fill="${i % 2 ? t.violet : t.cyan}">${esc(value)}</text>
<text y="96" text-anchor="middle" font-family="${fonts.mono}" font-size="13" fill="${t.muted}">${esc(label)}</text></g>`).join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-labelledby="title">
<title id="title">${esc(items.map(([l, v]) => `${l}: ${v}`).join(', '))}</title>
<rect x="0.5" y="0.5" width="${W - 1}" height="${H - 1}" rx="16" fill="${t.surface}" stroke="${t.border}"/>
${cols}
<text x="${W - 20}" y="${H - 12}" text-anchor="end" font-family="${fonts.mono}" font-size="10" fill="${t.muted}">updated ${esc(s.updated)}</text>
</svg>`;
}

async function gh(path, init = {}) {
  const res = await fetch(`https://api.github.com${path}`, {
    ...init,
    headers: { Authorization: `Bearer ${process.env.GITHUB_TOKEN}`, Accept: 'application/vnd.github+json', 'User-Agent': 'profile-refresh', ...init.headers },
  });
  if (!res.ok) throw new Error(`${path}: HTTP ${res.status} ${await res.text()}`);
  return res.json();
}

async function wakatime(key) {
  const res = await fetch('https://wakatime.com/api/v1/users/current/stats/last_7_days', { headers: { Authorization: `Basic ${Buffer.from(key).toString('base64')}` } });
  if (!res.ok) throw new Error(`WakaTime: HTTP ${res.status}`);
  const { data } = await res.json();
  const langs = (data.languages || []).slice(0, 5).map((l) => `| ${l.name} | ${l.text} |`).join('\n');
  return `#### Coding time, last 7 days: ${data.human_readable_total || 'n/a'}\n\n| Language | Time |\n|---|---|\n${langs}`;
}

async function main() {
  if (!process.env.GITHUB_TOKEN) throw new Error('GITHUB_TOKEN is required');
  const [repos, events, gql] = await Promise.all([
    gh(`/users/${USER}/repos?type=owner&sort=pushed&per_page=100`),
    gh(`/users/${USER}/events/public?per_page=100`),
    gh('/graphql', { method: 'POST', body: JSON.stringify({ query: `{ user(login: "${USER}") { contributionsCollection { contributionCalendar { totalContributions weeks { contributionDays { date contributionCount } } } } } }` }) }),
  ]);
  if (gql.errors) throw new Error(JSON.stringify(gql.errors));
  const cal = gql.data.user.contributionsCollection.contributionCalendar;
  const s = { total: cal.totalContributions, ...streaks(cal.weeks.flatMap((w) => w.contributionDays)), updated: fmtDate(new Date().toISOString()) };
  for (const [mode, t] of Object.entries(themes)) writeFileSync(`assets/stats-${mode}.svg`, statsSvg(t, s));

  let md = readFileSync('README.md', 'utf8');
  md = replaceSection(md, 'LATEST-REPOS', repoLines(repos));
  md = replaceSection(md, 'ACTIVITY', activityLines(events, new Set(repos.filter((r) => !r.private).map((r) => r.full_name))));
  const key = process.env.WAKATIME_API_KEY;
  md = replaceSection(md, 'WAKATIME', key ? await wakatime(key) : '<!-- Add a WAKATIME_API_KEY repo secret to show weekly coding time here. -->');
  writeFileSync('README.md', md);
  console.log('stats', s);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) await main();
