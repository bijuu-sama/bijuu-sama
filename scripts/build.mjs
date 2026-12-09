#!/usr/bin/env node
// Builds every SVG in ../assets from live GitHub data, private repos included
// (read through your local `gh` login; only the rendered numbers are published).
// Run from anywhere:  node scripts/build.mjs
import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import * as art from './art.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const OUT = join(ROOT, 'assets');
const USER = 'bijuu-sama';
const TZ = 'Asia/Kuala_Lumpur';

// Deep-space palette: near-black, ivory light, warm amber/ember, cool teal/blue, a touch of rose.
const C = {
  bg: '#060608', panel: '#0a0a0e', line: '#1f1c1b', text: '#f3ede2', body: '#c9c0b2', dim: '#8b8377', faint: '#38332e',
  amber: '#f2b56b', gold: '#f6d38c', ember: '#e58a62', teal: '#86d4d2', rose: '#ec9fa8', blue: '#a3b8f5', chip: '#110f12',
};
const MONO = `ui-monospace,SFMono-Regular,Menlo,Consolas,'Liberation Mono',monospace`;
const SERIF = `'Iowan Old Style','Palatino Linotype',Palatino,Georgia,serif`;
const CW = 0.6; // monospace glyph width as a fraction of font size

// ── content ────────────────────────────────────────────────────────────────
const PROJECTS = [
  {
    repo: 'bijuu-sama/pendekar-sampai-subuh', file: 'pendekar', kind: 'GAME', year: '2026', accent: 'ember',
    name: 'Pendekar', sub: 'Hikayat Yang Hilang', fig: 'total eclipse', scene: () => art.eclipse({ cx: 0.35 }),
    desc: '2D pixel-art Malay-folklore action-adventure for mobile. Built solo for the UMPSA x HUAWEI GameCenter competition 2026.',
    stack: ['TypeScript', 'Mobile'], role: 'solo · code, art, design',
  },
  {
    repo: 'bijuu-sama/zakatflow', file: 'zakatflow', kind: 'PRODUCT', year: '2026', accent: 'gold', live: 'disbursify.me',
    name: 'ZakatFlow', sub: 'Disbursify · disbursify.me', fig: 'ringed giant', scene: () => art.ringed({ cx: 0.1 }),
    desc: 'Multi-tenant zakat & financial-aid platform. Institutions run applications, approvals, funds and disbursements online.',
    stack: ['React 19', 'Laravel'], role: 'full-stack developer',
  },
  {
    repo: 'cukrudevsolutions/ITMS', file: 'itms', kind: 'CLIENT', year: '2026', accent: 'blue',
    name: 'ITMS', sub: 'Integrated Training Management System', fig: 'open cluster', scene: () => art.constellation({ aspect: 2.44 }),
    desc: 'Training system for a university TVET academy: courses, enrolment, attendance, certificates and reporting in one place.',
    stack: ['Laravel 12', 'MySQL'], role: 'full-stack developer',
  },
  {
    repo: 'cukrudevsolutions/gredku', also: ['cukrudevsolutions/gredku-app'], file: 'gredku', kind: 'CLIENT', year: '2026', accent: 'teal', live: 'gredku.com', logo: 'gredku-logo.png',
    name: 'GredKu', sub: 'GPA/CGPA projection · gredku.com', fig: 'aurora borealis', scene: () => art.aurora(),
    desc: 'Lets Malaysian public-university students calculate, record and project their GPA/CGPA on their own university\'s grading system.',
    stack: ['Laravel', 'Flutter'], role: 'developer · web + mobile',
  },
  {
    repo: 'cukrudevsolutions/hrms', file: 'hrms', kind: 'CLIENT', year: '2026', accent: 'amber',
    name: 'HRMS', sub: 'Human resource management system', fig: 'trinary system', scene: () => art.trinary(),
    desc: 'HR system for staff records and day-to-day HR workflows.',
    stack: ['Laravel', 'JavaScript'], role: 'developer',
  },
  {
    repo: 'bijuu-sama/ilma', file: 'ilma', kind: 'PRODUCT', year: '2026', accent: 'rose',
    name: 'Ilma', sub: 'Gamified study app', fig: 'bloom nebula', scene: () => art.bloom({ scale: 1.45, seed: 9 }),
    desc: 'A gamification productivity app for studying, built as a React front end on a Laravel API.',
    stack: ['React 19', 'Laravel'], role: 'full-stack developer',
  },
  {
    repo: 'bijuu-sama/pocket-room', file: 'pocket-room', kind: 'AI', year: '2026', accent: 'blue',
    name: 'Pocket Room', sub: 'AI companion + personal assistant', fig: 'crescent & companion', scene: () => art.crescent({ cx: 0.45 }),
    desc: 'A hand-sketched field where Mika, an AI companion, lives. She chats, plays, and runs your calendar, to-dos, reminders and notes.',
    stack: ['JavaScript', 'LLM'], role: 'solo developer',
  },
  {
    repo: 'bijuu-sama/drive-reader', file: 'drive-reader', kind: 'TOOL', year: '2026', accent: 'teal',
    name: 'Drive Reader', sub: 'github.com/bijuu-sama/drive-reader', fig: 'spiral galaxy', scene: () => art.spiral({ scale: 1.15 }),
    desc: 'A PDF ebook reader for the books sitting in a Google Drive folder.',
    stack: ['TypeScript'], role: 'solo developer',
  },
];

