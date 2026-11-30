/**
 * Mesure du démarrage sur un téléphone émulé (390×844, tactile, processeur ralenti ×4).
 * Sert dist/ (lancer `npm run build` avant), puis pour chaque essai :
 *   - premier affichage (First Contentful Paint),
 *   - dictionnaire prêt (depuis le début de la navigation),
 *   - plus longue tâche bloquante du fil principal pendant le démarrage,
 *   - plus longue tâche bloquante à l'ouverture du défi du jour (score de Madame Virgule),
 *   - premier appui : temps de traitement du tout premier « pointerdown » (le son s'y déverrouille).
 * Affiche la médiane des essais. Usage : npm run perf [-- --essais=7 --ralenti=4 --dist=autre/dist]
 */
import { createServer } from 'node:http';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { extname, join, normalize } from 'node:path';
import { chromium } from 'playwright';

const argDist = process.argv.find((a) => a.startsWith('--dist='))?.split('=')[1];
const RACINE = argDist ? `${argDist.replace(/\/$/, '')}/` : new URL('../dist/', import.meta.url).pathname;
const ESSAIS = Number(process.argv.find((a) => a.startsWith('--essais='))?.split('=')[1] ?? 5);
const RALENTI = Number(process.argv.find((a) => a.startsWith('--ralenti='))?.split('=')[1] ?? 4);
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.json': 'application/json', '.webmanifest': 'application/manifest+json' };

if (!existsSync(join(RACINE, 'index.html'))) {
  console.error('dist/ absent : lancer npm run build');
  process.exit(1);
}
const serveur = createServer((req, res) => {
  const chemin = normalize(decodeURIComponent((req.url ?? '/').split('?')[0])).replace(/^(\.\.[/\\])+/, '');
  let f = join(RACINE, chemin);
  if (!f.startsWith(RACINE) || !existsSync(f) || statSync(f).isDirectory()) f = join(RACINE, 'index.html');
  res.writeHead(200, { 'content-type': TYPES[extname(f)] ?? 'application/octet-stream' });
  res.end(readFileSync(f));
});
const port = 5200 + Math.floor(Math.random() * 800);
await new Promise((r) => serveur.listen(port, '127.0.0.1', r));

/** Installé avant tout script de la page : enregistre les tâches longues (> 50 ms). */
const OBSERVATEUR = () => {
  window.__taches = [];
  new PerformanceObserver((l) => {
    for (const e of l.getEntries()) window.__taches.push({ debut: e.startTime, duree: e.duration });
  }).observe({ type: 'longtask', buffered: true });
  window.__appuis = [];
  new PerformanceObserver((l) => {
    for (const e of l.getEntries()) if (e.name === 'pointerdown') window.__appuis.push(e.processingEnd - e.processingStart);
  }).observe({ type: 'event', durationThreshold: 16, buffered: true });
};

const navigateur = await chromium.launch();
const mediane = (xs) => [...xs].sort((a, b) => a - b)[Math.floor(xs.length / 2)];
const resultats = [];
for (let k = 0; k < ESSAIS; k++) {
  const ctx = await navigateur.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'fr-FR' });
  // Polices distantes coupées : la mesure ne dépend pas du réseau.
  await ctx.route(/fonts\.(googleapis|gstatic)\.com/, (r) => r.abort());
  const page = await ctx.newPage();
  const cdp = await ctx.newCDPSession(page);
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: RALENTI });
  await page.addInitScript(OBSERVATEUR);
  await page.goto(`http://127.0.0.1:${port}/?robot`);
  await page.waitForFunction(() => window.__app?.app.dicos != null, null, { timeout: 60_000 });
  const pret = await page.evaluate(() => performance.now());
  // Le son se prépare quand le titre est au repos : on laisse ce repos arriver, comme un joueur qui lit l'écran.
  await page.waitForTimeout(1500);
  const demarrage = await page.evaluate(() => ({
    fcp: performance.getEntriesByName('first-contentful-paint')[0]?.startTime ?? NaN,
    taches: window.__taches.slice(),
    worker: window.__app.app.dicoDansWorker ?? false,
  }));
  const avantDefi = demarrage.taches.length;
  const t0 = await page.evaluate(() => performance.now());
  await page.getByRole('button', { name: 'Défi du jour', exact: true }).click();
  await page.waitForSelector('.carte-defi');
  // Le score de Madame Virgule s'affiche quand il est calculé.
  await page.waitForFunction(() => /\d/.test(document.querySelector('.duel-texte strong')?.textContent ?? ''), null, { timeout: 60_000 });
  const tDefi = (await page.evaluate(() => performance.now())) - t0;
  await page.waitForTimeout(300);
  const toutes = await page.evaluate(() => window.__taches.slice());
  // Moins de 16 ms : l'évènement n'est pas rapporté, le traitement est compté nul.
  const premierAppui = await page.evaluate(() => window.__appuis[0] ?? 0);
  const max = (l) => l.reduce((m, t) => Math.max(m, t.duree), 0);
  resultats.push({
    fcp: demarrage.fcp,
    pret,
    longueDemarrage: max(demarrage.taches),
    totalBloqueDemarrage: demarrage.taches.reduce((s, t) => s + t.duree, 0),
    longueDefi: max(toutes.slice(avantDefi)),
    totalBloqueDefi: toutes.slice(avantDefi).reduce((s, t) => s + t.duree, 0),
    scoreDefi: tDefi,
    premierAppui,
    worker: demarrage.worker,
  });
  await ctx.close();
}
await navigateur.close();
serveur.close();

const r = (cle) => Math.round(mediane(resultats.map((x) => x[cle])));
console.log(`Téléphone émulé, processeur ralenti ×${RALENTI}, médiane de ${ESSAIS} essais (dictionnaire dans un worker : ${resultats[0].worker ? 'oui' : 'non'})`);
console.log(`  premier affichage (FCP)            : ${r('fcp')} ms`);
console.log(`  dictionnaire prêt                  : ${r('pret')} ms`);
console.log(`  plus longue tâche au démarrage     : ${r('longueDemarrage')} ms`);
console.log(`  temps bloqué au démarrage (total)  : ${r('totalBloqueDemarrage')} ms`);
console.log(`  défi : score de Mme Virgule affiché: ${r('scoreDefi')} ms`);
console.log(`  plus longue tâche à l'ouverture du défi : ${r('longueDefi')} ms`);
console.log(`  temps bloqué à l'ouverture du défi (total) : ${r('totalBloqueDefi')} ms`);
console.log(`  premier appui (son déverrouillé)   : ${r('premierAppui')} ms de traitement`);
console.log(JSON.stringify(resultats));
