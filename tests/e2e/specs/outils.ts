import { type Page, expect } from '@playwright/test';

/** Erreurs JavaScript de la page (hors polices distantes, absentes hors ligne). */
export function surveillerErreurs(page: Page): string[] {
  const erreurs: string[] = [];
  page.on('pageerror', (e) => erreurs.push(String(e)));
  page.on('console', (m) => {
    if (m.type() === 'error' && !m.text().includes('fonts.g')) erreurs.push(m.text());
  });
  return erreurs;
}

/** Ouvre le jeu en mode robot (animations accélérées, crochets de test) et attend le dictionnaire. */
export async function ouvrir(page: Page): Promise<void> {
  await page.goto('/?robot');
  await expect(page.locator('.titre-logo')).toBeVisible();
  await page.waitForFunction(() => (window as any).__app?.app.dicos !== null);
}

/** Lance une partie libre et attend que le plateau soit prêt. */
export async function partieLibre(page: Page): Promise<void> {
  await page.getByRole('button', { name: 'Partie libre', exact: true }).click();
  await expect(page.locator('.ecran.jeu[data-mode="libre"] svg.plateau')).toBeVisible();
  await page.waitForFunction(() => (window as any).__keverbe && !(window as any).__keverbe.occupe());
}

/** Chemin d'un mot jouable suggéré par le robot, et ses lettres. */
export async function motSuggere(page: Page): Promise<{ chemin: number[]; mot: string; points: { x: number; y: number }[] }> {
  return page.evaluate(() => {
    const k = (window as any).__keverbe;
    const chemin: number[] = k.indice();
    const mot = chemin.map((i) => k.partie.plateau.tuiles[i].face).join('');
    return { chemin, mot, points: chemin.map((i) => k.ecran(i)) };
  });
}

export const nombreDeMots = (page: Page): Promise<number> => page.evaluate(() => (window as any).__keverbe.partie.mots.length);

/** Pas de défilement horizontal (mise en page au format téléphone). */
export async function sansDebordement(page: Page): Promise<void> {
  const largeur = await page.evaluate(() => ({ doc: document.documentElement.scrollWidth, vue: window.innerWidth }));
  expect(largeur.doc, 'défilement horizontal').toBeLessThanOrEqual(largeur.vue + 1);
}

/** Fait parler Madame Virgule jusqu'au bout (au doigt). */
export async function passerVirgule(page: Page): Promise<void> {
  await expect(page.locator('.dialogue')).toBeVisible();
  // Toucher envoyé dans la page : un clic « forcé » parti trop tard traverserait la bulle qui s'efface.
  while (await page.evaluate(() => {
    const d = document.querySelector<HTMLElement>('.dialogue:not(.sort)');
    d?.click();
    return d !== null;
  })) await page.waitForTimeout(20);
}

/**
 * Premier lancement : « Commencer » ouvre tout de suite le niveau 1. Pour les parcours qui partent
 * de la carte, on quitte ce niveau ; Madame Virgule accueille alors l'apprenti sur la carte.
 */
export async function versLaCarte(page: Page): Promise<void> {
  await page.getByRole('button', { name: 'Commencer', exact: true }).click();
  await expect(page.locator('.ecran.jeu[data-mode="campagne"] svg.plateau')).toBeVisible();
  await page.getByRole('button', { name: 'Pause', exact: true }).click();
  await page.getByRole('button', { name: 'Retour à la carte', exact: true }).click();
  await expect(page.locator('.ecran.carte')).toBeVisible();
  await passerVirgule(page);
}