const COOP = [
  { repo: 'asbulkhalid/calmspace', name: 'CalmSpace', desc: 'Web portal for mental-health support and accessibility.', stack: 'Laravel · Blade', accent: 'teal' },
  { repo: 'cb23037-bot/SAMS', name: 'SAMS', desc: 'Student Academic Management System.', stack: 'Flutter · Dart', accent: 'rose' },
  { repo: 'ZafranYusof/malaysia-news-sentiment', name: 'MY News Sentiment', desc: 'Sentiment analysis of Malaysian news.', stack: 'JavaScript · Python', accent: 'amber' },
];

const LANG_COLOR = { PHP: C.rose, TypeScript: C.teal, JavaScript: C.amber, Dart: C.blue, Python: C.gold };

// Markup and native boilerplate (Flutter runners etc.) say little about what I write.
const IGNORE_LANGS = new Set(['HTML', 'CSS', 'SCSS', 'Blade', 'C', 'C++', 'CMake', 'Objective-C', 'Swift', 'Kotlin', 'Shell', 'Java']);

// ── data ───────────────────────────────────────────────────────────────────
const gh = (...args) => execFileSync('gh', ['api', ...args], { encoding: 'utf8', maxBuffer: 64e6 });
const ghJson = (...args) => JSON.parse(gh(...args));

function commitDates(repo) {
  try {
    return gh('--paginate', `repos/${repo}/commits?author=${USER}&per_page=100`, '--jq', '.[].commit.author.date')
      .split('\n').filter(Boolean);
  } catch { return []; }
}

const allRepos = [...PROJECTS.flatMap((p) => [p.repo, ...(p.also ?? [])]), ...COOP.map((c) => c.repo)];
const meta = {};
for (const repo of allRepos) {
  const r = ghJson(`repos/${repo}`);
  meta[repo] = { private: r.private, langs: ghJson(`repos/${repo}/languages`), dates: commitDates(repo) };
}
const commitsOf = (repos) => repos.reduce((n, r) => n + meta[r].dates.length, 0);
for (const p of PROJECTS) { p.private = meta[p.repo].private; p.commits = commitsOf([p.repo, ...(p.also ?? [])]); }
for (const c of COOP) c.commits = meta[c.repo].dates.length;

const totalCommits = commitsOf(allRepos);
const privateCount = allRepos.filter((r) => meta[r].private).length;

// Languages weighted by how much I committed to each repo, so a big repo I barely touched doesn't dominate.
const langScore = {};
for (const repo of allRepos) {
  const entries = Object.entries(meta[repo].langs).filter(([l]) => !IGNORE_LANGS.has(l));
  const sum = entries.reduce((s, [, b]) => s + b, 0);
  const weight = Math.max(meta[repo].dates.length, 2);
  for (const [l, b] of entries) langScore[l] = (langScore[l] ?? 0) + (b / sum) * weight;
}
const langTotal = Object.values(langScore).reduce((a, b) => a + b, 0);
const langs = Object.entries(langScore).sort((a, b) => b[1] - a[1])
  .map(([name, s]) => ({ name, pct: (s / langTotal) * 100 })).filter((l) => l.pct >= 0.5).slice(0, 6);

// Commit heatmap for the last 53 weeks, private repos included.
const dayKey = (d) => d.toLocaleDateString('en-CA', { timeZone: TZ });
const perDay = {};
for (const repo of allRepos) for (const iso of meta[repo].dates) { const k = dayKey(new Date(iso)); perDay[k] = (perDay[k] ?? 0) + 1; }
const today = new Date(`${dayKey(new Date())}T00:00:00Z`);
const start = new Date(today); start.setUTCDate(start.getUTCDate() - 52 * 7 - today.getUTCDay());
const weeks = [];
for (let w = 0; w < 53; w++) {
  const col = [];
  for (let d = 0; d < 7; d++) {
    const day = new Date(start); day.setUTCDate(start.getUTCDate() + w * 7 + d);
    col.push(day > today ? null : { day, n: perDay[day.toISOString().slice(0, 10)] ?? 0 });
  }
  weeks.push(col);
}
const yearCommits = weeks.flat().filter(Boolean).reduce((s, c) => s + c.n, 0);

