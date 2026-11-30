import { type Page, expect, test } from '@playwright/test';
import { motSuggere, nombreDeMots, ouvrir, partieLibre, sansDebordement, surveillerErreurs } from './outils';

/** Glisse la souris (bouton enfoncé) le long des points donnés. */
async function glisser(page: Page, points: { x: number; y: number }[]): Promise<void> {
  await page.mouse.move(points[0]!.x, points[0]!.y);
  await page.mouse.down();
  for (const p of points.slice(1)) await page.mouse.move(p.x, p.y, { steps: 6 });
  await page.mouse.up();
}

/** Rectangle du plateau à l'écran. */
const plateau = (page: Page) => page.locator('svg.plateau').evaluate((el) => {
  const r = el.getBoundingClientRect();
  return { haut: r.top, bas: r.bottom, largeur: r.width, hauteur: r.height };
});

test.describe('Ordinateur, à la souris', () => {
  test('on joue un mot en glissant la souris, et en cliquant les lettres une à une', async ({ page }) => {
    const erreurs = surveillerErreurs(page);
    await ouvrir(page);
    await partieLibre(page);
    await sansDebordement(page);
    const premier = await motSuggere(page);
    await glisser(page, premier.points);
    await expect.poll(() => nombreDeMots(page)).toBe(1);
    await page.waitForFunction(() => !(window as any).__keverbe.occupe());
    // Clics successifs, puis un second clic sur la dernière lettre pour valider.
    const second = await motSuggere(page);
    for (const p of second.points) await page.mouse.click(p.x, p.y);
    await expect(page.locator('.apercu-mot')).toContainText(second.mot);
    await page.mouse.click(second.points.at(-1)!.x, second.points.at(-1)!.y);
    await expect.poll(() => nombreDeMots(page)).toBe(2);
    expect(erreurs).toEqual([]);
  });

  test('relâcher la souris hors du plateau joue quand même le mot (comme au doigt)', async ({ page }) => {
    await ouvrir(page);
    await partieLibre(page);
    const { mot, points } = await motSuggere(page);
    const r = await plateau(page);
    await glisser(page, [...points, { x: 8, y: r.haut + 20 }]);
    await expect.poll(() => nombreDeMots(page)).toBe(1);
    expect(await page.evaluate(() => (window as any).__keverbe.partie.mots[0])).toBe(mot);
  });

  test('le plateau tient entier à l’écran et n’est pas rapetissé', async ({ page }) => {
    await ouvrir(page);
    await partieLibre(page);
    const r = await plateau(page);
    const vue = page.viewportSize()!;
    expect(r.bas).toBeLessThanOrEqual(vue.height + 1);
    expect(r.haut).toBeGreaterThanOrEqual(-1);
    // Au moins 58 % de la hauteur de la fenêtre (ou 460 px) : le plateau n’est pas réduit à une vignette.
    expect(r.hauteur).toBeGreaterThan(Math.min(vue.height * 0.58, 460));
    for (const nom of ['Pause', 'Mélanger', 'Indice', 'Joker']) {
      const b = await page.getByRole('button', { name: nom, exact: true }).boundingBox();
      expect(b && b.y + b.height <= vue.height + 1, nom).toBe(true);
    }
  });
});

test.describe('Petit écran d’ordinateur 1024×600', () => {
  test.use({ viewport: { width: 1024, height: 600 } });

  test('en partie, le plateau occupe la hauteur de l’écran à côté des commandes', async ({ page }) => {
    const erreurs = surveillerErreurs(page);
    await ouvrir(page);
    await partieLibre(page);
    const r = await plateau(page);
    expect(r.bas).toBeLessThanOrEqual(601);
    expect(r.hauteur).toBeGreaterThan(500); // avant : 300 px (la moitié de l'écran)
    await sansDebordement(page);
    expect(await page.evaluate(() => document.documentElement.scrollHeight)).toBeLessThanOrEqual(601);
    const { points } = await motSuggere(page);
    await glisser(page, points);
    await expect.poll(() => nombreDeMots(page)).toBe(1);
    expect(erreurs).toEqual([]);
  });
});
