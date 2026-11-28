import { expect, test } from '@playwright/test';
import { ouvrir, partieLibre, sansDebordement, surveillerErreurs } from './outils';

test('traversée de tous les écrans, aller et retour', async ({ page }) => {
  const erreurs = surveillerErreurs(page);
  await ouvrir(page);
  const retour = (nom = 'Retour') => page.getByRole('button', { name: nom, exact: true }).click();
  const titre = page.locator('.ecran.titre');

  // Carte de la campagne.
  await page.getByRole('button', { name: 'Commencer', exact: true }).click();
  await expect(page.locator('.ecran.carte')).toBeVisible();
  await expect(page.locator('.niveau.courant')).toHaveCount(1);
  await sansDebordement(page);
  await retour('Accueil');
  await expect(titre).toBeVisible();

  // Défi du jour.
  await page.getByRole('button', { name: 'Défi du jour', exact: true }).click();
  await expect(page.locator('.carte-defi')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Relever le défi', exact: true })).toBeVisible();
  await sansDebordement(page);
  await retour();
  await expect(titre).toBeVisible();

  // Lexique et réglages.
  await page.getByRole('button', { name: 'Lexique', exact: true }).click();
  await expect(page.locator('.ecran.lexique')).toBeVisible();
  await sansDebordement(page);
  await retour();
  await page.getByRole('button', { name: 'Réglages', exact: true }).click();
  await expect(page.locator('.ecran.reglages')).toBeVisible();
  await sansDebordement(page);
  await retour();
  await expect(titre).toBeVisible();

  // Partie libre : pause, reprise, fin.
  await partieLibre(page);
  await sansDebordement(page);
  await page.getByRole('button', { name: 'Pause', exact: true }).click();
  await expect(page.locator('.menu-pause')).toBeVisible();
  await page.getByRole('button', { name: 'Reprendre', exact: true }).click();
  await expect(page.locator('.menu-pause')).toHaveCount(0);
  await page.getByRole('button', { name: 'Pause', exact: true }).click();
  await page.getByRole('button', { name: 'Terminer la partie', exact: true }).click();
  await expect(page.locator('.modale-resultat')).toBeVisible();
  await page.getByRole('button', { name: 'Accueil', exact: true }).click();
  await expect(titre).toBeVisible();

  // Premier niveau : Madame Virgule parle, puis le plateau apparaît.
  await page.getByRole('button', { name: 'Commencer', exact: true }).click();
  await page.locator('.niveau.courant').click();
  await expect(page.locator('.dialogue')).toBeVisible();
  while (await page.locator('.dialogue:not(.sort)').count()) {
    await page.locator('.dialogue:not(.sort)').first().click({ force: true }).catch(() => {});
  }
  await expect(page.locator('.ecran.jeu[data-mode="campagne"] svg.plateau')).toBeVisible();
  await expect(page.locator('.jeu-titre')).toContainText('Niveau 1');
  await page.getByRole('button', { name: 'Pause', exact: true }).click();
  await page.getByRole('button', { name: 'Retour à la carte', exact: true }).click();
  await expect(page.locator('.ecran.carte')).toBeVisible();

  expect(erreurs).toEqual([]);
});