// ── svg helpers ────────────────────────────────────────────────────────────
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const CSS = `
@keyframes in{from{opacity:0;transform:translateY(4px)}to{opacity:1;transform:none}}
.f{opacity:0;animation:in .6s ease-out forwards}
@keyframes up{from{opacity:0}to{opacity:1}}
.u{opacity:0;animation:up .8s ease-out forwards}
@keyframes breathe{0%,100%{opacity:.88}50%{opacity:1}}
.breathe{animation:breathe 6s ease-in-out infinite}
@keyframes blink{50%{opacity:0}}
.cur{animation:blink 1.2s steps(1) infinite}
@media (prefers-reduced-motion:reduce){.f,.u{opacity:1;animation:none}.breathe,.cur{animation:none}}
`;
const DEFS = `<defs>
<filter id="bloom" x="-5%" y="-5%" width="110%" height="110%"><feGaussianBlur in="SourceGraphic" stdDeviation="3" result="wide"/><feGaussianBlur in="SourceGraphic" stdDeviation=".8" result="near"/><feMerge><feMergeNode in="wide"/><feMergeNode in="near"/><feMergeNode in="SourceGraphic"/></feMerge></filter>
<filter id="glow" x="-10%" y="-30%" width="120%" height="160%"><feGaussianBlur stdDeviation="2" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter>
<linearGradient id="warm" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="${C.text}"/><stop offset=".6" stop-color="${C.gold}"/><stop offset="1" stop-color="${C.amber}"/></linearGradient>
<linearGradient id="fadeL" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="${C.amber}" stop-opacity=".5"/><stop offset="1" stop-color="${C.amber}" stop-opacity="0"/></linearGradient>
</defs>`;

const doc = (w, h, body, css = '') => `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" font-family="${MONO}">
<style>${CSS}${css}</style>
${DEFS}
${body}
</svg>
`;

function t(x, y, s, o = {}) {
  const { size = 12, fill = C.text, anchor, weight, cls, delay, ls, filter, family, italic } = o;
  return `<text x="${x}" y="${y}" font-size="${size}" fill="${fill}"${family ? ` font-family="${family}"` : ''}${italic ? ' font-style="italic"' : ''}${anchor ? ` text-anchor="${anchor}"` : ''}${weight ? ` font-weight="${weight}"` : ''}${ls ? ` letter-spacing="${ls}"` : ''}${filter ? ` filter="${filter}"` : ''}${cls ? ` class="${cls}"` : ''}${delay != null ? ` style="animation-delay:${delay.toFixed(2)}s"` : ''} xml:space="preserve">${s}</text>`;
}
const T = (x, y, s, o) => t(x, y, esc(s), o);
const span = (s, fill, extra = '') => `<tspan fill="${fill}"${extra}>${esc(s)}</tspan>`;
const serif = (x, y, s, size, fill = C.text, o = {}) => T(x, y, s, { size, fill, family: SERIF, italic: true, ...o });
const chip = (x, y, label, color, size = 10.5) => {
  const w = label.length * size * CW + 18;
  return { w, svg: `<rect x="${x}" y="${y}" width="${w}" height="20" rx="10" fill="${C.chip}" stroke="${color}" stroke-opacity=".4"/>${T(x + w / 2, y + 14, label, { size, fill: color, anchor: 'middle', ls: 0.5 })}` };
};

function wrap(s, n) {
  const out = []; let line = '';
  for (const word of s.split(' ')) {
    if (`${line} ${word}`.trim().length > n) { out.push(line); line = word; } else line = `${line} ${word}`.trim();
  }
  if (line) out.push(line);
  return out;
}

// Renders a scene as rows of per-character coloured text with a bloom glow.
function artBlock(scene, { x, y, cols, rows, size, delay = 0.1 }) {
  const cw = size * CW; const lh = size * 1.18;
  const grid = art.raster(scene, cols, rows, cw, lh);
  const used = new Set(); let glyphs = 0;
  const lines = grid.map((row, r) => {
    let out = ''; let run = ''; let cls;
    const flush = () => { if (run) out += cls ? `<tspan class="${cls}">${esc(run)}</tspan>` : esc(run); run = ''; };
    for (const [g, hex] of row) {
      const k = hex ? `k${hex.slice(1)}` : cls;
      if (hex) { used.add(hex); glyphs++; }
      if (k !== cls) { flush(); cls = k; }
      run += g;
    }
    flush();
    if (!row.some(([, hex]) => hex)) return '';
    return `<text x="${x}" y="${(y + (r + 0.82) * lh).toFixed(1)}" textLength="${(cols * cw).toFixed(1)}" lengthAdjust="spacing" xml:space="preserve" class="u" style="animation-delay:${(delay + r * 0.018).toFixed(2)}s">${out}</text>`;
  }).filter(Boolean);
  return {
    svg: `<g font-size="${size}" filter="url(#bloom)" class="breathe">${lines.join('\n')}</g>`,
    css: [...used].map((h) => `.k${h.slice(1)}{fill:${h}}`).join(''),
    glyphs,
  };
}

