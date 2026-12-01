import { type Page, expect, test } from '@playwright/test';
import { motSuggere, ouvrir, partieLibre, surveillerErreurs } from './outils';

/** Classe et texte de l'élément qui a le focus. */
const focus = (page: Page) =>
  page.evaluate(() => {
    const a = document.activeElement as HTMLElement | null;
    return { classe: a?.className ?? '', texte: (a?.textContent ?? '').trim(), label: a?.getAttribute('aria-label') ?? '' };
  });

test.describe('Au clavier seulement', () => {
  test('carte après le premier niveau : Madame Virgule garde le focus et se passe à la touche Entrée', async ({ page }) => {
    const erreurs = surveillerErreurs(page);
    await ouvrir(page);
    await page.getByRole('button', { name: 'Commencer', exact: true }).click();
    await page.getByRole('button', { name: 'Pause', exact: true }).click();
    await page.getByRole('button', { name: 'Retour à la carte', exact: true }).click();
    await expect(page.locator('.dialogue')).toBeVisible();
    await expect.poll(async () => (await focus(page)).classe).toContain('bulle-suite');
    // Tab ne s'échappe pas vers la carte cachée derrière Madame Virgule.
    await page.keyboard.press('Tab');
    expect((await focus(page)).classe).toContain('bulle-suite');
    for (let n = 0; n < 30 && (await page.locator('.dialogue:not(.sort)').count()); n++) await page.keyboard.press('Enter');
    await expect(page.locator('.dialogue')).toHaveCount(0);
    // Le focus revient à la carte : Tab mène à ses commandes, pas au vide.
    await page.keyboard.press('Tab');
    expect((await focus(page)).classe).toMatch(/btn|niveau/);
    expect(erreurs).toEqual([]);
  });

  test('premier lancement : « Commencer » à la touche Entrée, puis on joue un mot au clavier', async ({ page }) => {
    const erreurs = surveillerErreurs(page);
    await ouvrir(page);
    await page.getByRole('button', { name: 'Commencer', exact: true }).focus();
    await page.keyboard.press('Enter');
    // Premier lancement : le niveau 1 s'ouvre tout de suite, sans carte ni dialogue.
    await expect(page.locator('.jeu-titre')).toContainText('Niveau 1');
    await expect(page.locator('.dialogue')).toHaveCount(0);
    await page.waitForFunction(() => (window as any).__keverbe && !(window as any).__keverbe.occupe());
    const { mot } = await motSuggere(page);
    await page.keyboard.type(mot.toLowerCase());
    await expect(page.locator('.apercu-mot')).toContainText(mot);
    await page.keyboard.press('Enter');
    await expect.poll(() => page.evaluate(() => (window as any).__keverbe.partie.mots.length)).toBe(1);
    expect(erreurs).toEqual([]);
  });

  test('pause : le focus entre dans la fenêtre, Tab y tourne en boucle, Échap la ferme et rend le focus', async ({ page }) => {
    await ouvrir(page);
    await partieLibre(page);
    const pause = page.getByRole('button', { name: 'Pause', exact: true });
    await pause.focus();
    await page.keyboard.press('Enter');
    await expect(page.locator('.menu-pause')).toBeVisible();
    await expect.poll(async () => (await focus(page)).texte).toBe('Reprendre');
    await expect(page.getByRole('dialog', { name: 'Pause' })).toBeVisible();
    for (let k = 0; k < 15; k++) {
      await page.keyboard.press(k % 4 === 3 ? 'Shift+Tab' : 'Tab');
      expect(await page.evaluate(() => Boolean(document.activeElement?.closest('.voile')))).toBe(true);
    }
    await page.keyboard.press('Escape');
    await expect(page.locator('.voile')).toHaveCount(0);
    expect((await focus(page)).label).toBe('Pause');
    // Échap a fermé la pause sans être pris pour « effacer le mot » : la partie continue.
    await page.keyboard.press('Escape');
    await expect(page.locator('.voile')).toHaveCount(0);
  });

  test('fenêtre de confirmation (effacer la progression) : Échap vaut Annuler', async ({ page }) => {
    await ouvrir(page);
    await page.getByRole('button', { name: 'Réglages', exact: true }).click();
    const effacer = page.getByRole('button', { name: 'Tout effacer', exact: true });
    await effacer.focus();
    await page.keyboard.press('Enter');
    await expect(page.locator('.confirmation')).toBeVisible();
    await expect.poll(async () => (await focus(page)).texte).toBe('Annuler');
    await page.keyboard.press('Escape');
    await expect(page.locator('.confirmation')).toHaveCount(0);
    await expect(page.locator('.ecran.reglages')).toBeVisible();
  });
});

test('joker au clavier : taper la lettre à changer, Entrée, puis taper la nouvelle lettre', async ({ page }) => {
  const erreurs = surveillerErreurs(page);
  await ouvrir(page);
  await partieLibre(page);
  const compte = (lettre: string) =>
    page.evaluate((l) => (window as any).__keverbe.partie.plateau.tuiles.filter((t: any) => t?.type === 'lettre' && t.face === l).length as number, lettre);
  // Une lettre présente sur le plateau, autre que Z, et le nombre de Z avant.
  const cible = await page.evaluate(() => {
    const t = (window as any).__keverbe.partie.plateau.tuiles.find((x: any) => x?.type === 'lettre' && x.cire === 0 && x.face.length === 1 && x.face !== 'Z');
    return t.face as string;
  });
  const zAvant = await compte('Z');
  const cibleAvant = await compte(cible);
  await page.getByRole('button', { name: 'Joker', exact: true }).focus();
  await page.keyboard.press('Enter');
  await expect(page.locator('.ecran.jeu.designation')).toHaveCount(1);
  await page.keyboard.press(cible.toLowerCase());
  await page.keyboard.press('Enter');
  await expect(page.locator('.modale-joker')).toBeVisible();
  await page.keyboard.press('z');
  await expect(page.locator('.modale-joker')).toHaveCount(0);
  expect(await compte('Z')).toBe(zAvant + 1);
  expect(await compte(cible)).toBe(cibleAvant - 1);
  expect(erreurs).toEqual([]);
});

test('joker : Échap annule la désignation sans dépenser le bonus', async ({ page }) => {
  await ouvrir(page);
  await partieLibre(page);
  const jokers = () => page.evaluate(() => (window as any).__app.app.sauvegarde.boosters.joker as number);
  const avant = await jokers();
  await page.getByRole('button', { name: 'Joker', exact: true }).click();
  await expect(page.locator('.ecran.jeu.designation')).toHaveCount(1);
  await page.keyboard.press('Escape');
  await expect(page.locator('.ecran.jeu.designation')).toHaveCount(0);
  expect(await jokers()).toBe(avant);
});
