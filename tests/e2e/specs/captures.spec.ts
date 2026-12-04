import { type Page, expect, test } from '@playwright/test';
import { versLaCarte } from './outils';

/**
 * Captures de référence (non-régression visuelle) : polices embarquées dans le jeu,
 * date et hasard fixés, animations coupées, contours des lettres non ajustés
 * (--font-render-hinting=none dans playwright.config.ts, pour un rendu identique partout).
 * Mettre à jour après un changement voulu :
 *   npx playwright test captures --update-snapshots
 * Les références sont dans tests/e2e/specs/__captures__/. Polices Playfair Display SC et Outfit (OFL),
 * sous-ensemble latin copié de Google Fonts dans src/assets/polices/.
 */

test.use({ timezoneId: 'Europe/Paris' });

async function preparer(page: Page): Promise<void> {
  await page.clock.setFixedTime(new Date('2026-11-28T10:00:00+01:00'));
  // Hasard reproductible (petits décalages d'animation, particules).
  await page.addInitScript(() => {
    let a = 0x9e3779b9;
    Math.random = () => {
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  });
  await page.goto('/?robot');
  await expect(page.locator('.titre-logo')).toBeVisible();
  await page.waitForFunction(() => (window as any).__app?.app.dicos != null);
  await page.evaluate(() => document.fonts.ready);
}

const OPTIONS = { animations: 'disabled', caret: 'hide', fullPage: false, maxDiffPixelRatio: 0.01 } as const;

test.describe('Captures de référence', () => {
  test('accueil', async ({ page }) => {
    await preparer(page);
    await expect(page).toHaveScreenshot('accueil.png', OPTIONS);
  });

  test('carte de la campagne', async ({ page }) => {
    await preparer(page);
    await versLaCarte(page);
    await expect(page.locator('.niveau.courant')).toHaveCount(1);
    await expect(page).toHaveScreenshot('carte.png', OPTIONS);
  });

  test('défi du jour', async ({ page }) => {
    await preparer(page);
    await page.getByRole('button', { name: 'Défi du jour', exact: true }).click();
    await expect(page.locator('.duel-texte strong')).toHaveText(/\d/);
    await expect(page).toHaveScreenshot('defi.png', OPTIONS);
  });

  test('plateau de jeu (niveau 2)', async ({ page }) => {
    await preparer(page);
    await page.evaluate(() => {
      const { app, nav, niveau } = (window as any).__app;
      app.sauvegarde.vus.push('intro-0', 'tuto');
      nav.jeu(niveau(2));
    });
    await expect(page.locator('.ecran.jeu[data-mode="campagne"] svg.plateau')).toBeVisible();
    await page.waitForFunction(() => (window as any).__keverbe && !(window as any).__keverbe.occupe());
    await page.waitForTimeout(300);
    await expect(page).toHaveScreenshot('jeu-niveau-2.png', OPTIONS);
  });
});
