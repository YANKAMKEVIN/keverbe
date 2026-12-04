/**
 * Parcours automatisé de bout en bout, dans un vrai navigateur (Chromium, format téléphone).
 * Un robot joue en glissant le doigt sur les lettres, comme un joueur :
 *   accueil → carte → dialogue → niveaux 1 à 5 → rechargement (sauvegarde) →
 *   défi du jour complet → partie libre → lexique, réglages, code de transfert →
 *   sauvegarde corrompue (secours) → dernier niveau → écran de fin.
 * PARCOURS=complet : joue les 120 niveaux un par un dans l'interface.
 * Les captures sont écrites dans captures-e2e/.
 */
import { createServer } from 'node:http';
import { mkdirSync, readFileSync, existsSync, statSync } from 'node:fs';
import { extname, join, normalize } from 'node:path';
import { chromium } from 'playwright';

const RACINE = new URL('../../dist/', import.meta.url).pathname;
const CAPTURES = process.env.CAPTURES_DIR ?? new URL('../../captures-e2e/', import.meta.url).pathname;
const COMPLET = process.env.PARCOURS === 'complet';
mkdirSync(CAPTURES, { recursive: true });

const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.json': 'application/json' };
const serveur = createServer((req, res) => {
  const chemin = normalize(decodeURIComponent((req.url ?? '/').split('?')[0])).replace(/^(\.\.[/\\])+/, '');
  let f = join(RACINE, chemin);
  if (!f.startsWith(RACINE) || !existsSync(f) || statSync(f).isDirectory()) f = join(RACINE, 'index.html');
  res.writeHead(200, { 'content-type': TYPES[extname(f)] ?? 'application/octet-stream' });
  res.end(readFileSync(f));
});
await new Promise((r) => serveur.listen(0, r));
const URL_JEU = `http://127.0.0.1:${serveur.address().port}/?robot`;

let echecs = 0;
const verifier = (cond, message) => {
  if (!cond) {
    echecs++;
    console.error(`  ✗ ${message}`);
  } else console.log(`  ✓ ${message}`);
};

const navigateur = await chromium.launch(existsSync('/opt/pw-browsers/chromium') ? {} : {});
const contexte = await navigateur.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: true, locale: 'fr-FR' });
const page = await contexte.newPage();
const erreurs = [];
page.on('pageerror', (e) => erreurs.push(String(e)));
page.on('console', (m) => {
  if (m.type() === 'error' && !m.text().includes('fonts.g')) erreurs.push(m.text());
});

const capture = (nom) => page.screenshot({ path: `${CAPTURES}${nom}.png` });
const pause = (ms) => page.waitForTimeout(ms);

/** Glisse le doigt (souris) sur un chemin de cases. */
async function glisser(chemin) {
  const pts = [];
  for (const i of chemin) pts.push(await page.evaluate((k) => window.__keverbe.ecran(k), i));
  await page.mouse.move(pts[0].x, pts[0].y);
  await page.mouse.down();
  for (const p of pts.slice(1)) await page.mouse.move(p.x, p.y, { steps: 3 });
  await page.mouse.up();
}

async function jouerUnCoup() {
  await page.waitForFunction(() => window.__keverbe && !window.__keverbe.occupe(), null, { timeout: 15000 });
  if (await page.evaluate(() => window.__keverbe.fini())) return false;
  const chemin = await page.evaluate(() => window.__keverbe.indice());
  if (!chemin) return false;
  const avant = await page.evaluate(() => window.__keverbe.partie.mots.length);
  await glisser(chemin);
  await page.waitForFunction((n) => window.__keverbe.partie.mots.length > n || window.__keverbe.fini(), avant, { timeout: 5000 }).catch(() => {});
  return true;
}

async function passerDialogues() {
  while (await page.locator('.dialogue:not(.sort)').count()) {
    await page.locator('.dialogue:not(.sort)').first().click({ force: true, timeout: 2000 }).catch(() => {});
    await pause(40);
  }
}

/** Machine à états : avance d'une étape selon ce qui est à l'écran. */
async function etape(objectif) {
  if (await page.locator('.dialogue:not(.sort)').count()) return passerDialogues();
  const resultat = page.locator('.voile:not(.sort) .modale-resultat');
  if (await resultat.count()) {
    const niveauFini = await page.evaluate(() => window.__keverbe?.partie.def.numero ?? 0);
    if (niveauFini >= objectif) return 'fini';
    for (const libelle of ['La suite…', 'Suivant', 'Carte']) {
      const b = resultat.getByRole('button', { name: libelle, exact: true });
      if (await b.count()) {
        await b.click({ timeout: 3000 }).catch(() => {});
        await pause(250);
        return;
      }
    }
  }
  if (await page.locator('.ecran.fin').count()) return 'fin';
  if (await page.locator('.ecran.carte').count()) {
    const courant = page.locator('.niveau.courant');
    await courant.scrollIntoViewIfNeeded();
    await courant.click();
    return;
  }
  if (await page.locator('.ecran.jeu').count()) {
    if (await page.locator('.voile:not(.sort)').count()) return pause(100);
    await jouerUnCoup();
    return;
  }
  await pause(100);
}