// ── hero ───────────────────────────────────────────────────────────────────
function hero() {
  const W = 960; const H = 480;
  const portrait = art.readPPM(readFileSync(join(dirname(fileURLToPath(import.meta.url)), 'portrait.ppm')));
  const sky = artBlock(art.photo(portrait, { cx: 1.0, floor: 0.15, gamma: 1.1 }), { x: 5, y: 6, cols: 264, rows: 66, size: 6, delay: 0.05 });
  const banner = [
    '██████╗  █████╗  █████╗ ███╗   ██╗',
    '██╔══██╗██╔══██╗██╔══██╗████╗  ██║',
    '██████╔╝███████║███████║██╔██╗ ██║',
    '██╔═══╝ ██╔══██║██╔══██║██║╚██╗██║',
    '██║     ██║  ██║██║  ██║██║ ╚████║',
    '╚═╝     ╚═╝  ╚═╝╚═╝  ╚═╝╚═╝  ╚═══╝',
  ];
  const rows = [
    ['Stack', 'Laravel · React · TypeScript · Flutter'],
    ['Repos', `${allRepos.length} · ${privateCount} of them private`],
    ['Commits', `${totalCommits}+ across all of them`],
    ['Live', 'disbursify.me'],
    ['GitHub', `github.com/${USER}`],
  ];
  // A soft dark veil keeps the text side calm while the nebula glows on the right.
  let body = `<rect x=".5" y=".5" width="${W - 1}" height="${H - 1}" rx="16" fill="${C.bg}" stroke="${C.line}"/>
<clipPath id="hc"><rect x=".5" y=".5" width="${W - 1}" height="${H - 1}" rx="16"/></clipPath><g clip-path="url(#hc)">${sky.svg}</g>
<rect x="1" y="1" width="560" height="${H - 2}" rx="15" fill="url(#veil)"/>
<defs><linearGradient id="veil" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="${C.bg}" stop-opacity=".92"/><stop offset=".75" stop-color="${C.bg}" stop-opacity=".7"/><stop offset="1" stop-color="${C.bg}" stop-opacity="0"/></linearGradient></defs>`;
  body += T(44, 66, '✦  HIZBU FARHAN  ·  MALAYSIA', { size: 11, fill: C.amber, ls: 3, cls: 'f', delay: 0.2 });
  body += `<g filter="url(#glow)">${banner.map((l, i) => T(44, 98 + i * 15, l, { size: 14, fill: 'url(#warmB)', cls: 'f', delay: 0.3 + i * 0.06 })).join('')}</g>
<defs><linearGradient id="warmB" gradientUnits="userSpaceOnUse" x1="44" y1="0" x2="330" y2="0"><stop offset="0" stop-color="${C.text}"/><stop offset=".6" stop-color="${C.gold}"/><stop offset="1" stop-color="${C.amber}"/></linearGradient></defs>`;
  body += serif(44, 222, 'Full-stack developer.', 24, C.text, { cls: 'f', delay: 0.8 });
  body += T(44, 248, 'I build web products, and simple games on the side.', { size: 12, fill: C.body, cls: 'f', delay: 0.9 });
  rows.forEach(([label, value], i) => {
    const dots = '.'.repeat(Math.max(2, 54 - label.length - value.length - 2));
    body += t(44, 290 + i * 21, `${span(label, C.text)}${span(` ${dots} `, C.faint)}${span(value, C.body)}`, { size: 12, cls: 'f', delay: 1 + i * 0.08 });
  });
  let cx = 44;
  [['FULL-STACK', C.amber], ['SIMPLE GAMES', C.rose], ['UI · MOTION', C.teal]].forEach(([label, color]) => { const c = chip(cx, 412, label, color); body += `<g class="f" style="animation-delay:1.5s">${c.svg}</g>`; cx += c.w + 8; });
  body += T(W - 28, H - 22, `fig. 01 — portrait in light, ${sky.glyphs.toLocaleString('en')} characters`, { size: 10, fill: C.dim, anchor: 'end', cls: 'f', delay: 1.8 });
  return doc(W, H, body, sky.css);
}

// ── section divider: a strip of milky way with the title over it ───────────
function divider(index, title, note, color, seed) {
  const W = 960; const H = 64;
  const strip = artBlock(art.band({ seed }), { x: 0, y: 3, cols: 320, rows: 10, size: 5 });
  return doc(W, H, `${strip.svg}
<rect x="0" y="12" width="420" height="40" fill="url(#fadeBg)"/>
<defs><linearGradient id="fadeBg" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="${C.bg}" stop-opacity=".9"/><stop offset="1" stop-color="${C.bg}" stop-opacity="0"/></linearGradient></defs>
${T(10, 39, `✦ ${index}`, { size: 11, fill: color, ls: 2 })}
${serif(58, 40, title, 24, C.text)}
${T(W - 10, 39, note, { size: 11, fill: C.dim, anchor: 'end' })}`, strip.css);
}

