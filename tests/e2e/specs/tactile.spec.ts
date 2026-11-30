import { type Page, expect, test } from '@playwright/test';
import { motSuggere, nombreDeMots, ouvrir, partieLibre } from './outils';

/**
 * Vrai glissé du doigt : évènements tactiles bas niveau (comme sur un téléphone).
 * `sortie` : point final atteint d'un seul mouvement (sans survoler d'autres lettres).
 */
async function glisserAuDoigt(page: Page, points: { x: number; y: number }[], sortie?: { x: number; y: number }): Promise<void> {
  const cdp = await page.context().newCDPSession(page);
  const toucher = (type: 'touchStart' | 'touchMove' | 'touchEnd', p?: { x: number; y: number }) =>
    cdp.send('Input.dispatchTouchEvent', { type, touchPoints: p ? [{ x: p.x, y: p.y, id: 1, radiusX: 6, radiusY: 6, force: 1 }] : [] });
  await toucher('touchStart', points[0]);
  for (let k = 1; k < points.length; k++) {
    const a = points[k - 1]!;
    const b = points[k]!;
    // Plusieurs étapes intermédiaires, comme un doigt réel.
    for (let s = 1; s <= 4; s++) await toucher('touchMove', { x: a.x + ((b.x - a.x) * s) / 4, y: a.y + ((b.y - a.y) * s) / 4 });
  }
  if (sortie) await toucher('touchMove', sortie);
  await toucher('touchEnd');
  await cdp.detach();
}