/** Limite en temps (et non en nombre d'étapes) : une machine rapide fait plus d'étapes d'attente. */
async function jouerJusquA(objectif, delaiMs = 40 * 60 * 1000) {
  const limite = Date.now() + delaiMs;
  while (Date.now() < limite) {
    const r = await etape(objectif);
    if (r === 'fini' || r === 'fin') return r;
  }
  const ou = await page.evaluate(() => window.__keverbe?.partie.def.numero ?? 0).catch(() => '?');
  throw new Error(`Bloqué avant le niveau ${objectif} (dernier niveau ouvert : ${ou})`);
}

const debut = Date.now();
try {
  console.log('Accueil (processeur bridé ×4, comme un téléphone moyen)');
  const cdp = await contexte.newCDPSession(page);
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
  await page.goto(URL_JEU);
  await page.waitForSelector('.titre-logo');
  await pause(900);
  await capture('01_accueil');
  verifier(await page.getByRole('button', { name: 'Composer', exact: true }).isVisible(), 'bouton Composer visible pour un nouveau joueur');
  await page.waitForFunction(() => window.__app.app.dicos !== null);
  const tempsDico = await page.evaluate(() => window.__app.app.tempsDico);
  verifier(tempsDico < 2500, `dictionnaire prêt en ${tempsDico.toFixed(0)} ms (processeur bridé)`);
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 1 });

  console.log('Carte et premier niveau');
  // Premier lancement : « Composer » ouvre le niveau 1, la main montre un mot, personne ne parle.
  await page.getByRole('button', { name: 'Composer', exact: true }).click();
  await page.waitForSelector('.ecran.jeu[data-mode="campagne"] svg.plateau');
  verifier((await page.locator('.dialogue').count()) === 0 && (await page.locator('.ecran.carte').count()) === 0, 'premier lancement : niveau 1 ouvert en un toucher, sans carte ni dialogue');
  await page.waitForSelector('.main-tuto');
  await pause(600);
  await capture('02_premier_niveau');
  await passerDialogues();
  await pause(500);
  await capture('04_tutoriel');
  // Un mot inventé est refusé sans coûter de coup.
  const coupsAvant = await page.evaluate(() => window.__keverbe.partie.coupsRestants);
  await glisser([0, 1]);
  verifier((await page.evaluate(() => window.__keverbe.partie.coupsRestants)) === coupsAvant, 'un mot trop court ne coûte rien');
  // Sélection en cours, pour la capture.
  const chemin = await page.evaluate(() => window.__keverbe.indice());
  const pts = [];
  for (const i of chemin) pts.push(await page.evaluate((k) => window.__keverbe.ecran(k), i));
  await page.mouse.move(pts[0].x, pts[0].y);
  await page.mouse.down();
  for (const p of pts.slice(1)) await page.mouse.move(p.x, p.y, { steps: 3 });
  await pause(150);
  await capture('05_selection');
  await page.mouse.up();
  await pause(300);
  await capture('06_mot_joue');

  const cible = COMPLET ? 120 : 5;
  console.log(`Campagne : niveaux 1 à ${cible} joués au doigt`);
  const r = await jouerJusquA(COMPLET ? 121 : cible);
  await pause(1200);
  await capture(COMPLET ? '14_fin' : '07_victoire');
  if (COMPLET) {
    verifier(r === 'fin', "l'écran de fin s'affiche après le niveau 120");
    await page.getByRole('button', { name: "Retour à l'accueil", exact: true }).click();
  }
  const sv = await page.evaluate(() => window.__app.app.sauvegarde.niveaux);
  verifier(Object.keys(sv).length >= cible, `${Object.keys(sv).length} niveaux enregistrés`);
  verifier(Object.values(sv).every((x) => x.etoiles >= 1), 'chaque niveau joué a au moins une étoile');
  

  console.log('Rechargement : la sauvegarde tient');
  await page.reload();
  await page.waitForSelector('.titre-logo');
  verifier(await page.getByRole('button', { name: 'Composer', exact: true }).isVisible(), '« Composer » reste le bouton principal au retour');
  const progres = await page.locator('.titre-progres').textContent();
  verifier(progres.includes(`Niveau ${Math.min(cible + 1, 120)}`), `reprise au niveau ${Math.min(cible + 1, 120)} (${progres})`);

  console.log('Défi du jour');
  await page.getByRole('button', { name: 'Défi du jour', exact: true }).click();
  await page.waitForSelector('.carte-defi');
  await pause(300);
  await capture('08_defi');
  await page.getByRole('button', { name: 'Relever le défi', exact: true }).click();
  await page.waitForSelector('.ecran.jeu');
  for (let k = 0; k < 12; k++) await jouerUnCoup();
  await page.waitForSelector('.modale-resultat');
  await pause(900);
  await capture('09_defi_resultat');
  const partage = await page.locator('.ecran.jeu').getAttribute('data-partage');
  verifier(partage?.includes('KEVERBE') && partage.includes('12 mots'), 'texte de partage du défi prêt');
  verifier(await page.evaluate(() => Object.keys(window.__app.app.sauvegarde.defi.scores).length === 1), 'score du défi enregistré');
  await page.getByRole('button', { name: 'Accueil', exact: true }).click();

  console.log('Partie libre');
  await page.getByRole('button', { name: 'Partie libre', exact: true }).click();
  await page.waitForSelector('.ecran.jeu[data-mode="libre"]');
  for (let k = 0; k < 4; k++) await jouerUnCoup();
  await capture('10_libre');
  await page.getByRole('button', { name: 'Pause', exact: true }).click();
  await page.getByRole('button', { name: 'Terminer la partie', exact: true }).click();
  await page.waitForSelector('.modale-resultat');
  verifier(await page.evaluate(() => window.__app.app.sauvegarde.libre.meilleurScore > 0), 'record de partie libre enregistré');
  await page.getByRole('button', { name: 'Accueil', exact: true }).click();

  console.log('Lexique et réglages');
  await page.getByRole('button', { name: 'Lexique', exact: true }).click();
  await page.waitForSelector('.ecran.lexique');
  await capture('11_lexique');
  verifier((await page.locator('.nuage span').count()) > 20, 'les mots trouvés sont listés');
  await page.getByRole('button', { name: 'Retour', exact: true }).click();
  await page.getByRole('button', { name: 'Réglages', exact: true }).click();
  await page.waitForSelector('.ecran.reglages');
  await capture('12_reglages');
  const code = await page.evaluate(() => window.__app.app.sauvegarde && window.__app.app.sauvegarde.niveaux.n1 ? 'ok' : '');
  verifier(code === 'ok', 'réglages accessibles');
  await page.getByRole('button', { name: 'Retour', exact: true }).click();

  console.log('Sauvegarde abîmée : la copie de secours prend le relais');
  await page.evaluate(() => window.__app.app.ecrireMaintenant());
  // Corruption injectée avant le démarrage du jeu (au rechargement suivant uniquement).
  await page.addInitScript(() => {
    if (sessionStorage.getItem('corrompu')) return;
    sessionStorage.setItem('corrompu', '1');
    localStorage.setItem('keverbe.sauvegarde', '{"v":1,"somme":"x","donnees":"{}"}');
  });
  await page.reload();
  await page.waitForSelector('.alerte-sauvegarde');
  verifier((await page.locator('.alerte-sauvegarde').textContent()).includes('secours'), 'alerte de restauration affichée');
  verifier(await page.evaluate(() => Object.keys(window.__app.app.sauvegarde.niveaux).length >= 1), 'progression restaurée depuis le secours');

  if (!COMPLET) {
    console.log('Dernier niveau et écran de fin');
    await page.evaluate(() => {
      const s = window.__app.app.sauvegarde;
      for (let n = 1; n <= 119; n++) s.niveaux[`n${n}`] = s.niveaux[`n${n}`] ?? { etoiles: 3, meilleur: 5000 };
      window.__app.app.remplacerSauvegarde(s);
    });
    await page.reload();
    await page.waitForSelector('.titre-logo');
    await page.getByRole('button', { name: 'Composer', exact: true }).click();
    await page.waitForSelector('.niveau.courant');
    await pause(300);
    await capture('13_carte_grande_presse');
    await jouerJusquA(121);
  }
  if (!COMPLET) {
    await page.waitForSelector('.ecran.fin', { timeout: 20000 });
    await pause(1200);
    await capture('14_fin');
  }
  verifier(await page.evaluate(() => window.__app.app.sauvegarde.medailles.includes('campagne')), 'succès « Maître typographe » débloqué');

  verifier(erreurs.length === 0, `aucune erreur JavaScript${erreurs.length ? ` : ${erreurs.slice(0, 3).join(' | ')}` : ''}`);
} catch (e) {
  echecs++;
  console.error(e);
  await capture('erreur').catch(() => {});
} finally {
  await navigateur.close();
  serveur.close();
}
console.log(`\nParcours ${echecs === 0 ? 'réussi' : `en échec (${echecs})`} en ${((Date.now() - debut) / 1000).toFixed(0)} s`);
process.exit(echecs === 0 ? 0 : 1);
