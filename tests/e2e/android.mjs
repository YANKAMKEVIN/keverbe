/**
 * Parcours complet de l'appli Android de KEVERBE sur un vrai Android (émulateur de la CI ou
 * téléphone branché en USB) : installation, démarrage, polices embarquées, pont natif, menus au
 * doigt, Madame Virgule, premier niveau joué en glissant le doigt sur les lettres, bouton retour
 * (réglages, lexique, dialogue, carte, pause, accueil), arrière-plan (progression écrite, pause
 * au retour), paysage, cadence d'images, puis sortie de l'appli.
 *
 * Lancer : npm run mobile:test -- [chemin/vers/app.apk]
 * (APK de debug par défaut : il autorise l'inspection de la WebView par adb)
 */
import { spawn } from 'node:child_process';
import { createWriteStream, mkdirSync, readFileSync } from 'node:fs';
import { back, check, diag, finish, homeAndBack, inForeground, launch, measureFps, MIN_FPS, OUT, rotate, screenPoint, sh, shot, sleep, tapOn, until, VERSION } from './android-kit.mjs';

const APK = process.argv[2] || 'android/app/build/outputs/apk/debug/app-debug.apk';
const etat = (page) =>
  page.evaluate(() => {
    const ecran = document.querySelector('#app > .ecran:not(.ecran-sortie)');
    return { ecran: [...(ecran?.classList ?? [])].find((c) => c !== 'ecran' && !c.startsWith('ecran-')) ?? '', fenetre: !!document.querySelector('.voile:not(.sort)'), dialogue: !!document.querySelector('.dialogue:not(.sort)') };
  });
const surEcran = (e) => {
  const el = document.querySelector('#app > .ecran:not(.ecran-sortie)');
  return !!el?.classList.contains(e) && !document.querySelector('.voile:not(.sort), .dialogue:not(.sort)');
};

/** Bouton retour, puis attente de l'état attendu. */
async function retourVers(page, libelle, fn, arg = null) {
  await back();
  if (await until(page, libelle, fn, 8000, arg)) check(true, libelle);
  else await diag(libelle);
}

/** Fait parler Madame Virgule jusqu'au bout, au bouton retour (une page à chaque fois). */
async function passerDialogues(page, ou) {
  let pages = 0;
  for (let k = 0; k < 30 && (await etat(page)).dialogue; k++) {
    await back();
    await sleep(500);
    pages++;
  }
  if (pages) check(!(await etat(page)).dialogue, `${ou} : Madame Virgule parle, le retour fait défiler ses ${pages} pages`);
}

/** Vrai glissement du doigt sur un chemin de lettres (événements tactiles bruts d'Android). */
async function glisser(page, chemin) {
  const pts = [];
  for (const i of chemin) {
    const c = await page.evaluate((k) => window.__keverbe.ecran(k), i);
    pts.push(await screenPoint(page, c.x, c.y));
  }
  await sh(`input motionevent DOWN ${pts[0].x} ${pts[0].y}`);
  for (const p of pts.slice(1)) {
    await sh(`input motionevent MOVE ${p.x} ${p.y}`);
    await sleep(60);
  }
  await sh(`input motionevent UP ${pts[pts.length - 1].x} ${pts[pts.length - 1].y}`);
}

/** Un mot au doigt : attend son tour, demande au solveur un mot jouable, le trace sur la grille. */
async function jouerUnMot(page) {
  if (!(await until(page, 'grille prête', () => !!window.__keverbe && !window.__keverbe.occupe() && !document.querySelector('.voile:not(.sort), .dialogue:not(.sort)'), 20000))) return false;
  const chemin = await page.evaluate(() => window.__keverbe.indice());
  if (!chemin) return false;
  const avant = await page.evaluate(() => window.__keverbe.partie.mots.length);
  await glisser(page, chemin);
  return page.waitForFunction((n) => window.__keverbe.partie.mots.length > n || window.__keverbe.fini(), avant, { timeout: 8000 }).then(() => true, () => false);
}

