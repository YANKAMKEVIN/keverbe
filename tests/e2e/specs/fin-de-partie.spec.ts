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
});
