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
});
