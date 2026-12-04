import { type Page, expect, test } from '@playwright/test';
import { ouvrir, sansDebordement, surveillerErreurs } from './outils';

/**
 * Habillage « atelier d'imprimerie », mesuré sur un petit téléphone (360 × 800) : le verbe
 * « Composer » en caractères de plomb, les cibles d'au moins 48 px, aucun texte sous 12 px,
 * rien qui déborde, la police de titre servie par le jeu lui-même, le mouvement coupé sur demande.
 */
test.skip(({ isMobile }) => !isMobile, 'habillage mesuré au format téléphone');
test.use({ viewport: { width: 360, height: 800 } });

/** Commandes visibles de moins de 48 px, et textes affichés sous 12 px (plateau SVG compris). */
async function defauts(page: Page): Promise<string[]> {
  return page.evaluate(() => {
    const out: string[] = [];
    const racine = document.querySelector('.voile:not(.sort)') ?? document.querySelector('#app')!;
    const visible = (el: Element): boolean => {
      const s = getComputedStyle(el);
      const r = el.getBoundingClientRect();
      return s.visibility !== 'hidden' && s.display !== 'none' && r.width > 0 && r.height > 0;
    };
    for (const el of racine.querySelectorAll<HTMLElement>('button, a[href], label.reglage')) {
      if (!visible(el)) continue;
      const r = el.getBoundingClientRect();
      const nom = (el.getAttribute('aria-label') || el.textContent || el.tagName).trim().slice(0, 24);
      if (r.width < 47.5 || r.height < 47.5) out.push(`cible « ${nom} » : ${Math.round(r.width)}×${Math.round(r.height)} px`);
      if (r.left < -1 || r.right > innerWidth + 1) out.push(`« ${nom} » sort de l'écran`);
    }
    const marche = document.createTreeWalker(racine, NodeFilter.SHOW_TEXT);
    for (let n = marche.nextNode(); n; n = marche.nextNode()) {
      const el = n.parentElement;
      if (!el || !n.textContent?.trim() || !visible(el) || el.closest('[aria-hidden="true"]:not(.car):not(.tampon)')) continue;
      let taille = parseFloat(getComputedStyle(el).fontSize);
      if (el instanceof SVGGraphicsElement) taille *= el.getScreenCTM()?.a ?? 1;
      if (taille < 11.95) out.push(`texte « ${n.textContent.trim().slice(0, 20)} » : ${taille.toFixed(1)} px`);
    }
    return [...new Set(out)];
  });
}

test('accueil : « Composer » en caractères de plomb, police du jeu, rien sous 48 px ni sous 12 px', async ({ page }) => {
  const erreurs = surveillerErreurs(page);
  const dehors: string[] = [];
  page.on('request', (r) => {
    if (!r.url().startsWith('http://127.0.0.1') && !r.url().startsWith('data:') && !r.url().startsWith('blob:')) dehors.push(r.url());
  });
  await ouvrir(page);
  await page.evaluate(() => document.fonts.ready);
  const composer = page.getByRole('button', { name: 'Composer', exact: true });
  await expect(composer).toBeVisible();
  await expect(page.getByRole('button', { name: /^(Jouer|Commencer|Continuer)$/ })).toHaveCount(0);
  // Huit caractères de plomb, un par lettre, lus d'un seul mot par les lecteurs d'écran.
  await expect(composer.locator('.car')).toHaveCount(8);
  expect(await composer.locator('.car').evaluateAll((els) => els.map((e) => e.textContent).join(''))).toBe('Composer');
  const b = (await composer.boundingBox())!;
  expect(b.height).toBeGreaterThanOrEqual(56);
  expect(b.width).toBeGreaterThanOrEqual(240);
  // Lettrage : Playfair Display SC, chargée depuis les fichiers du jeu.
  expect(await page.evaluate(() => document.fonts.check('900 20px "Playfair Display SC"'))).toBe(true);
  for (const sel of ['.logo-bloc', '.titre-sous', '.btn.composteur .car']) {
    expect(await page.locator(sel).first().evaluate((el) => getComputedStyle(el).fontFamily), sel).toContain('Playfair Display SC');
  }
  await expect(page.locator('.logo-bloc')).toHaveCount(7);
  await expect(page.locator('.titre-epreuve .tampon')).toHaveText('À composer');
  expect(await defauts(page)).toEqual([]);
  await sansDebordement(page);
  // L'épreuve et le composteur tiennent dans l'écran, sans se chevaucher.
  const epreuve = (await page.locator('.titre-epreuve').boundingBox())!;
  expect(epreuve.x).toBeGreaterThanOrEqual(0);
  expect(epreuve.x + epreuve.width).toBeLessThanOrEqual(360);
  expect(epreuve.y + epreuve.height).toBeLessThanOrEqual(b.y);
  expect(dehors, 'aucun appel hors du jeu (polices comprises)').toEqual([]);
  expect(erreurs).toEqual([]);
});