// ── project card ───────────────────────────────────────────────────────────
function card(p, i, maxCommits) {
  const W = 460; const H = 386; const accent = C[p.accent];
  const px = 14; const py = 42; const pw = W - 28; const ph = 182;
  const sky = artBlock(p.scene(), { x: px, y: py + 2, cols: 144, rows: 30, size: 5, delay: 0.05 });
  let body = `<rect x=".5" y=".5" width="${W - 1}" height="${H - 1}" rx="14" fill="${C.bg}" stroke="${C.line}"/>
${t(18, 27, `${span(`✦ ${String(i + 1).padStart(2, '0')}  `, accent)}${span(`${p.kind} · ${p.year}`, C.dim)}`, { size: 10.5, ls: 1.5 })}`;
  if (p.private) {
    const lab = p.live ? 'CLASSIFIED · LIVE' : 'CLASSIFIED'; const w = lab.length * 10 * CW + 14 + lab.length * 1.5;
    body += `<rect x="${W - 18 - w}" y="12" width="${w}" height="20" rx="3" fill="none" stroke="${C.ember}" stroke-opacity=".7" stroke-dasharray="3 2"/>${T(W - 18 - w / 2, 26, lab, { size: 10, fill: C.ember, anchor: 'middle', ls: 1.5 })}`;
  } else {
    body += `<circle cx="${W - 74}" cy="22" r="3.5" fill="${C.teal}" class="cur"/>${T(W - 18, 26, 'PUBLIC', { size: 10.5, fill: C.teal, anchor: 'end', ls: 1.5 })}`;
  }
  body += `<rect x="${px}" y="${py}" width="${pw}" height="${ph}" rx="10" fill="${C.panel}" stroke="${C.line}"/>
<clipPath id="ap"><rect x="${px}" y="${py}" width="${pw}" height="${ph}" rx="10"/></clipPath>
<g clip-path="url(#ap)">${sky.svg}</g>
${T(px + pw - 10, py + ph - 9, `fig. — ${p.fig}`, { size: 9, fill: C.dim, anchor: 'end' })}`;
  if (p.logo) {
    // The product's own logo sits on a light plate centred over the art.
    const src = readFileSync(join(dirname(fileURLToPath(import.meta.url)), p.logo)).toString('base64');
    // Source is 272×110; the last 14px hold a stray cursor bar from the screenshot, so show only 258px.
    const lw = 220; const lh = Math.round(lw * 110 / 258); const lx = px + (pw - lw) / 2; const ly = py + (ph - lh) / 2;
    body += `<g class="f" style="animation-delay:.6s"><rect x="${lx - 6}" y="${ly - 6}" width="${lw + 12}" height="${lh + 12}" rx="14" fill="#fdf8f0" filter="url(#glow)"/>
<clipPath id="lg"><rect x="${lx}" y="${ly}" width="${lw}" height="${lh}" rx="10"/></clipPath>
<g clip-path="url(#lg)"><svg x="${lx}" y="${ly}" width="${lw}" height="${lh}" viewBox="0 0 258 110"><image href="data:image/png;base64,${src}" width="272" height="110"/></svg></g></g>`;
  }

  body += serif(18, 262, p.name, 27, C.text);
  let cx = W - 18;
  for (const s of [...p.stack].reverse()) { cx -= chip(0, 0, s, accent).w; body += chip(cx, 245, s, accent).svg; cx -= 6; }
  body += T(18, 283, p.sub, { size: 11, fill: accent });
  wrap(p.desc, 58).slice(0, 3).forEach((l, k) => { body += T(18, 308 + k * 17, l, { size: 12, fill: C.body }); });
  body += `<line x1="18" y1="354" x2="${W - 18}" y2="354" stroke="${C.line}"/>
${t(18, 373, `${span('role  ', accent)}${span(p.role, C.dim)}`, { size: 11 })}`;
  if (p.commits >= 5) {
    const filled = Math.max(1, Math.round((p.commits / maxCommits) * 12));
    body += t(W - 18, 373, `${span('commits ', C.dim)}${span('━'.repeat(filled), accent)}${span('━'.repeat(12 - filled), C.faint)}${span(` ${p.commits}`, C.text)}`, { size: 11, anchor: 'end' });
  }
  return doc(W, H, body, sky.css);
}

// ── co-op panel ────────────────────────────────────────────────────────────
function coop() {
  const W = 960; const H = 138; const col = W / 3;
  let body = `<rect x=".5" y=".5" width="${W - 1}" height="${H - 1}" rx="14" fill="${C.bg}" stroke="${C.line}"/>`;
  COOP.forEach((c, i) => {
    const x = 24 + i * col; const color = C[c.accent];
    if (i) body += `<line x1="${i * col}" y1="22" x2="${i * col}" y2="${H - 22}" stroke="${C.line}"/>`;
    body += `<g class="f" style="animation-delay:${(0.15 + i * 0.15).toFixed(2)}s">`;
    body += `${T(x, 36, '✦', { size: 12, fill: color })}${serif(x + 18, 37, c.name, 19, C.text)}`;
    wrap(c.desc, 40).slice(0, 2).forEach((l, k) => { body += T(x, 62 + k * 16, l, { size: 11.5, fill: C.body }); });
    body += T(x, 104, c.stack, { size: 11, fill: color });
    body += T(x, 122, c.commits >= 5 ? `${c.repo} · ${c.commits} commits` : c.repo, { size: 10, fill: C.dim });
    body += '</g>';
  });
  return doc(W, H, body);
}

