import { expect, test } from '@playwright/test';
import { ouvrir, sansDebordement, surveillerErreurs } from './outils';

test.describe('Fumée', () => {
  test('la page d\'accueil se charge sans erreur, au format téléphone', async ({ page }) => {
    const erreurs = surveillerErreurs(page);
    await ouvrir(page);
    await expect(page).toHaveTitle(/KEVERBE/i);
    await expect(page.getByRole('button', { name: 'Commencer', exact: true })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Défi du jour', exact: true })).toBeVisible();
    await expect(page.locator('link[rel="manifest"]')).toHaveCount(1);
    await sansDebordement(page);
    expect(erreurs).toEqual([]);
  });

  test('le dictionnaire se prépare vite et reconnaît les mots courants', async ({ page }) => {
    await ouvrir(page);
    const r = await page.evaluate(() => {
      const app = (window as any).__app.app;
      return { worker: app.dicoDansWorker, temps: app.tempsDico, taille: app.dicos.mots.taille, maison: app.dicos.mots.contient('MAISON'), coeur: app.dicos.mots.contient('COEUR') };
    });
    expect(r.worker, 'dictionnaire préparé dans le Web Worker').toBe(true);
    expect(r.temps).toBeLessThan(1500);
    expect(r.taille).toBeGreaterThan(150_000);
    expect(r.maison && r.coeur).toBe(true);
  });

  test('le canvas d\'effets plafonne la densité de pixels à 2', async ({ browser }) => {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true });
    const page = await ctx.newPage();
    await ouvrir(page);
    const largeur = await page.evaluate(() => (document.getElementById('fx') as HTMLCanvasElement).width);
    expect(largeur).toBe(390 * 2);
    await ctx.close();
  });

  test('onglet caché : sauvegarde écrite tout de suite, musique en veille, reprise au retour', async ({ page }) => {
    await ouvrir(page);
    // Un geste débloque l'audio (politique d'autoplay), puis on force la musique (coupée en mode robot).
    await page.locator('.titre-logo').click();
    const cache = async (oui: boolean) => page.evaluate((o) => {
      Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => (o ? 'hidden' : 'visible') });
      document.dispatchEvent(new Event('visibilitychange'));
    }, oui);
    await page.evaluate(() => {
      const app = (window as any).__app.app;
      app.audio.reglerMusique(true);
      app.sauvegarde.plumes = 4321;
      app.sauver(); // écriture différée de 250 ms
    });
    await cache(true);
    const etat = await page.evaluate(() => ({
      ecrit: localStorage.getItem('keverbe.sauvegarde')?.includes('4321') ?? false,
      musique: (window as any).__app.app.audio.musiqueEnCours,
    }));
    expect(etat.ecrit).toBe(true);
    expect(etat.musique).toBe(false);
    await cache(false);
    expect(await page.evaluate(() => (window as any).__app.app.audio.musiqueEnCours)).toBe(true);
  });

  test('stockage local indisponible : le jeu démarre quand même', async ({ page }) => {
    const erreurs = surveillerErreurs(page);
    await page.addInitScript(() => {
      Object.defineProperty(window, 'localStorage', { configurable: true, get: () => { throw new DOMException('bloqué', 'SecurityError'); } });
    });
    await ouvrir(page);
    await page.getByRole('button', { name: 'Commencer', exact: true }).click();
    await expect(page.locator('.ecran.jeu[data-mode="campagne"]')).toBeVisible();
    expect(erreurs).toEqual([]);
  });
});
