import { type Page, expect, test } from '@playwright/test';
import { ouvrir, partieLibre, passerVirgule, surveillerErreurs } from './outils';

/**
 * Chaque commande visible mesure au moins 44 × 44 px (doigt) et n'est pas recouverte par un autre
 * élément là où on la touche. Les cases à cocher cachées des réglages comptent par leur ligne entière.
 * Joué au format téléphone et au format ordinateur (projets « telephone » et « ordinateur »).
 */
async function cibles(page: Page, ecran: string): Promise<void> {
  const defauts = await page.evaluate(() => {
    const out: string[] = [];
    const racine = document.querySelector('.voile') ?? document;
    for (const el of racine.querySelectorAll<HTMLElement>('button, a[href], [role="button"], input, select')) {
      const s = getComputedStyle(el);
      if (s.visibility === 'hidden' || s.display === 'none' || el.closest('[aria-hidden="true"], [inert]')) continue;
      const cible = el instanceof HTMLInputElement && el.closest('label') ? el.closest('label')! : el;
      const r = cible.getBoundingClientRect();
      if (!r.width || !r.height) continue;
      const nom = (el.getAttribute('aria-label') || cible.textContent || el.tagName).trim().replace(/\s+/g, ' ').slice(0, 30);
      if (r.width < 44 - 0.5 || r.height < 44 - 0.5) out.push(`${nom} : ${Math.round(r.width)}×${Math.round(r.height)} px`);
      if (r.right > innerWidth + 1 || r.left < -1) out.push(`${nom} : sort de l'écran sur le côté`);
      const x = (r.left + r.right) / 2;
      const y = (r.top + r.bottom) / 2;
      if (y < 0 || y > innerHeight) continue; // plus bas dans la page : on y arrive en défilant
      const dessus = document.elementFromPoint(x, y);
      if (dessus && !cible.contains(dessus) && !dessus.contains(cible)) out.push(`${nom} : recouvert par ${dessus.className || dessus.tagName}`);
    }
    return out;
  });
  expect(defauts, `cibles trop petites ou cachées (${ecran})`).toEqual([]);
}

test('toutes les commandes font au moins 44 px et ne sont pas recouvertes, sur chaque écran', async ({ page }) => {
  const erreurs = surveillerErreurs(page);
  await ouvrir(page);
  const titre = page.locator('.ecran.titre');
  await cibles(page, 'accueil');
  const aller = async (nom: string, ecran: string, retour = 'Retour'): Promise<void> => {
    await page.getByRole('button', { name: nom, exact: true }).click();
    await expect(page.locator(`.ecran.${ecran}`)).toBeVisible();
    await page.waitForTimeout(300); // fin du fondu d'entrée
    await cibles(page, ecran);
    await page.getByRole('button', { name: retour, exact: true }).click();
    await expect(titre).toBeVisible();
  };
  // Premier lancement : le niveau 1 d'abord (main fantôme), puis la carte.
  await page.getByRole('button', { name: 'Commencer', exact: true }).click();
  await expect(page.locator('.main-tuto')).toBeVisible();
  await cibles(page, 'premier niveau');
  await page.getByRole('button', { name: 'Pause', exact: true }).click();
  await page.getByRole('button', { name: 'Retour à la carte', exact: true }).click();
  await passerVirgule(page);
  await page.waitForTimeout(300);
  await cibles(page, 'carte');
  await page.getByRole('button', { name: 'Accueil', exact: true }).click();
  await expect(titre).toBeVisible();
  await aller('Défi du jour', 'defi');
  await aller('Lexique', 'lexique');
  await aller('Réglages', 'reglages');

  await page.getByRole('button', { name: 'Réglages', exact: true }).click();
  await page.getByRole('button', { name: 'Tout effacer', exact: true }).click();
  await expect(page.locator('.confirmation')).toBeVisible();
  await page.waitForTimeout(400); // fin de l'animation d'ouverture
  await cibles(page, 'confirmation');
  await page.getByRole('button', { name: 'Annuler', exact: true }).click();
  await page.getByRole('button', { name: 'Retour', exact: true }).click();

  await partieLibre(page);
  await cibles(page, 'partie');
  // Joker : la grille des 26 lettres.
  await page.getByRole('button', { name: 'Joker', exact: true }).click();
  const p = await page.evaluate(() => (window as any).__keverbe.ecran(2));
  await page.mouse.click(p.x, p.y);
  await expect(page.locator('.modale-joker')).toBeVisible();
  await page.waitForTimeout(400);
  await cibles(page, 'joker');
  await page.keyboard.press('Escape');
  await expect(page.locator('.voile')).toHaveCount(0);
  await page.getByRole('button', { name: 'Pause', exact: true }).click();
  await expect(page.locator('.menu-pause')).toBeVisible();
  await page.waitForTimeout(400);
  await cibles(page, 'pause');
  expect(erreurs).toEqual([]);
});