// ── stats: languages + heatmap ─────────────────────────────────────────────
const ICONS = JSON.parse(readFileSync(join(dirname(fileURLToPath(import.meta.url)), 'icons.json'), 'utf8'));
// Tools I actually ship with (simple-icons slug, label, brand colour).
const SKILLS = [
  ['php', 'PHP', '#8c9ade'], ['laravel', 'Laravel', '#ff4b3f'], ['javascript', 'JavaScript', '#f7df1e'], ['typescript', 'TypeScript', '#4f8fe0'],
  ['react', 'React', '#61dafb'], ['nextdotjs', 'Next.js', C.text], ['nodedotjs', 'Node.js', '#6cc24a'], ['tailwindcss', 'Tailwind CSS', '#38bdf8'],
  ['flutter', 'Flutter', '#54c5f8'], ['dart', 'Dart', '#2cb7f6'], ['mysql', 'MySQL', '#5d9fd3'], ['github', 'GitHub', C.text],
];
const label = (x, y, s, anchor) => T(x, y, `[ ${s} ]`, { size: 11, fill: C.dim, ls: 3, anchor });

function stats() {
  const W = 960; const H = 176; const lw = 560;
  let body = `<rect x=".5" y=".5" width="${lw - 1}" height="${H - 1}" rx="14" fill="${C.bg}" stroke="${C.line}"/>
<rect x="${lw + 16.5}" y=".5" width="${W - lw - 17}" height="${H - 1}" rx="14" fill="${C.bg}" stroke="${C.line}"/>
${label(26, 36, 'TOP LANGUAGES')}`;
  const bx = 26; const bw = lw - 52; let x = bx;
  langs.forEach((l, i) => {
    const w = (l.pct / 100) * bw; const color = LANG_COLOR[l.name] ?? C.amber;
    body += `<rect x="${x.toFixed(1)}" y="54" width="${Math.max(1, w - 2).toFixed(1)}" height="10" rx="2" fill="${color}" class="f" style="animation-delay:${(0.1 + i * 0.1).toFixed(2)}s"/>`;
    const lx = bx + (i % 2) * (bw / 2); const ly = 96 + Math.floor(i / 2) * 26;
    body += `<circle cx="${lx + 5}" cy="${ly - 4}" r="5" fill="${color}"/>${t(lx + 18, ly, `${span(l.name, C.text)}${span(` ${l.pct.toFixed(1)}%`, C.dim)}`, { size: 13 })}`;
    x += w;
  });
  body += T(lw - 26, H - 16, 'weighted by my commits · markup excluded', { size: 9.5, fill: C.faint, anchor: 'end' });

  const rx = lw + 16; const rw = W - rx; const tile = 40; const gap = 10; const perRow = 6;
  body += label(rx + rw / 2, 36, 'TECHNOLOGIES & SKILLS', 'middle');
  const gx = rx + (rw - (perRow * tile + (perRow - 1) * gap)) / 2;
  SKILLS.forEach(([slug, name, color], i) => {
    const x0 = gx + (i % perRow) * (tile + gap); const y0 = 56 + Math.floor(i / perRow) * (tile + gap);
    body += `<g class="f" style="animation-delay:${(0.2 + i * 0.05).toFixed(2)}s"><title>${esc(name)}</title><rect x="${x0}" y="${y0}" width="${tile}" height="${tile}" rx="9" fill="${C.chip}" stroke="${color}" stroke-opacity=".35"/>
<svg x="${x0 + 9}" y="${y0 + 9}" width="22" height="22" viewBox="0 0 24 24"><path d="${ICONS[slug]}" fill="${color}"/></svg></g>`;
  });
  return doc(W, H, body);
}

// ── telemetry: contribution graph in a terminal window ────────────────────
const fmtDay = (d) => d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' });
const days = weeks.flat().filter(Boolean);
let longest = 0; let run = 0;
for (const c of days) { run = c.n ? run + 1 : 0; longest = Math.max(longest, run); }
let current = 0;
for (let i = days.length - 1; i >= 0; i--) { if (days[i].n) current++; else if (i === days.length - 1) continue; else break; }
const best = days.reduce((a, c) => (c.n > a.n ? c : a), days[0]);

