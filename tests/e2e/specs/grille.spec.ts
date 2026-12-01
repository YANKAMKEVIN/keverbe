import { type Page, expect, test } from '@playwright/test';
import { TITRES_VICTOIRE } from '../../../src/core/eloges';
import { surveillerErreurs } from './outils';

/**
 * Grille « top 10 mobile » : ce que les jeux les plus téléchargés font tous, vérifié à chaque
 * changement. Premier geste en moins de 10 s et 2 écrans au plus, bouton principal à portée de
 * pouce, main fantôme sur un plateau assombri, bilan en file avec la prochaine récompense en
 * dernier, défaite qui dit ce qui manquait, textes lisibles (contraste d'au moins 4,5:1).
 */
test.skip(({ isMobile }) => !isMobile, 'grille mesurée au format téléphone');

const lum = (c: number[]): number => {
  const f = (v: number): number => (v / 255 <= 0.03928 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4);
  return 0.2126 * f(c[0]!) + 0.7152 * f(c[1]!) + 0.0722 * f(c[2]!);
};
const contraste = (a: number[], b: number[]): number => {
  const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p) as [number, number];
  return (x + 0.05) / (y + 0.05);
};
const rvb = (css: string): number[] => (css.match(/[\d.]+/g) ?? []).slice(0, 3).map(Number);
/** Fond le plus clair de la fenêtre de bilan (haut du dégradé) : le pire cas pour un texte clair. */
const FOND_MODALE = [0x1d, 0x2a, 0x4d];

async function jouerUnMot(page: Page): Promise<void> {
  await page.waitForFunction(() => !(window as any).__keverbe.occupe());
  const mot = await page.evaluate(() => {
    const k = (window as any).__keverbe;
    return (k.indice() as number[]).map((i) => k.partie.plateau.tuiles[i].face).join('');
  });
  await page.keyboard.type(mot.toLowerCase());
  await page.keyboard.press('Enter');
}

async function contrastes(page: Page, selecteurs: readonly string[]): Promise<void> {
  for (const sel of selecteurs) {
    const couleur = await page.locator(sel).first().evaluate((el) => getComputedStyle(el).color);
    expect(contraste(rvb(couleur), FOND_MODALE), `contraste de ${sel} (${couleur})`).toBeGreaterThanOrEqual(4.5);
  }
}

test('premier lancement : un seul écran avant de jouer, premier geste en moins de 10 s, main fantôme sur plateau assombri', async ({ page }) => {
  const erreurs = surveillerErreurs(page);
  const t0 = Date.now();
  await page.goto('/?robot');
  const commencer = page.getByRole('button', { name: 'Commencer', exact: true });
  await expect(commencer).toBeVisible();
  // Bouton principal : large, haut, et dans la zone du pouce (72 à 79 % de la hauteur).
  const b = (await commencer.boundingBox())!;
  const h = page.viewportSize()!.height;
  expect(b.width).toBeGreaterThanOrEqual(240);
  expect(b.height).toBeGreaterThanOrEqual(52);
  expect((b.y + b.height / 2) / h).toBeGreaterThanOrEqual(0.72);
  expect((b.y + b.height / 2) / h).toBeLessThanOrEqual(0.79);
  await page.waitForFunction(() => (window as any).__app?.app.dicos !== null);
  await commencer.click();
  // Écran 2 : le niveau 1, sans carte ni discours.
  await expect(page.locator('.ecran.jeu[data-mode="campagne"] svg.plateau')).toBeVisible();
  await expect(page.locator('.main-tuto')).toBeVisible();
  await expect(page.locator('.dialogue')).toHaveCount(0);
  await expect(page.locator('.jeu.tuto')).toHaveCount(1);
  const opacites = await page.evaluate(() => {
    const o = (sel: string): number[] => [...document.querySelectorAll(sel)].map((el) => Number(getComputedStyle(el).opacity));
    return { cible: o('.tuile.indice'), reste: o('.tuile:not(.indice)') };
  });
  expect(opacites.cible.length).toBeGreaterThanOrEqual(2);
  expect(Math.min(...opacites.cible)).toBe(1);
  await expect.poll(() => page.evaluate(() => Math.max(...[...document.querySelectorAll('.tuile:not(.indice)')].map((el) => Number(getComputedStyle(el).opacity))))).toBeLessThan(0.5);
  expect(Date.now() - t0, 'temps jusqu’au premier geste possible').toBeLessThan(10_000);
  expect(erreurs).toEqual([]);
});

