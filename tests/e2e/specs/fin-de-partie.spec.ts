import { type Page, expect, test } from '@playwright/test';
import { ouvrir, surveillerErreurs } from './outils';

/** Joue le mot suggéré au clavier, après avoir réduit la partie à un seul mot restant. */
async function jouerLeDernierMot(page: Page): Promise<void> {
  await page.waitForFunction(() => !document.querySelector('.dialogue, .voile') && !(window as any).__keverbe.occupe());
  await page.evaluate(() => {
    const p = (window as any).__keverbe.partie;
    p.coupsAjoutes = p.coupsJoues + 1 - p.def.coups;
  });
  const mot = await page.evaluate(() => {
    const k = (window as any).__keverbe;
    return (k.indice() as number[]).map((i) => k.partie.plateau.tuiles[i].face).join('');
  });
  await page.keyboard.type(mot.toLowerCase());
  await expect(page.locator('.apercu-mot')).toContainText(mot);
  await page.keyboard.press('Enter');
  await expect(page.locator('.modale-resultat')).toBeVisible();
}

const sauvegarde = (page: Page) => page.evaluate(() => JSON.parse(JSON.stringify((window as any).__app.app.sauvegarde)));

test.describe('Fin de partie', () => {
  test.use({ timezoneId: 'Europe/Paris' });

  test('défi commencé avant minuit et fini après : le score va au défi joué, pas au lendemain', async ({ page }) => {
    const erreurs = surveillerErreurs(page);
    await page.clock.install({ time: new Date('2026-11-29T23:58:00+01:00') });
    await ouvrir(page);
    await page.getByRole('button', { name: 'Défi du jour', exact: true }).click();
    await page.getByRole('button', { name: 'Relever le défi', exact: true }).click();
    await expect(page.locator('.ecran.jeu[data-mode="quotidien"] svg.plateau')).toBeVisible();
    await page.clock.setSystemTime(new Date('2026-11-30T00:03:00+01:00'));
    await jouerLeDernierMot(page);
    const s = await sauvegarde(page);
    expect(Object.keys(s.defi.scores)).toEqual(['2026-11-29']);
    expect(s.defi.dernierJoue).toBe('2026-11-29');
    // Le texte partagé porte la date du plateau joué.
    await expect(page.locator('.ecran.jeu')).toHaveAttribute('data-partage', /Défi du 29\/11\/2026/);
    // Le défi du 30 reste à relever.
    await page.getByRole('button', { name: 'Accueil', exact: true }).click();
    await page.getByRole('button', { name: 'Défi du jour', exact: true }).click();
    await expect(page.getByRole('button', { name: 'Relever le défi', exact: true })).toBeVisible();
    expect(erreurs).toEqual([]);
  });

  test('« +5 mots » après une défaite : les mots joués avant ne comptent pas deux fois au lexique', async ({ page }) => {
    const erreurs = surveillerErreurs(page);
    await ouvrir(page);
    await page.evaluate(() => { (window as any).__app.app.sauvegarde.plumes = 100; });
    await page.getByRole('button', { name: 'Commencer', exact: true }).click();
    await page.locator('.niveau.courant').click();
    await expect(page.locator('.dialogue')).toBeVisible();
    for (let n = 0; n < 30 && (await page.locator('.dialogue:not(.sort)').count()); n++) await page.keyboard.press('Enter');
    await jouerLeDernierMot(page);
    await expect(page.locator('.modale-resultat')).toContainText('Presque');
    expect((await sauvegarde(page)).lexique.motsJoues).toBe(1);
    await page.getByRole('button', { name: /\+5 mots/ }).click();
    await expect(page.locator('.modale-resultat')).toHaveCount(0);
    await jouerLeDernierMot(page);
    const s = await sauvegarde(page);
    expect(s.lexique.motsJoues).toBe(2);
    expect(s.plumes).toBe(60);
    expect(erreurs).toEqual([]);
  });

  test('atelier fini sans assez d’étoiles : Madame Virgule parle avant le bilan, qui garde ensuite le focus clavier', async ({ page }) => {
    const erreurs = surveillerErreurs(page);
    await ouvrir(page);
    await page.evaluate(() => {
      const s = (window as any).__app.app.sauvegarde;
      for (let n = 1; n <= 14; n++) s.niveaux[`n${n}`] = { etoiles: 1, meilleur: 100 };
    });
    await page.getByRole('button', { name: 'Commencer', exact: true }).click();
    await page.locator('.niveau.courant').click();
    await expect(page.locator('.jeu-titre')).toContainText('Niveau 15');
    await page.waitForFunction(() => !document.querySelector('.dialogue') && !(window as any).__keverbe.occupe());
    // Objectifs presque atteints : le prochain mot gagne le niveau (14 + 3 étoiles < 20 pour l'atelier 2).
    await page.evaluate(() => {
      const p = (window as any).__keverbe.partie;
      for (const [k, o] of p.def.objectifs.entries()) {
        if (o.type === 'score') p.score = o.cible;
        else if (o.type === 'long') p.compteurs.long.set(o.longueur, o.cible);
        else p.compteurs[o.type] = o.cible;
        p.progres[k] = o.cible;
      }
    });
    const mot = await page.evaluate(() => {
      const k = (window as any).__keverbe;
      return (k.indice() as number[]).map((i) => k.partie.plateau.tuiles[i].face).join('');
    });
    await page.keyboard.type(mot.toLowerCase());
    await page.keyboard.press('Enter');
    // Madame Virgule d'abord, seule à l'écran (avant : derrière la fenêtre du bilan, avec le focus).
    await expect(page.locator('.dialogue')).toBeVisible();
    await expect(page.locator('.modale-resultat')).toHaveCount(0);
    for (let n = 0; n < 10 && (await page.locator('.dialogue:not(.sort)').count()); n++) await page.keyboard.press('Enter');
    await expect(page.locator('.modale-resultat')).toBeVisible();
    await expect(page.locator('.modale-resultat')).toContainText('20 étoiles');
    await expect(page.locator('.dialogue')).toHaveCount(0);
    // Au clavier, Tab atteint les boutons du bilan et Entrée les active.
    await page.keyboard.press('Tab');
    await expect.poll(() => page.evaluate(() => document.activeElement?.closest('.modale-resultat') !== null)).toBe(true);
    await page.getByRole('button', { name: 'Carte', exact: true }).focus();
    await page.keyboard.press('Enter');
    await expect(page.locator('.ecran.carte')).toBeVisible();
    expect(erreurs).toEqual([]);
  });
});
