import { type Page, expect, test } from '@playwright/test';
import { partieLibre, surveillerErreurs } from './outils';

const MOTS = ['MAISON', 'COEUR', 'ARBRE', 'ZYTHUMS', 'ECOLE', 'KEVERBE', 'XQWZ', 'ABC', 'ENCRE', 'PLUME', 'VIRGULE', 'OISEAUX', 'AAAA', 'IMPRIMERIE'];

async function ouvrirAvec(page: Page, suffixe = ''): Promise<void> {
  await page.goto(`/?robot${suffixe}`);
  await expect(page.locator('.titre-logo')).toBeVisible();
  await page.waitForFunction(() => (window as any).__app?.app.dicos != null);
}

/** Réponses du dictionnaire : requête au service (worker ou secours) et lecture directe sur la page. */
async function reponses(page: Page) {
  return page.evaluate(async (mots) => {
    const { app, niveau } = (window as any).__app;
    return {
      worker: app.dicoDansWorker as boolean,
      taille: app.dicos.mots.taille as number,
      service: (await app.verifierMots(mots)) as boolean[],
      serviceCourants: (await app.verifierMots(mots, true)) as boolean[],
      page: mots.map((m: string) => app.dicos.mots.contient(m)) as boolean[],
      virgule: [(await app.scoreVirgule(niveau(1))) as number, (await app.scoreVirgule(niveau(64))) as number, (await app.scoreVirgule(niveau(120))) as number],
    };
  }, MOTS);
}

test.describe('Dictionnaire dans un Web Worker', () => {
  test('mêmes réponses avec le worker et avec le repli sur le fil principal', async ({ page, browser }) => {
    const erreurs = surveillerErreurs(page);
    await ouvrirAvec(page);
    const avec = await reponses(page);
    expect(avec.worker).toBe(true);
    expect(avec.service).toEqual(avec.page);

    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, locale: 'fr-FR' });
    const autre = await ctx.newPage();
    await ouvrirAvec(autre, '&sansworker');
    const sans = await reponses(autre);
    await ctx.close();
    expect(sans.worker).toBe(false);
    expect({ ...sans, worker: true }).toEqual(avec);
    expect(avec.service.slice(0, 3)).toEqual([true, true, true]);
    expect(avec.service[6]).toBe(false);
    expect(avec.virgule.every((s) => s > 0)).toBe(true);
    expect(erreurs).toEqual([]);
  });

  test('le défi du jour affiche le même score de Madame Virgule, avec ou sans worker', async ({ page, browser }) => {
    const lire = async (p: Page): Promise<string> => {
      await p.getByRole('button', { name: 'Défi du jour', exact: true }).click();
      const score = p.locator('.duel-texte strong');
      await expect(score).toHaveText(/\d/);
      await expect(score).not.toHaveAttribute('aria-busy');
      return (await score.textContent()) ?? '';
    };
    await ouvrirAvec(page);
    const avec = await lire(page);
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, locale: 'fr-FR' });
    const autre = await ctx.newPage();
    await ouvrirAvec(autre, '&sansworker');
    const sans = await lire(autre);
    await ctx.close();
    expect(avec).toBe(sans);
  });

  test('navigateur sans Worker : le jeu se prépare quand même et se joue', async ({ page }) => {
    const erreurs = surveillerErreurs(page);
    await page.addInitScript(() => {
      Object.defineProperty(window, 'Worker', { configurable: true, value: undefined });
    });
    await ouvrirAvec(page);
    expect(await page.evaluate(() => (window as any).__app.app.dicoDansWorker)).toBe(false);
    await partieLibre(page);
    expect(await page.evaluate(() => (window as any).__keverbe.indice()?.length ?? 0)).toBeGreaterThanOrEqual(3);
    expect(erreurs).toEqual([]);
  });

  test('script du worker introuvable (réseau, cache) : repli sans erreur visible', async ({ page }) => {
    await page.route(/dico\.worker/, (r) => r.fulfill({ status: 404, body: '' }));
    await ouvrirAvec(page);
    const r = await reponses(page);
    expect(r.worker).toBe(false);
    expect(r.service).toEqual(r.page);
    await partieLibre(page);
  });

  test('dictionnaire indisponible : une issue claire et un rechargement sans perte', async ({ page }) => {
    let indisponible = true;
    const erreurs: string[] = [];
    page.on('pageerror', (e) => erreurs.push(e.message));
    await page.route(/\/assets\/(mots|courants)-.*\.js$/, (r) => indisponible
      ? r.fulfill({ status: 503, body: '' }) : r.continue());
    await page.goto('/?robot&sansworker');
    await expect(page.getByRole('button', { name: 'Composer', exact: true })).toBeVisible();
    await page.evaluate(() => {
      const { app } = (window as any).__app;
      app.sauvegarde.plumes = 37;
      app.ecrireMaintenant();
    });
    await page.getByRole('button', { name: 'Composer', exact: true }).click();
    await expect(page.getByRole('alert')).toContainText('Les lettres n’ont pas pu être chargées');
    await expect(page.getByRole('button', { name: 'Revenir à l’accueil', exact: true })).toBeVisible();
    indisponible = false;
    await page.getByRole('button', { name: 'Recharger les lettres', exact: true }).click();
    await page.waitForFunction(() => (window as any).__app?.app.dicos != null);
    expect(await page.evaluate(() => (window as any).__app.app.sauvegarde.plumes)).toBe(37);
    await page.getByRole('button', { name: 'Composer', exact: true }).click();
    await expect(page.locator('.ecran.jeu svg.plateau')).toBeVisible();
    expect(erreurs).toEqual([]);
  });

  test('chargement lent annulé : reste à l’accueil quand les lettres arrivent', async ({ page }) => {
    let liberer!: () => void;
    const attente = new Promise<void>((res) => { liberer = res; });
    await page.route(/\/assets\/(mots|courants)-.*\.js$/, async (r) => {
      await attente;
      await r.continue();
    });
    await page.goto('/?robot&sansworker');
    await page.getByRole('button', { name: 'Composer', exact: true }).click();
    await expect(page.getByRole('dialog', { name: 'Préparation des lettres' })).toBeVisible();
    await page.getByRole('button', { name: 'Revenir à l’accueil', exact: true }).click();
    liberer();
    await page.waitForFunction(() => (window as any).__app?.app.dicos != null);
    await expect(page.locator('.chargement')).toHaveCount(0);
    await expect(page.locator('.ecran.jeu')).toHaveCount(0);
    await page.getByRole('button', { name: 'Composer', exact: true }).click();
    await expect(page.locator('.ecran.jeu svg.plateau')).toBeVisible();
  });
});