test('victoire : titre varié, exploit nommé, bilan en file et prochaine récompense en dernier', async ({ page }) => {
  const erreurs = surveillerErreurs(page);
  await page.goto('/?robot');
  await page.waitForFunction(() => (window as any).__app?.app.dicos !== null);
  await page.getByRole('button', { name: 'Commencer', exact: true }).click();
  await expect(page.locator('.ecran.jeu[data-mode="campagne"] svg.plateau')).toBeVisible();
  for (let k = 0; k < 40 && !(await page.evaluate(() => (window as any).__keverbe.fini())); k++) await jouerUnMot(page);
  const bilan = page.locator('.modale-resultat');
  await expect(bilan).toBeVisible({ timeout: 15_000 });
  expect(await page.evaluate(() => (window as any).__keverbe.partie.etat)).toBe('gagnee');
  const titre = (await bilan.locator('.titre-modale').textContent()) ?? '';
  expect(Object.values(TITRES_VICTOIRE).flat()).toContain(titre);
  await expect(bilan.locator('.res-exploit')).not.toBeEmpty();
  await expect(bilan.locator('.res-suite')).toContainText('Niveau 2 ouvert');
  // Ordre d'arrivée : chaque ligne 300 ms après la précédente, la récompense à venir en dernier.
  const delais = await bilan.locator('.resultat.file > :not(.actions):not(.note)').evaluateAll((els) => els.map((el) => ({ cls: el.className, d: parseFloat(getComputedStyle(el).animationDelay) })));
  expect(delais.at(-1)!.cls).toContain('res-suite');
  for (let k = 1; k < delais.length; k++) expect(delais[k]!.d - delais[k - 1]!.d).toBeCloseTo(0.3, 5);
  // « Suivant » est le bouton principal et se touche sans attendre la fin de la file.
  const suivant = page.getByRole('button', { name: 'Suivant', exact: true });
  await expect(suivant).toHaveClass(/primaire/);
  await contrastes(page, ['.modale-resultat .titre-modale', '.res-exploit', '.res-suite', '.res-score small', '.res-details .gain']);
  await suivant.click();
  await expect(page.locator('.jeu-titre')).toContainText('Niveau 2');
  expect(erreurs).toEqual([]);
});

test('défaite : courte, elle dit ce qui manquait et se relance en un toucher', async ({ page }) => {
  const erreurs = surveillerErreurs(page);
  await page.goto('/?robot');
  await page.waitForFunction(() => (window as any).__app?.app.dicos !== null);
  await page.getByRole('button', { name: 'Commencer', exact: true }).click();
  await expect(page.locator('.ecran.jeu[data-mode="campagne"] svg.plateau')).toBeVisible();
  await page.evaluate(() => {
    const p = (window as any).__keverbe.partie;
    p.coupsAjoutes = p.coupsJoues + 1 - p.def.coups;
  });
  await jouerUnMot(page);
  const bilan = page.locator('.modale-resultat');
  await expect(bilan).toBeVisible();
  await expect(bilan.locator('.res-raison')).toContainText(/il te manquait [\d\s ]+ \S+/);
  await contrastes(page, ['.modale-resultat .titre-modale', '.res-raison', '.objectifs-liste p']);
  await page.getByRole('button', { name: 'Réessayer', exact: true }).click();
  await expect(bilan).toHaveCount(0);
  expect(await page.evaluate(() => (window as any).__keverbe.partie.mots.length)).toBe(0);
  expect(erreurs).toEqual([]);
});
