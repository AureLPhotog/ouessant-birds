/* Guide d'utilisation — captures d'écran de l'appli et de l'éditeur (docs/guide/img/*.png), prises sur une copie locale du site.
   Lancer depuis la racine du dépôt : node docs/guide/captures.js   (Playwright et Chromium nécessaires ; NODE_PATH si Playwright est global)
   Météo, iNaturalist et GPS sont simulés : rien n'est envoyé, les captures sont les mêmes à chaque fois. */
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '../..'), OUT = path.join(__dirname, 'img'), PORT = 8191;
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.webp': 'image/webp', '.woff2': 'font/woff2', '.pdf': 'application/pdf' };
const server = http.createServer((q, r) => {
  const f = path.join(ROOT, decodeURIComponent(q.url.split('?')[0]).replace(/\/$/, '/index.html'));
  if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()){ r.writeHead(404); r.end(); return; }
  r.writeHead(200, { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r);
});
const WX = { current: { temperature_2m: 12, weather_code: 2, wind_speed_10m: 24, wind_direction_10m: 290, wind_gusts_10m: 41 },
  daily: { time: ['2026-10-14', '2026-10-15', '2026-10-16'], weather_code: [2, 61, 3], wind_speed_10m_max: [28, 37, 20], wind_gusts_10m_max: [45, 60, 33], wind_direction_10m_dominant: [290, 250, 330], temperature_2m_max: [14, 13, 15] } };
const URL0 = `http://localhost:${PORT}/`;

(async () => {
  await new Promise(ok => server.listen(PORT, ok));
  fs.mkdirSync(OUT, { recursive: true });
  const b = await chromium.launch(process.env.CHROMIUM ? { executablePath: process.env.CHROMIUM } : {});
  const ctx = await b.newContext({ locale: 'fr-FR', viewport: { width: 390, height: 760 }, deviceScaleFactor: 2, colorScheme: 'light', serviceWorkers: 'block',
    permissions: ['geolocation', 'clipboard-read', 'clipboard-write'], geolocation: { latitude: 48.4502, longitude: -5.139, accuracy: 8 } });
  await ctx.route('https://api.open-meteo.com/**', r => r.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify(WX) }));
  await ctx.route('https://api.inaturalist.org/**', r => r.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: '{"results":[]}' }));
  await ctx.route(/aurelphotog\.github\.io/, r => r.abort());
  // réglages habituels (pas ceux du moment) : sur une espèce déjà dans la liste, un visiteur ne propose que le canal
  await ctx.route('**/reglages.json*', r => r.fulfill({ status: 200, contentType: 'application/json', body: '{"verrou":true,"champs":"canal"}' }));   // l'éditeur ouvert en local n'a pas besoin du site en ligne
  await ctx.addInitScript(() => { try { localStorage.setItem('ouessant-astuce-phare', '1'); localStorage.setItem('ouessant-birds-lang', 'fr'); } catch (_) {} });
  const p = await ctx.newPage(); p.on('dialog', d => d.accept());   // changer de liste dans l'éditeur demande confirmation
  const shot = async (name, el) => { await p.waitForTimeout(400); await (el ? p.locator(el).screenshot({ path: path.join(OUT, name) }) : p.screenshot({ path: path.join(OUT, name) })); console.log('  ' + name); };

  // 1. Oiseaux : une espèce cherchée
  await p.goto(URL0 + 'index.html'); await p.waitForTimeout(1500);
  await p.fill('#q', 'Aigle des steppes'); await shot('app_oiseaux.png');
  // 2. le message d'alerte
  await p.locator('.row').first().locator('.canal-btn').click(); await p.waitForTimeout(2500);
  await p.locator('.row').first().scrollIntoViewIfNeeded(); await p.evaluate(() => scrollBy(0, -90)); await shot('app_alerte.png');
  // 3. Où suis-je ?
  await p.goto(URL0 + 'index.html#ou-suis-je'); await p.waitForTimeout(1200); await p.click('#locate'); await p.waitForTimeout(3000); await p.evaluate(() => scrollTo(0, 0)); await shot('app_ousuisje.png');
  // 4. Lieux : un lieu-dit et son aperçu de carte
  await p.goto(URL0 + 'index.html#lieux'); await p.waitForTimeout(1200);
  const pq = await p.$('#pq, input[type="search"]:visible'); if (pq) await pq.fill('Pointe de Pern'); await p.waitForTimeout(500);
  await p.locator('.place').first().locator('.ptitle').click(); await p.waitForTimeout(1200);
  await p.locator('.place').first().scrollIntoViewIfNeeded(); await p.evaluate(() => scrollBy(0, -20)); await shot('app_lieux.png');
  // 5. Éditeur : une espèce ouverte (proposer un autre canal)
  await p.goto(URL0 + 'editeur.html?fichier=oiseaux&cherche=' + encodeURIComponent('Aquila nipalensis')); await p.waitForTimeout(3000);
  if (!(await p.locator('tr.editor').count())) { await p.locator('tr.item').first().click(); await p.waitForTimeout(600); }
  await p.evaluate(() => { const r = document.querySelector('tr.item.is-open').getBoundingClientRect(); scrollBy(0, r.top - 120); }); await shot('ed_oiseau.png');
  // 6. Envoyer sa proposition : canal changé, enregistré, bouton jaune
  const sel = p.locator('select').filter({ has: p.locator('option[value="Whatsapp"]') }).last();
  if (await sel.count()) await sel.selectOption('Whatsapp');
  await p.click('[data-act="save"]'); await p.waitForTimeout(800); await p.evaluate(() => scrollTo(0, 0)); await shot('ed_envoyer.png');
  // 7. Éditeur : un lieu-dit et sa carte
  await p.goto(URL0 + 'editeur.html?fichier=lieux&cherche=' + encodeURIComponent('Pointe de Pern')); await p.waitForTimeout(3000);
  if (!(await p.locator('tr.editor').count())) { await p.locator('tr.item').first().click(); await p.waitForTimeout(800); }
  await p.waitForTimeout(1200);
  await p.evaluate(() => { const m = document.querySelector('tr.editor [data-gps]') || document.querySelector('tr.editor'); scrollBy(0, m.getBoundingClientRect().top - 60); }); await shot('ed_lieu.png');
  await b.close(); server.close();
})().catch(e => { console.error(e); process.exit(1); });