test.describe('Jouer au doigt', () => {
  test.beforeEach(async ({ page }) => {
    await ouvrir(page);
    await partieLibre(page);
  });

  test('glisser le doigt sur des lettres voisines joue le mot', async ({ page }) => {
    const { mot, points } = await motSuggere(page);
    await glisserAuDoigt(page, points);
    await page.waitForFunction(() => (window as any).__keverbe.partie.mots.length === 1);
    expect(await page.evaluate(() => (window as any).__keverbe.partie.mots[0])).toBe(mot);
    await expect(page.locator('.score-val')).not.toHaveText('0');
  });

  test('un glissé sur un mot inventé est refusé sans rien coûter', async ({ page }) => {
    const { points } = await motSuggere(page);
    // Deux lettres seulement : trop court.
    await glisserAuDoigt(page, points.slice(0, 2));
    await page.waitForTimeout(200);
    expect(await nombreDeMots(page)).toBe(0);
    await expect(page.locator('.tuile.choisie')).toHaveCount(0);
  });

  test('glisser puis relâcher le doigt hors du plateau joue quand même le mot', async ({ page }) => {
    const { mot, points } = await motSuggere(page);
    // Bord gauche, tout en bas de l'écran : loin de toute lettre.
    await glisserAuDoigt(page, points, { x: 3, y: 840 });
    await page.waitForFunction(() => (window as any).__keverbe.partie.mots.length === 1);
    expect(await page.evaluate(() => (window as any).__keverbe.partie.mots[0])).toBe(mot);
  });

  test('un deuxième doigt posé pendant le glissé ne perturbe pas le mot', async ({ page }) => {
    const { mot, points } = await motSuggere(page);
    const autres = await page.evaluate((chemin) => {
      const k = (window as any).__keverbe;
      const libre = k.partie.plateau.tuiles.findIndex((t: unknown, i: number) => t && !chemin.includes(i));
      return k.ecran(libre);
    }, (await motSuggere(page)).chemin);
    const cdp = await page.context().newCDPSession(page);
    type P = { x: number; y: number; id: number };
    const envoyer = (type: 'touchStart' | 'touchMove' | 'touchEnd', pts: P[]) =>
      cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts.map((p) => ({ ...p, radiusX: 6, radiusY: 6, force: 1 })) });
    await envoyer('touchStart', [{ ...points[0]!, id: 1 }]);
    await envoyer('touchStart', [{ ...points[0]!, id: 1 }, { ...autres, id: 2 }]);
    for (let k = 1; k < points.length; k++) {
      const a = points[k - 1]!;
      const b = points[k]!;
      for (let s = 1; s <= 4; s++) {
        await envoyer('touchMove', [{ x: a.x + ((b.x - a.x) * s) / 4, y: a.y + ((b.y - a.y) * s) / 4, id: 1 }, { x: autres.x + s, y: autres.y, id: 2 }]);
      }
    }
    await envoyer('touchEnd', [{ ...points.at(-1)!, id: 1 }]);
    await envoyer('touchEnd', []);
    await cdp.detach();
    await page.waitForFunction(() => (window as any).__keverbe.partie.mots.length === 1);
    expect(await page.evaluate(() => (window as any).__keverbe.partie.mots[0])).toBe(mot);
  });

  test('toucher les lettres une à une, puis la dernière pour valider', async ({ page }) => {
    const { mot, points } = await motSuggere(page);
    for (const p of points) await page.touchscreen.tap(p.x, p.y);
    await expect(page.locator('.apercu-mot')).toHaveText(mot);
    await expect(page.locator('.tuile.choisie')).toHaveCount(points.length);
    await page.touchscreen.tap(points.at(-1)!.x, points.at(-1)!.y);
    await page.waitForFunction(() => (window as any).__keverbe.partie.mots.length === 1);
  });

  test('saisie au clavier avec accents : « é » compte comme « E »', async ({ page }) => {
    const { mot } = await motSuggere(page);
    // Touches d'un clavier français : chaque E devient « é » (keydown réel, comme une touche accentuée).
    const touches = [...mot.toLowerCase().replace(/e/g, 'é')];
    await page.evaluate((liste) => {
      for (const key of liste) window.dispatchEvent(new KeyboardEvent('keydown', { key, cancelable: true }));
    }, touches);
    await expect(page.locator('.apercu-mot')).toHaveText(mot);
    await expect(page.locator('.tuile.choisie')).toHaveCount(await page.evaluate(() => (window as any).__keverbe.indice().length));
    await page.keyboard.press('Enter');
    await page.waitForFunction(() => (window as any).__keverbe.partie.mots.length === 1);
  });

  test('joker au doigt : toucher la lettre à changer ouvre le choix, sans choisir à la place du joueur', async ({ page }) => {
    const etat = (i: number) => page.evaluate((k) => ({
      face: (window as any).__keverbe.partie.plateau.tuiles[k]?.face as string,
      jokers: (window as any).__app.app.sauvegarde.boosters.joker as number,
    }), i);
    const n = await page.evaluate(() => (window as any).__keverbe.partie.plateau.tuiles.length as number);
    // Le relâcher du doigt tombait sur la grille des lettres ouverte dessous : une lettre au hasard
    // remplaçait celle désignée et le joker était dépensé (3 cases sur 10 avant la correction).
    for (let i = 1; i < n; i += 4) {
      const avant = await etat(i);
      if (!avant.face) continue;
      await page.getByRole('button', { name: 'Joker', exact: true }).tap();
      const p = await page.evaluate((k) => (window as any).__keverbe.ecran(k), i);
      await page.touchscreen.tap(p.x, p.y);
      await expect(page.locator('.modale-joker')).toBeVisible();
      await page.waitForTimeout(150);
      expect(await etat(i), `case ${i}`).toEqual(avant);
      await expect(page.locator('.modale-joker')).toBeVisible();
      await page.keyboard.press('Escape');
      await expect(page.locator('.voile')).toHaveCount(0);
    }
    // Un vrai toucher dans la grille choisit bien la lettre.
    const avant = await etat(2);
    await page.getByRole('button', { name: 'Joker', exact: true }).tap();
    const p = await page.evaluate(() => (window as any).__keverbe.ecran(2));
    await page.touchscreen.tap(p.x, p.y);
    const nouvelle = avant.face === 'Z' ? 'W' : 'Z';
    await page.locator(`.choix-lettre[data-face="${nouvelle}"]`).tap();
    await expect(page.locator('.voile')).toHaveCount(0);
    expect(await etat(2)).toEqual({ face: nouvelle, jokers: avant.jokers - 1 });
  });
});
