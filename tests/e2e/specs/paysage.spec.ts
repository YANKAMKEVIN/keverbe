import { type Page, expect, test } from '@playwright/test';
import { ouvrir, partieLibre, sansDebordement, surveillerErreurs } from './outils';

// Téléphone couché (iPhone 12-14 et petit Android).
for (const [largeur, hauteur] of [[844, 390], [667, 375]] as const) {
  test.describe(`Téléphone couché ${largeur}×${hauteur}`, () => {
    test.use({ viewport: { width: largeur, height: hauteur } });

    /** Vrai si l'élément tient entièrement dans la fenêtre, sans défiler. */
    const dansLaFenetre = (page: Page, selecteur: string) =>
      page.locator(selecteur).first().evaluate((el) => {
        const r = el.getBoundingClientRect();
        return r.top >= -1 && r.left >= -1 && r.bottom <= innerHeight + 1 && r.right <= innerWidth + 1;
      });

    test('titre : tous les boutons sont visibles et touchables sans défiler', async ({ page }) => {
      const erreurs = surveillerErreurs(page);
      await ouvrir(page);
      for (const nom of ['Commencer', 'Défi du jour', 'Partie libre', 'Lexique', 'Réglages']) {
        const b = page.getByRole('button', { name: nom, exact: true });
        expect(await b.evaluate((el) => el.getBoundingClientRect().bottom <= innerHeight + 1), nom).toBe(true);
      }
      // Madame Virgule (décor) ne vole plus le toucher destiné à « Commencer ».
      await page.getByRole('button', { name: 'Commencer', exact: true }).tap({ timeout: 5000 });
      await expect(page.locator('.ecran.carte')).toBeVisible();
      expect(erreurs).toEqual([]);
    });

    test('partie : le plateau entier, les bonus et la pause tiennent à l’écran', async ({ page }) => {
      await ouvrir(page);
      await partieLibre(page);
      await sansDebordement(page);
      expect(await dansLaFenetre(page, 'svg.plateau')).toBe(true);
      expect(await dansLaFenetre(page, '.barre-bonus')).toBe(true);
      expect(await dansLaFenetre(page, '.jeu-entete')).toBe(true);
      expect(await page.evaluate(() => document.scrollingElement!.scrollHeight <= innerHeight + 1)).toBe(true);
      await page.getByRole('button', { name: 'Pause', exact: true }).tap();
      expect(await dansLaFenetre(page, '.voile .modale')).toBe(true);
    });
  });
}
