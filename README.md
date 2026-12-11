# POIENCE website

A static website: plain HTML, CSS and JavaScript (no framework). It runs on any static host (GitHub Pages, cPanel, Netlify, S3). The only moving part is the Google Apps Script that receives the enquiry form (see `apps-script/`).

## Pages (15 real pages + 4 redirect stubs)
`index` Home · `for-owners` · `for-tenants` · `services` · `products` · `about` · `contact` (Contact & Support, holds the one enquiry form) · `rental-management` · `property-management` · `property-assessment` · `earn-while-you-exit` · `exit-valuation` · `property-maintenance` · `thank-you` (not indexed) · `privacy`.
Testimonials are a section on the home page (`index.html#testimonials`). `enquiry.html`, `faqs.html`, `portfolio.html` and `smart-products.html` are small redirect stubs so old links keep working (`enquiry.html?type=...` forwards to the Contact form with the same type).

## Editing (important: sources are in `src/` and `tools/`)
```
npm install              once (dev tools only: clean-css and terser, used to minify)
npm run build            minify src/ -> assets/, then regenerate the pages
npm run validate         checks every link, image, anchor, title, h1, description
npm run check            build + validate
```
- Styles: edit `src/css/style.css`. Scripts: edit `src/js/*.js`. `assets/css/style.css` and `assets/js/{main,enquiry,analytics}.js` are the minified copies the site serves; do not edit them by hand (they are overwritten).
- Page text and SEO: `tools/content.js`; shared header/footer/CTA: `tools/build.js`; settings: `tools/config.js`.
- `index.html` is hand-designed; `build.js` only refreshes its navigation, footer links and SEO/schema tags.
- `assets/js/config.js` is the one script that is NOT minified: it holds the form endpoint and Analytics ID that you edit by hand.

## Folders
```
src/css, src/js        editable sources (not deployed)
assets/css, assets/js  minified files served by the site (+ config.js)
assets/img/brand/      logo files (WebP)
assets/img/poience-images/   property photographs (one WebP per photo)
assets/fonts/          self-hosted Libre Caslon Text + Inter (licences included)
assets/videos/         customer testimonial video + poster
apps-script/           Google Apps Script + setup guide for the enquiry form (not deployed)
tools/                 page generator, content, validator, minifier (not deployed)
```
Private client files (PDFs, proposals, ZIPs, originals, unapproved photos, backups) live OUTSIDE this repository in `../Porva-Reference/`. `.gitignore` blocks PDFs, PPTX, ZIP and video files (except the one web testimonial video).

## Deploying
Only website files should be public. `.github/workflows/pages.yml` publishes `*.html`, `robots.txt`, `sitemap.xml` and `assets/` only (never `src/`, `tools/`, `apps-script/`, `node_modules/` or docs). Set Pages source to "GitHub Actions" and run the workflow. Do not change DNS or email settings without approval.

## Going live on Hostinger (domain on GoDaddy)
This is a static site, so Hostinger only needs the website files. The GitHub Pages workflow is just for the demo.
1. Set the real domain in `tools/config.js` (`SITE_URL`), then run `npm run build`. This updates the canonical links, sitemap, robots and social tags.
2. Upload these to the hosting root (`public_html`) with hPanel File Manager or FTP: all `*.html`, `robots.txt`, `sitemap.xml` and the whole `assets/` folder. Do **not** upload `src/`, `tools/`, `apps-script/`, `node_modules/` or the docs.
3. Point the GoDaddy domain at Hostinger: either change the domain nameservers to the two Hostinger gives you, or keep GoDaddy DNS and set the A record to the Hostinger server IP. If the nameservers move to Hostinger, create the website mailboxes there so the mail records (MX) are created automatically. If DNS stays at GoDaddy, copy Hostinger's MX records into GoDaddy instead.
4. Create the mailboxes (info, support, maintenance, enquiry, owner, tenant) in hPanel > Emails, then put the addresses in the Apps Script **Script properties** (see `apps-script/README.md`). Each form type is routed to one matching inbox.
5. Add the Apps Script `/exec` URL to `assets/js/config.js`, upload again, and run the test list in `apps-script/README.md`.
Do not share passwords in chat or email: create each login yourself or use the hosting provider's invite/transfer feature.

## Brand
Navy `#131E30`, copper `#D29774` (light `#EDB795`), ivory `#F5F0E8`, sand `#EAE2D4`. Headings in Libre Caslon Text, body in Inter.