function activity() {
  const W = 960; const H = 330; const cell = 13; const step = 16; const gx = 74; const gy = 92;
  let body = `<rect x=".5" y=".5" width="${W - 1}" height="${H - 1}" rx="14" fill="${C.bg}" stroke="${C.line}"/>
<path d="M14.5 .5h${W - 29}a14 14 0 0 1 14 14v29.5h-${W - 1}v-29.5a14 14 0 0 1 14-14z" fill="${C.panel}"/><line x1="1" y1="44.5" x2="${W - 1}" y2="44.5" stroke="${C.line}"/>
<circle cx="26" cy="22" r="6" fill="#ec6a5e"/><circle cx="46" cy="22" r="6" fill="#f4bf4f"/><circle cx="66" cy="22" r="6" fill="#61c554"/>
${T(W / 2, 27, `${USER}@github: ~/contributions --graph`, { size: 13, fill: C.dim, anchor: 'middle' })}`;
  let lastMonth = -1;
  weeks.forEach((col, w) => {
    const first = col.find(Boolean); if (!first) return; const m = first.day.getUTCMonth();
    if (m !== lastMonth && w < 51) { body += T(gx + w * step, gy - 12, first.day.toLocaleString('en', { month: 'short', timeZone: 'UTC' }), { size: 11, fill: C.dim }); lastMonth = m; }
  });
  ['Mon', 'Wed', 'Fri'].forEach((d, i) => { body += T(22, gy + (1 + i * 2) * step + 10, d, { size: 11, fill: C.dim }); });
  const shades = ['#141218', '#3d241d', '#74402c', C.ember, C.amber, C.gold];
  const level = (n) => (n === 0 ? 0 : n === 1 ? 1 : n <= 3 ? 2 : n <= 6 ? 3 : n <= 10 ? 4 : 5);
  weeks.forEach((col, w) => col.forEach((c, d) => {
    if (!c) return;
    body += `<rect x="${gx + w * step}" y="${gy + d * step}" width="${cell}" height="${cell}" rx="3" fill="${shades[level(c.n)]}" class="u" style="animation-delay:${(0.1 + w * 0.012).toFixed(2)}s"><title>${c.n} commit${c.n === 1 ? '' : 's'} on ${fmtDay(c.day)}</title></rect>`;
  }));
  const ly = gy + 7 * step + 18; let lx = W - 70 - shades.length * step;
  body += T(lx - 8, ly + 10, 'Less', { size: 11, fill: C.dim, anchor: 'end' });
  shades.forEach((s) => { body += `<rect x="${lx}" y="${ly}" width="${cell}" height="${cell}" rx="3" fill="${s}"/>`; lx += step; });
  body += T(lx + 4, ly + 10, 'More', { size: 11, fill: C.dim });
  const fy = ly + 34;
  body += `<line x1="1" y1="${fy - 6}" x2="${W - 1}" y2="${fy - 6}" stroke="${C.line}"/>`;
  body += t(30, fy + 24, `${span(String(yearCommits), C.teal, ' font-weight="700"')}${span(' commits in the last year · private repos included', C.body)}`, { size: 14 });
  body += t(30, fy + 50, `${span('current streak ', C.body)}${span(`${current} day${current === 1 ? '' : 's'}`, C.amber, ' font-weight="700"')}${span('  ·  longest ', C.body)}${span(`${longest} days`, C.amber, ' font-weight="700"')}`, { size: 14 });
  body += T(W - 30, fy + 24, `${fmtDay(days[0].day)} → ${fmtDay(days[days.length - 1].day)}`, { size: 14, fill: C.body, anchor: 'end' });
  body += t(W - 30, fy + 50, `${span('best day ', C.body)}${span(String(best.n), C.amber, ' font-weight="700"')}${span(` on ${fmtDay(best.day)}`, C.body)}`, { size: 14, anchor: 'end' });
  return doc(W, H, body);
}

// ── telemetry: habits, from every commit's local time ─────────────────────
const stamps = allRepos.flatMap((r) => meta[r].dates).map((iso) => new Date(iso));
const local = (d, o) => d.toLocaleString('en-US', { timeZone: TZ, ...o });
const hours = stamps.map((d) => +local(d, { hour: 'numeric', hourCycle: 'h23' }));
const pctOf = (f) => Math.round((hours.filter(f).length / hours.length) * 100);
const slots = [
  ['Morning', '5am–12pm', pctOf((h) => h >= 5 && h < 12)], ['Afternoon', '12–6pm', pctOf((h) => h >= 12 && h < 18)],
  ['Evening', '6–10pm', pctOf((h) => h >= 18 && h < 22)], ['Late night', '10pm–5am', pctOf((h) => h >= 22 || h < 5)],
];
const tally = (key) => { const m = {}; for (const d of stamps) { const k = key(d); m[k] = (m[k] ?? 0) + 1; } return Object.entries(m).sort((a, b) => b[1] - a[1]); };
const byWeekday = tally((d) => local(d, { weekday: 'long' }));
const byMonth = tally((d) => local(d, { month: 'long', year: 'numeric' }));
const afterSix = pctOf((h) => h >= 18 || h < 5);