// Journal d'Android en continu dans un fichier : il reste lisible même si l'émulateur s'arrête net.
mkdirSync(OUT, { recursive: true });
const journal = createWriteStream(`${OUT}/logcat-continu.txt`);
const logcat = spawn('adb', ['logcat', '-v', 'time'], { stdio: ['ignore', 'pipe', 'ignore'] });
logcat.stdout.pipe(journal);
const finJournal = () => {
  logcat.kill();
  const lignes = readFileSync(`${OUT}/logcat-continu.txt`, 'utf8').split('\n');
  const utiles = lignes.filter((l) => /chromium|WebView|renderer|lowmem|lmkd|kill|crash|SIGSEGV|OOM|ActivityManager|Capacitor|AndroidRuntime|DEBUG|libc/i.test(l));
  console.log(`      journal continu (${lignes.length} lignes), dernières lignes utiles :\n${utiles.slice(-60).map((l) => '      | ' + l.trim()).join('\n')}`);
};

let error = null;
try {
  const t0 = Date.now();
  const page = await launch(APK);
  await until(page, 'le jeu démarre', () => !!document.querySelector('#app > .ecran.titre .titre-logo') && !!window.__app?.app, 60000);
  check(true, `appli ouverte et accueil affiché en ${((Date.now() - t0) / 1000).toFixed(1)} s`);
  // Charge les polices depuis les fichiers de l'appli (elles ne sont lues qu'à leur premier usage).
  await page.evaluate(() => Promise.all(['700 20px Fraunces', '500 20px Outfit'].map((f) => document.fonts.load(f))).then(() => document.fonts.ready)).catch(() => {});
  check(
    await page.evaluate(() => ['Fraunces', 'Outfit'].every((n) => [...document.fonts].some((f) => f.family.replace(/"/g, '') === n && f.status === 'loaded'))),
    'polices embarquées chargées (hors ligne)',
  );
  check(await page.evaluate(() => window.Capacitor?.isNativePlatform() && document.documentElement.classList.contains('natif')), 'pont natif Capacitor actif');
  check((await sh('logcat -d -s Capacitor/Console:*')).includes(`KEVERBE natif prêt v${VERSION}`), `plugin App branché (journal : « natif prêt v${VERSION} »)`);
  await sleep(1500);
  check(await page.evaluate(() => !navigator.serviceWorker?.controller), "pas de service worker dans l'appli (fichiers déjà embarqués)");
  check(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), 'portrait : aucun débordement horizontal');
  if (await until(page, 'dictionnaire prêt', () => window.__app.app.dicos !== null, 30000)) check(true, `dictionnaire préparé en ${(await page.evaluate(() => window.__app.app.tempsDico)).toFixed(0)} ms`);
  await shot('1-accueil');

  // Réglages et lexique au doigt ; le bouton retour fait comme leur bouton « Retour ».
  for (const [bouton, e] of [['Réglages', 'reglages'], ['Lexique', 'lexique']]) {
    await tapOn(page, `text=${bouton}`);
    await until(page, `${e} au toucher`, surEcran, 8000, e);
    await retourVers(page, `retour depuis ${e} : accueil`, surEcran, 'titre');
  }

  // Premier lancement : « Commencer » ouvre tout de suite le niveau 1, sans carte ni discours.
  // Une main fantôme montre le premier mot ; on joue en glissant le doigt sur les lettres.
  await tapOn(page, '.ecran.titre .primaire');
  if (!(await until(page, 'premier niveau au toucher', () => !!document.querySelector('#app > .ecran.jeu') && !!window.__keverbe, 20000))) throw new Error("le niveau n'a pas démarré");
  await sleep(1200);
  const accueilNiveau = await page.evaluate(() => ({ main: !!document.querySelector('.main-tuto'), dialogue: !!document.querySelector('.dialogue:not(.sort)') }));
  check(accueilNiveau.main && !accueilNiveau.dialogue, `premier lancement : niveau 1 direct, main fantôme et aucun discours (${JSON.stringify(accueilNiveau)})`);
  await shot('2-premier-niveau');
  let mots = 0;
  for (let k = 0; k < 6 && mots < 2; k++) {
    await passerDialogues(page, 'en partie');
    if ((await etat(page)).fenetre) break; // niveau fini (bilan)
    if (await jouerUnMot(page)) mots++;
  }
  if (!check(mots >= 2, `${mots} mots formés en glissant le doigt sur les lettres`)) await diag('mots au doigt');
  await shot('3-partie');

  const fps = await measureFps(page);
  check(fps >= MIN_FPS, `cadence en partie : ${fps.toFixed(0)} images/s (minimum ${MIN_FPS} sur l'émulateur sans carte graphique)`);

  if ((await etat(page)).fenetre) {
    // Le niveau s'est terminé en deux mots : le bilan ne se ferme pas au retour, on rejoue.
    await retourVers(page, 'retour sur le bilan : il reste affiché (choix à ses boutons)', () => !!document.querySelector('.voile:not(.sort) .modale-resultat'));
    await tapOn(page, 'text=Rejouer');
    await until(page, 'niveau relancé', () => !!document.querySelector('#app > .ecran.jeu') && !document.querySelector('.voile:not(.sort)'), 15000);
    await passerDialogues(page, 'niveau relancé');
  }

  // Bouton retour en partie : pause ; une deuxième fois : la pause se referme.
  await retourVers(page, "retour en partie : pause (l'appli ne se ferme pas)", () => !!document.querySelector('.voile:not(.sort) .menu-pause'));
  await shot('4-pause');
  await retourVers(page, 'retour en pause : la partie reprend', surEcran, 'jeu');

  // Arrière-plan (bouton accueil) : progression écrite, pause au retour.
  await page.evaluate(() => localStorage.removeItem('keverbe.sauvegarde'));
  await homeAndBack();
  await sleep(1500);
  const sauve = await page.evaluate(() => (localStorage.getItem('keverbe.sauvegarde') || '').length > 20);
  const pause = await page.evaluate(() => !!document.querySelector('.voile:not(.sort) .menu-pause'));
  if (!check(sauve && pause, `après un passage en arrière-plan : progression écrite (${sauve}) et pause ouverte (${pause})`)) await diag('après accueil');
  if (!pause) await back();

  // Paysage (téléphone tenu à l'horizontale), en pause : fenêtre entière ou défilable.
  await rotate(page, 1);
  const land = await page.evaluate(() => {
    const m = document.querySelector('.voile:not(.sort) .modale')?.getBoundingClientRect();
    return { w: innerWidth, h: innerHeight, landscape: innerWidth > innerHeight, overflow: document.documentElement.scrollWidth > innerWidth + 1, pause: !!m && m.left >= -1 && m.right <= innerWidth + 1 && m.top >= -1 && m.bottom <= innerHeight + 1 };
  });
  check(land.landscape && !land.overflow && land.pause, `paysage : aucun débordement, fenêtre de pause entière (${JSON.stringify(land)})`);
  await shot('5-paysage');
  await rotate(page, 0);

  // « Retour à la carte » au doigt, puis accueil et sortie au bouton retour.
  await tapOn(page, 'text=Retour à la carte');
  await until(page, 'carte depuis la pause', () => !!document.querySelector('#app > .ecran.carte'), 10000);
  // Madame Virgule accueille l'apprenti à sa première arrivée sur la carte : on la laisse entrer.
  if (!check(await page.waitForFunction(() => !!document.querySelector('.dialogue:not(.sort)'), null, { timeout: 5000 }).then(() => true, () => false), 'première arrivée sur la carte : Madame Virgule accueille l’apprenti')) await diag('accueil sur la carte');
  await passerDialogues(page, 'carte (accueil de Madame Virgule)');
  await retourVers(page, 'retour depuis la carte : accueil', surEcran, 'titre');
  // Le niveau n'est pas fini (« Continuer » n'apparaît qu'après un premier niveau gagné) : on
  // vérifie que la sauvegarde est toujours là et que l'accueil propose de reprendre.
  const accueil = await page.evaluate(() => ({ bouton: document.querySelector('.ecran.titre .primaire')?.textContent?.trim() ?? '', sauve: (localStorage.getItem('keverbe.sauvegarde') || '').length > 20 }));
  check(accueil.sauve && /Commencer|Continuer/.test(accueil.bouton), `sauvegarde gardée et accueil prêt (bouton « ${accueil.bouton} »)`);
  await sleep(800);
  await back();
  await sleep(2500);
  if (!check(!(await inForeground()), "retour depuis l'accueil : l'appli se ferme")) await diag("retour à l'accueil");
  logcat.kill();
} catch (e) {
  error = e;
  finJournal();
}
await finish(error);
