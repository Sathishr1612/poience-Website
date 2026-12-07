/* Production minify step.
   Sources live in src/ (edit these). Minified copies are written to assets/ (these are what the site serves).
   Run:  npm run minify   (build.js runs it automatically when the sources changed)
   assets/js/config.js is NOT minified: it holds the settings (GA ID, Apps Script URL) that are edited by hand. */
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..');
const CleanCSS = require('clean-css');
const { minify } = require('terser');

(async () => {
  const log = [];
  /* CSS */
  const css = fs.readFileSync(path.join(ROOT, 'src/css/style.css'), 'utf8');
  const out = new CleanCSS({ level: 1, inline: false }).minify(css);
  if (out.errors.length) { console.error(out.errors); process.exit(1); }
  fs.writeFileSync(path.join(ROOT, 'assets/css/style.css'), out.styles);
  log.push(`style.css ${(css.length / 1024).toFixed(1)} KB -> ${(out.styles.length / 1024).toFixed(1)} KB`);
  /* JS */
  for (const f of ['main.js', 'enquiry.js', 'analytics.js']) {
    const src = fs.readFileSync(path.join(ROOT, 'src/js', f), 'utf8');
    const r = await minify(src, { compress: { passes: 2 }, mangle: true, format: { comments: false } });
    fs.writeFileSync(path.join(ROOT, 'assets/js', f), r.code);
    log.push(`${f} ${(src.length / 1024).toFixed(1)} KB -> ${(r.code.length / 1024).toFixed(1)} KB`);
  }
  console.log(log.join('\n'));
})().catch(e => { console.error(e); process.exit(1); });
