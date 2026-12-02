// Generates every static SVG in assets/ (dark and light) from scripts/theme.mjs and data/*.json.
// Run: npm run build
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { themes, fonts } from './theme.mjs';

export const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

// Greedy word wrap by character count; good enough because the fonts are close to fixed average width.
export function wrap(text, max) {
  const lines = [];
  let line = '';
  for (const word of text.split(/\s+/)) {
    if (line && (line + ' ' + word).length > max) { lines.push(line); line = word; } else line = line ? line + ' ' + word : word;
  }
  if (line) lines.push(line);
  return lines;
}

const MONO_W = 0.6; // average advance of the mono stack, in em
const r4 = (n) => Math.round(n * 1e4) / 1e4;

function rng(seed) { // mulberry32, so stars land in the same spots on every build
  return () => { seed |= 0; seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

function stars(t, w, h, n, seed) {
  const rand = rng(seed);
  let out = '';
  for (let i = 0; i < n; i++) {
    const x = (rand() * w).toFixed(1), y = (rand() * h).toFixed(1), r = (0.4 + rand() * 1.2).toFixed(2), o = (0.25 + rand() * 0.6).toFixed(2);
    const tw = rand() < 0.4 ? `<animate attributeName="opacity" values="${o};0.08;${o}" dur="${(2 + rand() * 4).toFixed(1)}s" begin="${(rand() * 4).toFixed(1)}s" repeatCount="indefinite"/>` : '';
    out += `<circle cx="${x}" cy="${y}" r="${r}" fill="${t.star}" opacity="${o}">${tw}</circle>`;
  }
  return out;
}

const glowFilter = (id, sd) => `<filter id="${id}" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="${sd}" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter>`;

// Typing animation timeline: one clip width and one cursor x, shared by all lines.
export function typingTimeline(lines, { cw, typeS = 0.07, holdS = 1.8, eraseS = 0.03, gapS = 0.4 }) {
  const events = [], slots = [];
  let t = 0;
  for (const line of lines) {
    const L = line.length, start = t;
    events.push([t, 0]);
    for (let c = 1; c <= L; c++) events.push([t + c * typeS, c * cw]);
    const eraseStart = t + L * typeS + holdS;
    for (let c = L - 1; c >= 0; c--) events.push([eraseStart + (L - c) * eraseS, c * cw]);
    t = eraseStart + L * eraseS + gapS;
    slots.push([start, eraseStart + L * eraseS]);
  }
  return { total: t, events, slots };
}

function header(t, { name, taglines }) {
  const W = 1280, H = 260, fs = 22, cw = fs * MONO_W, x0 = 86, tx = x0 + 2 * cw, ty = 186;
  const { total, events, slots } = typingTimeline(taglines, { cw });
  const kt = events.map(([s]) => r4(s / total)).join(';');
  const widths = events.map(([, w]) => w.toFixed(1)).join(';');
  const xs = events.map(([, w]) => (tx + w + 2).toFixed(1)).join(';');
  const lineEls = taglines.map((line, i) => {
    const [s, e] = slots[i];
    const vis = s === 0 ? `values="1;0" keyTimes="0;${r4(e / total)}"` : `values="0;1;0" keyTimes="0;${r4(s / total)};${r4(e / total)}"`;
    return `<text x="${tx}" y="${ty}" textLength="${(line.length * cw).toFixed(1)}" lengthAdjust="spacingAndGlyphs" opacity="0">${esc(line)}<animate attributeName="opacity" ${vis} calcMode="discrete" dur="${r4(total)}s" repeatCount="indefinite"/></text>`;
  }).join('');
  const ring = (d, o) => `<path d="${d}" fill="none" stroke="url(#ringGrad)" stroke-width="2" opacity="${o}"/>`;
  const back = 'M -170 0 A 170 40 0 0 1 170 0', front = 'M 170 0 A 170 40 0 0 1 -170 0', full = back + ' A 170 40 0 0 1 -170 0';
  const moon = (fill, r, vals) => `<circle r="${r}" fill="${fill}" filter="url(#glow)"><animateMotion dur="14s" repeatCount="indefinite" path="${full}"/><animate attributeName="opacity" values="${vals}" keyTimes="0;0.5" calcMode="discrete" dur="14s" repeatCount="indefinite"/></circle>`;

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-labelledby="title">
<title id="title">${esc(name)}: ${esc(taglines.join(' | '))}</title>
<defs>
<radialGradient id="gv" cx="12%" cy="10%" r="55%"><stop offset="0" stop-color="${t.violet}" stop-opacity="${0.35 * t.glow}"/><stop offset="1" stop-color="${t.violet}" stop-opacity="0"/></radialGradient>
<radialGradient id="gc" cx="84%" cy="55%" r="45%"><stop offset="0" stop-color="${t.cyan}" stop-opacity="${0.3 * t.glow}"/><stop offset="1" stop-color="${t.cyan}" stop-opacity="0"/></radialGradient>
<linearGradient id="nameGrad" x1="0" y1="0" x2="0.5" y2="0" spreadMethod="reflect"><stop offset="0" stop-color="${t.cyan}"/><stop offset="1" stop-color="${t.violet}"/><animateTransform attributeName="gradientTransform" type="translate" from="0 0" to="1 0" dur="6s" repeatCount="indefinite"/></linearGradient>
<linearGradient id="ringGrad" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="${t.violet}" stop-opacity="0.2"/><stop offset="0.5" stop-color="${t.cyan}"/><stop offset="1" stop-color="${t.violet}" stop-opacity="0.2"/></linearGradient>
<radialGradient id="planet" cx="35%" cy="30%" r="75%"><stop offset="0" stop-color="${t.cyan}"/><stop offset="0.55" stop-color="${t.violet}"/><stop offset="1" stop-color="${t.bg}"/></radialGradient>
<linearGradient id="shoot" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="${t.cyan}" stop-opacity="0"/><stop offset="1" stop-color="${t.cyan}"/></linearGradient>
${glowFilter('glow', 4)}${glowFilter('softglow', 10)}
<clipPath id="typeClip"><rect x="${tx}" y="${ty - fs}" height="${fs + 8}" width="0"><animate attributeName="width" values="${widths}" keyTimes="${kt}" calcMode="discrete" dur="${r4(total)}s" repeatCount="indefinite"/></rect></clipPath>
</defs>
<rect width="${W}" height="${H}" rx="18" fill="${t.bg}"/>
<rect width="${W}" height="${H}" rx="18" fill="url(#gv)"/><rect width="${W}" height="${H}" rx="18" fill="url(#gc)"/>
<g>${stars(t, W, H, 110, 7)}</g>
<g opacity="0"><line x1="0" y1="0" x2="90" y2="0" stroke="url(#shoot)" stroke-width="2" stroke-linecap="round"/><animateTransform attributeName="transform" type="translate" values="420 30;760 120" dur="9s" keyTimes="0;1" repeatCount="indefinite"/><animate attributeName="opacity" values="0;0.9;0;0" keyTimes="0;0.05;0.1;1" dur="9s" repeatCount="indefinite"/></g>
<g transform="translate(1050 130) rotate(-14)">
${ring(back, 0.55)}${moon(t.muted, 4, '0.7;0')}
<circle r="64" fill="${t.violet}" opacity="${0.25 * t.glow}" filter="url(#softglow)"><animate attributeName="r" values="60;70;60" dur="6s" repeatCount="indefinite"/></circle>
<circle r="48" fill="url(#planet)"/>
${ring(front, 1)}${moon(t.cyan, 5, '0;1')}
</g>
<text x="${x0}" y="118" font-family="${fonts.sans}" font-size="68" font-weight="700" letter-spacing="-1" fill="url(#nameGrad)"${t.glow > 0.5 ? ' filter="url(#glow)"' : ''}>${esc(name)}</text>
<g font-family="${fonts.mono}" font-size="${fs}" fill="${t.text}">
<text x="${x0}" y="${ty}" fill="${t.cyan}">&gt;</text>
<g clip-path="url(#typeClip)">${lineEls}</g>
<rect y="${ty - fs + 3}" width="11" height="${fs + 2}" fill="${t.cyan}" x="${tx + 2}"><animate attributeName="x" values="${xs}" keyTimes="${kt}" calcMode="discrete" dur="${r4(total)}s" repeatCount="indefinite"/><animate attributeName="opacity" values="1;0" dur="1s" calcMode="discrete" repeatCount="indefinite"/></rect>
</g>
</svg>`;
}

function divider(t) {
  const W = 1280, H = 24;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-label="divider">
<defs>
<linearGradient id="line" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="${t.cyan}" stop-opacity="0"/><stop offset="0.3" stop-color="${t.cyan}" stop-opacity="0.5"/><stop offset="0.7" stop-color="${t.violet}" stop-opacity="0.5"/><stop offset="1" stop-color="${t.violet}" stop-opacity="0"/></linearGradient>
<linearGradient id="pulse" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="${t.cyan}" stop-opacity="0"/><stop offset="0.5" stop-color="${t.cyan}"/><stop offset="1" stop-color="${t.violet}" stop-opacity="0"/></linearGradient>
${glowFilter('g', 3)}
</defs>
<rect x="0" y="11.5" width="${W}" height="1" fill="url(#line)"/>
<rect x="-160" y="10" width="160" height="4" rx="2" fill="url(#pulse)" filter="url(#g)"><animateTransform attributeName="transform" type="translate" from="0 0" to="${W + 160} 0" dur="5s" repeatCount="indefinite"/></rect>
<g transform="translate(${W / 2} 12)"><rect x="-5" y="-5" width="10" height="10" fill="${t.bg}" stroke="${t.violet}" stroke-width="1.5" transform="rotate(45)"><animateTransform attributeName="transform" type="rotate" from="45" to="405" dur="12s" repeatCount="indefinite"/></rect></g>
</svg>`;
}

function chip(x, y, label, t, color, fs = 13) {
  const w = Math.round(label.length * fs * MONO_W + 30);
  return { w, svg: `<g transform="translate(${x} ${y})"><rect width="${w}" height="30" rx="15" fill="${t.surface}" stroke="${t.border}"/><circle cx="14" cy="15" r="3.5" fill="${color}"/><text x="24" y="19.5" font-family="${fonts.mono}" font-size="${fs}" fill="${t.text}">${esc(label)}</text></g>` };
}

function skills(t, groups) {
  const W = 1280, rowH = 52, top = 16, labelW = 170, H = top * 2 + rowH * Object.keys(groups).length;
  let rows = '';
  Object.entries(groups).forEach(([group, items], r) => {
    const y = top + r * rowH + 8, color = r % 2 ? t.violet : t.cyan;
    let seq = '', x = 0;
    for (const it of items) { const c = chip(x, 0, it, t, color); seq += c.svg; x += c.w + 12; }
    const seqW = x, copies = Math.ceil((W - labelW) / seqW) + 1;
    const all = Array.from({ length: copies }, (_, i) => `<g transform="translate(${i * seqW} 0)">${seq}</g>`).join('');
    const [from, to] = r % 2 ? [-seqW, 0] : [0, -seqW];
    rows += `<text x="24" y="${y + 20}" font-family="${fonts.sans}" font-size="15" font-weight="700" fill="${color}">${esc(group)}</text>
<g clip-path="url(#lane)" mask="url(#fade)"><g transform="translate(${labelW} ${y})"><g>${all}<animateTransform attributeName="transform" type="translate" from="${from} 0" to="${to} 0" dur="${(seqW / 28).toFixed(1)}s" repeatCount="indefinite"/></g></g></g>`;
  });
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-labelledby="title">
<title id="title">${esc(Object.entries(groups).map(([g, i]) => `${g}: ${i.join(', ')}`).join('. '))}</title>
<defs>
<clipPath id="lane"><rect x="${labelW}" y="0" width="${W - labelW}" height="${H}"/></clipPath>
<linearGradient id="fg" x1="0" y1="0" x2="1" y2="0"><stop offset="${labelW / W}" stop-color="#fff" stop-opacity="0"/><stop offset="${(labelW + 60) / W}" stop-color="#fff"/><stop offset="0.95" stop-color="#fff"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient>
<mask id="fade"><rect width="${W}" height="${H}" fill="url(#fg)"/></mask>
</defs>
<rect width="${W}" height="${H}" rx="18" fill="${t.bg}" stroke="${t.border}"/>
${rows}
</svg>`;
}

const TAG_COLOR = { 'Live': 'cyan', 'In progress': 'violet' };

function card(t, p) {
  const W = 440, H = 220, pad = 24;
  const accent = t[TAG_COLOR[p.tag] || 'muted'];
  const tagW = Math.round(p.tag.length * 12 * MONO_W + (p.tag === 'Live' ? 34 : 22));
  const tagDot = p.tag === 'Live' ? `<circle cx="13" cy="12" r="3.5" fill="${accent}"><animate attributeName="opacity" values="1;0.2;1" dur="1.6s" repeatCount="indefinite"/></circle>` : '';
  const pitch = wrap(p.pitch, 48).slice(0, 3).map((l, i) => `<text x="${pad}" y="${92 + i * 22}">${esc(l)}</text>`).join('');
  let cx = pad, chips = '';
  for (const s of p.stack) {
    const w = Math.round(s.length * 12 * MONO_W + 18);
    if (cx + w > W - pad) break;
    chips += `<g transform="translate(${cx} 156)"><rect width="${w}" height="24" rx="12" fill="none" stroke="${t.border}"/><text x="${w / 2}" y="16.5" text-anchor="middle">${esc(s)}</text></g>`;
    cx += w + 8;
  }
  const link = p.url ? '↗ ' + p.url.replace(/^https?:\/\//, '') : p.repo ? '↗ ' + p.repo.replace(/^https:\/\//, '') : 'Private repo, no public link yet';
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-labelledby="title">
<title id="title">${esc(p.title)}: ${esc(p.pitch)}</title>
<defs>
<linearGradient id="border" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${t.cyan}"/><stop offset="0.35" stop-color="${t.border}"/><stop offset="0.65" stop-color="${t.border}"/><stop offset="1" stop-color="${t.violet}"/><animateTransform attributeName="gradientTransform" type="rotate" from="0 0.5 0.5" to="360 0.5 0.5" dur="8s" repeatCount="indefinite"/></linearGradient>
<radialGradient id="corner" cx="100%" cy="0%" r="70%"><stop offset="0" stop-color="${accent}" stop-opacity="${0.18 * t.glow + 0.04}"/><stop offset="1" stop-color="${accent}" stop-opacity="0"/></radialGradient>
</defs>
<rect x="1" y="1" width="${W - 2}" height="${H - 2}" rx="16" fill="${t.surface}"/>
<rect x="1" y="1" width="${W - 2}" height="${H - 2}" rx="16" fill="url(#corner)"/>
<rect x="1" y="1" width="${W - 2}" height="${H - 2}" rx="16" fill="none" stroke="url(#border)" stroke-width="1.5"/>
<text x="${pad}" y="54" font-family="${fonts.sans}" font-size="24" font-weight="700" fill="${t.text}">${esc(p.title)}</text>
<g transform="translate(${W - pad - tagW} 32)"><rect width="${tagW}" height="24" rx="12" fill="none" stroke="${accent}"/>${tagDot}<text x="${p.tag === 'Live' ? 24 : 11}" y="16.5" font-family="${fonts.mono}" font-size="12" fill="${accent}">${esc(p.tag)}</text></g>
<g font-family="${fonts.sans}" font-size="15" fill="${t.muted}">${pitch}</g>
<g font-family="${fonts.mono}" font-size="12" fill="${t.text}">${chips}</g>
<text x="${pad}" y="204" font-family="${fonts.mono}" font-size="12.5" fill="${p.url || p.repo ? t.cyan : t.muted}">${esc(link)}</text>
</svg>`;
}

export function buildAll(root = '.') {
  const read = (f) => JSON.parse(readFileSync(`${root}/${f}`, 'utf8'));
  const projects = read('data/projects.json'), groups = read('data/skills.json');
  const hero = {
    name: 'Agam Sharma',
    taglines: [
      'B.Tech CSE (AI/ML) at Karnavati University',
      'Data Science at IIT Madras',
      'Computer vision, robotics and audio ML',
      'Full-stack web and 3D web with Three.js / R3F',
      'Vice Chair, IEEE at Karnavati University',
    ],
  };
  mkdirSync(`${root}/assets/cards`, { recursive: true });
  const written = [];
  const out = (f, s) => { writeFileSync(`${root}/assets/${f}`, s); written.push(f); };
  for (const [mode, t] of Object.entries(themes)) {
    out(`header-${mode}.svg`, header(t, hero));
    out(`divider-${mode}.svg`, divider(t));
    out(`skills-${mode}.svg`, skills(t, groups));
    for (const p of projects) out(`cards/${p.slug}-${mode}.svg`, card(t, p));
  }
  const readme = `${root}/README.md`;
  let md = readFileSync(readme, 'utf8');
  md = replaceSection(md, 'PROJECTS', cardGrid(projects.filter((p) => p.tag !== 'In progress')));
  md = replaceSection(md, 'IN-PROGRESS', cardGrid(projects.filter((p) => p.tag === 'In progress')));
  writeFileSync(readme, md);
  return written;
}

export function replaceSection(md, name, body) {
  const re = new RegExp(`(<!-- ${name}:START -->)[\\s\\S]*?(<!-- ${name}:END -->)`);
  if (!re.test(md)) throw new Error(`README is missing the ${name} markers`);
  return md.replace(re, (_, a, b) => `${a}\n${body}\n${b}`);
}

export const picture = (base, alt, width) => `<picture><source media="(prefers-color-scheme: dark)" srcset="${base}-dark.svg"><source media="(prefers-color-scheme: light)" srcset="${base}-light.svg"><img src="${base}-dark.svg" alt="${esc(alt)}" width="${width}"></picture>`;

// GitHub moves <img> out of a <picture> nested in <a>, so linked cards use the #gh-*-mode-only fragments instead.
function cardGrid(projects) {
  return projects.map((p) => {
    const href = p.url || p.repo, alt = esc(`${p.title}: ${p.pitch}`);
    if (!href) return picture(`assets/cards/${p.slug}`, `${p.title}: ${p.pitch}`, '49%');
    return ['dark', 'light'].map((m) => `<a href="${href}"><img src="assets/cards/${p.slug}-${m}.svg#gh-${m}-mode-only" alt="${alt}" width="49%"></a>`).join('');
  }).join('\n');
}

if (process.argv[1] === fileURLToPath(import.meta.url)) console.log(buildAll().join('\n'));
