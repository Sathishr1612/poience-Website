#!/usr/bin/env node
/* Static check: every local href/src/srcset/CSS url() exists (case-sensitive), every #anchor exists, every page has one h1, a title, a description and alt text on images. */
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..');
const walk = (d, o = []) => { fs.readdirSync(d, { withFileTypes: true }).forEach(e => { if (['.git', 'node_modules', 'tools', 'apps-script'].includes(e.name)) return; const p = path.join(d, e.name); e.isDirectory() ? walk(p, o) : o.push(p); }); return o; };
const files = walk(ROOT);
const html = files.filter(f => f.endsWith('.html'));
const realCase = p => { // case-sensitive existence check (GitHub Pages is case-sensitive)
  const parts = path.relative(ROOT, p).split(path.sep); let cur = ROOT;
  for (const part of parts) { if (!fs.existsSync(cur) || !fs.readdirSync(cur).includes(part)) return false; cur = path.join(cur, part); } return true; };
const ids = {}; html.forEach(f => { const s = fs.readFileSync(f, 'utf8'); ids[path.basename(f)] = new Set([...s.matchAll(/\sid="([^"]+)"/g)].map(m => m[1])); });
let errs = 0, warns = 0; const bad = (m) => { errs++; console.log('  ERROR ' + m); }; const warn = (m) => { warns++; console.log('  warn  ' + m); };
const refs = (s) => { const r = []; for (const m of s.matchAll(/\b(?:href|src|poster)="([^"]*)"/g)) r.push(m[1]); for (const m of s.matchAll(/\bsrcset="([^"]*)"/g)) m[1].split(',').forEach(x => r.push(x.trim().split(/\s+/)[0])); return r; };
html.forEach(f => {
  const name = path.basename(f), s = fs.readFileSync(f, 'utf8'); console.log(name);
  const redirect = /http-equiv="refresh"/.test(s) || /location[.]replace[(]/.test(s);
  if (!redirect) {
    const h1 = (s.match(/<h1[\s>]/g) || []).length; if (h1 !== 1) bad(`${h1} <h1> elements`);
    if (!/<title>[^<]{10,}<\/title>/.test(s)) bad('missing/short title'); if (!/<meta name="description"\s+content="[^"]{60,}"/.test(s)) bad('missing/short description');
    if (!/<link rel="canonical"/.test(s)) bad('missing canonical');
    (s.match(/<img\b[^>]*>/g) || []).forEach(t => { if (!/\salt=/.test(t)) bad('img without alt: ' + t.slice(0, 80)); if (!/\swidth=/.test(t) || !/\sheight=/.test(t)) warn('img without width/height: ' + (t.match(/src="([^"]+)"/) || [])[1]); });
  }
  refs(s).forEach(r => {
    if (!r || /^(https?:|mailto:|tel:|data:|javascript:)/i.test(r)) return;
    const [p, hash] = r.split('#'); const q = p.split('?')[0];
    const target = q ? path.join(ROOT, decodeURI(q)) : f;
    if (q && !fs.existsSync(target)) return bad('missing file: ' + r);
    if (q && !realCase(target)) bad('case mismatch: ' + r);
    if (hash) { const tn = path.basename(target); if (tn.endsWith('.html') && ids[tn] && !ids[tn].has(hash) && hash !== 'main') bad('missing anchor: ' + r); }
  });
});
console.log('\nCSS / JS references');
['assets/css/style.css'].forEach(c => { const s = fs.readFileSync(path.join(ROOT, c), 'utf8'); for (const m of s.matchAll(/url\(["']?([^"')]+)["']?\)/g)) { if (/^(data:|https?:)/.test(m[1])) continue; const t = path.join(ROOT, path.dirname(c), m[1].split('?')[0]); if (!fs.existsSync(t)) bad('css missing: ' + m[1]); } });
const js = fs.readFileSync(path.join(ROOT, 'assets/js/main.js'), 'utf8'); for (const m of js.matchAll(/assets\/[A-Za-z0-9_./-]+\.(?:png|jpg|webp|svg)/g)) if (!fs.existsSync(path.join(ROOT, m[0]))) bad('js missing: ' + m[0]);
const sm = fs.readFileSync(path.join(ROOT, 'sitemap.xml'), 'utf8'); for (const m of sm.matchAll(/<loc>[^<]*\/([^/<]*)<\/loc>/g)) { const n = m[1] || 'index.html'; if (!fs.existsSync(path.join(ROOT, n))) bad('sitemap entry missing file: ' + n); }
const used = new Set(); html.forEach(f => refs(fs.readFileSync(f, 'utf8')).forEach(r => used.add(r.split('?')[0])));
const cssS = fs.readFileSync(path.join(ROOT, 'assets/css/style.css'), 'utf8');
const imgs = files.filter(f => /assets[\\/]img[\\/].*\.(webp|jpg|png)$/.test(f)).map(f => path.relative(ROOT, f).split(path.sep).join('/'));
const unused = imgs.filter(i => !used.has(i) && !cssS.includes(path.basename(i)) && !js.includes(path.basename(i)) && !/-\d+\.webp$/.test(i));
console.log('\nImages not referenced anywhere:', unused.length ? '\n  ' + unused.join('\n  ') : 'none');
console.log(`\n${errs} error(s), ${warns} warning(s)`); process.exit(errs ? 1 : 0);