function insights() {
  const W = 960; const H = 214; const mid = 520;
  let body = `<rect x=".5" y=".5" width="${W - 1}" height="${H - 1}" rx="14" fill="${C.bg}" stroke="${C.line}" stroke-dasharray="4 3"/>
${T(W / 2, 32, 'INSIGHTS & HABITS', { size: 12, fill: C.teal, anchor: 'middle', ls: 3, weight: 700 })}
<line x1="26" y1="46.5" x2="${W - 26}" y2="46.5" stroke="${C.line}"/><line x1="${mid - 20}.5" y1="62" x2="${mid - 20}.5" y2="${H - 22}" stroke="${C.line}"/>
${T(26, 72, 'KEY INSIGHTS', { size: 11, fill: C.amber, ls: 2, weight: 700 })}${T(mid, 72, 'WHEN I COMMIT', { size: 11, fill: C.amber, ls: 2, weight: 700 })}`;
  const schedule = afterSix >= 50 ? ['Night-owl schedule', `${afterSix}% of my commits land after 6 PM`] : [`${slots.slice().sort((a, b) => b[2] - a[2])[0][0]} person`, `only ${afterSix}% of my commits land after 6 PM`];
  const items = [
    ['▸', ...schedule],
    ['›', `Peak day: ${byWeekday[0][0]}`, `${byWeekday[0][1]} of ${stamps.length} commits`],
    ['#', `Core language: ${langs[0].name}`, `${langs[0].pct.toFixed(0)}% of my commit-weighted code`],
  ];
  items.forEach(([mark, head, sub], i) => {
    const y = 100 + i * 38;
    body += t(26, y, `${span(`${mark} `, C.amber)}${span(head, C.text, ' font-weight="700"')}`, { size: 13, cls: 'f', delay: 0.2 + i * 0.15 });
    body += T(44, y + 17, sub, { size: 11.5, fill: C.dim, cls: 'f', delay: 0.25 + i * 0.15 });
  });
  slots.forEach(([name, range, p], i) => {
    const y = 100 + i * 24; const cells = 20; const on = Math.round((p / 100) * cells);
    body += t(mid, y, `${span(name.padEnd(11), C.body)}${span('█'.repeat(on), C.teal)}${span('░'.repeat(cells - on), C.faint)}${span(` ${String(p).padStart(3)}%`, C.text)}${span(`  ${range}`, C.dim)}`, { size: 12, cls: 'f', delay: 0.3 + i * 0.1 });
  });
  body += t(mid, 196, `${span('peak month ', C.dim)}${span(byMonth[0][0], C.gold)}${span(`  ·  ${byMonth[0][1]} commits`, C.dim)}`, { size: 12 });
  body += T(W - 26, 196, `${TZ.split('/')[1].replace('_', ' ')} time`, { size: 9.5, fill: C.faint, anchor: 'end' });
  return doc(W, H, body);
}

// ── sign-off: sunrise over a planet's rim ─────────────────────────────────
function end() {
  const W = 960; const H = 236;
  const sky = artBlock(art.horizon({ aspect: 4.07 }), { x: 0, y: 0, cols: 320, rows: 40, size: 5 });
  return doc(W, H, `<rect x=".5" y=".5" width="${W - 1}" height="${H - 1}" rx="16" fill="${C.bg}" stroke="${C.line}"/>
<clipPath id="ec"><rect x=".5" y=".5" width="${W - 1}" height="${H - 1}" rx="16"/></clipPath><g clip-path="url(#ec)">${sky.svg}</g>
${serif(W / 2, 70, 'Private source stays private. The demo doesn’t.', 26, C.text, { anchor: 'middle', cls: 'f', delay: 0.4 })}
${t(W / 2, 100, `${span('→ ', C.amber)}${span(`ask me for a live walkthrough  ·  github.com/${USER}`, C.body)}`, { size: 12, anchor: 'middle', cls: 'f', delay: 0.7 })}`, sky.css);
}

// ── write ──────────────────────────────────────────────────────────────────
mkdirSync(OUT, { recursive: true });
const write = (name, s) => { writeFileSync(join(OUT, name), s); console.log(`wrote assets/${name} (${(s.length / 1024).toFixed(0)} KB)`); };
const maxCommits = Math.max(...PROJECTS.map((p) => p.commits));
const privProjects = PROJECTS.filter((p) => p.private).length;
write('hero.svg', hero());
write('div-work.svg', divider('01', 'Selected work', `${privProjects} private · ${PROJECTS.length - privProjects} public`, C.amber, 71));
PROJECTS.forEach((p, i) => write(`card-${p.file}.svg`, card(p, i, maxCommits)));
write('div-coop.svg', divider('02', 'Co-op', 'team projects I contributed to', C.rose, 72));
write('coop.svg', coop());
write('div-stats.svg', divider('03', 'Telemetry', `${totalCommits}+ commits · ${privateCount} private repos`, C.teal, 73));
write('stats.svg', stats());
write('activity.svg', activity());
write('insights.svg', insights());
write('end.svg', end());
console.log({ totalCommits, yearCommits, privateCount, current, longest, best: `${best.n} ${dayKey(best.day)}`, afterSix, slots: slots.map((x) => `${x[0]} ${x[2]}%`), peakDay: byWeekday[0], peakMonth: byMonth[0], langs: langs.map((l) => `${l.name} ${l.pct.toFixed(1)}%`) });
