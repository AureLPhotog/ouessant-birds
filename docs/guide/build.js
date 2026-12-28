/* Guide d'utilisation : docs/guide/guide.html → docs/Guide_utilisation.pdf (A4), avec la version de l'appli lue dans js/version.js.
   Lancer depuis la racine du dépôt : node docs/guide/build.js   (Playwright et Chromium nécessaires ; NODE_PATH si Playwright est global)
   Captures d'écran à refaire avant, si l'appli a changé d'aspect : node docs/guide/captures.js */
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '../..');
const version = (fs.readFileSync(path.join(ROOT, 'js/version.js'), 'utf8').match(/OUESSANT_APP_VERSION\s*=\s*'([^']+)'/) || [])[1];
if (!version) { console.error('Version introuvable dans js/version.js'); process.exit(1); }

(async () => {
  const b = await chromium.launch(process.env.CHROMIUM ? { executablePath: process.env.CHROMIUM } : {});
  const p = await b.newPage();
  await p.goto('file://' + path.join(__dirname, 'guide.html'));
  await p.evaluate(v => { document.body.innerHTML = document.body.innerHTML.split('{{VERSION}}').join(v); }, version);
  await p.evaluate(() => Promise.all([document.fonts.ready, ...[...document.images].map(i => i.complete ? 0 : new Promise(r => { i.onload = i.onerror = r; }))]));
  const out = path.join(ROOT, 'docs/Guide_utilisation.pdf');
  await p.pdf({ path: out, format: 'A4', printBackground: true, preferCSSPageSize: true });
  await b.close();
  console.log(`docs/Guide_utilisation.pdf : version ${version}`);
})().catch(e => { console.error(e); process.exit(1); });