test('accueil au clavier : « Composer » prend le focus et lance le niveau à Entrée', async ({ page }) => {
  await ouvrir(page);
  await page.keyboard.press('Tab');
  await expect(page.getByRole('button', { name: 'Composer', exact: true })).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page.locator('.ecran.jeu[data-mode="campagne"] svg.plateau')).toBeVisible();
});

test('en partie, en pause et au bilan : même matière, cibles de 48 px, textes de 12 px au moins', async ({ page }) => {
  const erreurs = surveillerErreurs(page);
  await ouvrir(page);
  await page.evaluate(() => {
    const { app, nav, niveau } = (window as any).__app;
    app.sauvegarde.vus.push('intro-0', 'tuto');
    nav.jeu(niveau(110)); // trois objectifs : le bandeau le plus serré
  });
  await expect(page.locator('.ecran.jeu svg.plateau')).toBeVisible();
  await page.waitForFunction(() => (window as any).__keverbe && !(window as any).__keverbe.occupe());
  await page.evaluate(() => document.querySelector<HTMLElement>('.dialogue')?.click());
  expect(await defauts(page)).toEqual([]);
  await sansDebordement(page);
  // Le bon de commande est en papier, à l'encre ; le plateau est en plomb.
  const papier = 'rgb(239, 232, 216)';
  for (const sel of ['.puce', '.coups', '.bonus']) {
    expect(await page.locator(sel).first().evaluate((el) => getComputedStyle(el).backgroundColor), sel).toBe(papier);
  }
  expect(await page.locator('.tuile .lettre').first().evaluate((el) => getComputedStyle(el).fontFamily)).toContain('Playfair Display SC');
  await page.getByRole('button', { name: 'Pause', exact: true }).click();
  await expect(page.locator('.menu-pause')).toBeVisible();
  await page.waitForTimeout(400);
  expect(await page.locator('.modale').evaluate((el) => getComputedStyle(el).backgroundColor)).toBe(papier);
  expect(await defauts(page)).toEqual([]);
  await page.keyboard.press('Escape');
  await expect(page.locator('.voile')).toHaveCount(0);
  // Défaite provoquée : l'épreuve du bilan porte son coup de tampon.
  await page.evaluate(() => {
    const p = (window as any).__keverbe.partie;
    p.coupsAjoutes = p.coupsJoues + 1 - p.def.coups;
  });
  const mot = await page.evaluate(() => {
    const k = (window as any).__keverbe;
    return (k.indice() as number[]).map((i) => k.partie.plateau.tuiles[i].face).join('');
  });
  await page.keyboard.type(mot.toLowerCase());
  await page.keyboard.press('Enter');
  await expect(page.locator('.modale-resultat .tampon')).toHaveText('À revoir');
  await page.waitForTimeout(500);
  expect(await defauts(page)).toEqual([]);
  expect(erreurs).toEqual([]);
});

test('mouvement réduit : les caractères du titre ne bougent plus', async ({ page }) => {
  await ouvrir(page);
  expect(await page.locator('.logo-bloc').first().evaluate((el) => getComputedStyle(el).animationName)).toBe('leve');
  await page.emulateMedia({ reducedMotion: 'reduce' });
  expect(await page.locator('.logo-bloc').first().evaluate((el) => getComputedStyle(el).animationName)).toBe('none');
});
