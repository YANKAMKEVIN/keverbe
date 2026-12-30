import { expect, test } from '@playwright/test';
import { ouvrirNiveauCourant } from '../carte.mjs';

test('un dialogue tardif rend la main au parcours sans cliquer sous la bulle', async ({ page }) => {
  await page.setContent('<button class="niveau courant" style="animation:entree .2s" onclick="this.textContent=\'Ouvert\'">16</button><style>@keyframes entree {from {transform:translateY(10px)}to {transform:translateY(0)}}</style>');
  await page.evaluate(() => {
    setTimeout(() => {
      const dialogue = document.createElement('div');
      dialogue.className = 'dialogue';
      dialogue.style.cssText = 'position:fixed;inset:0;background:white;z-index:10';
      dialogue.textContent = 'Toucher pour continuer';
      dialogue.onclick = () => dialogue.remove();
      document.body.append(dialogue);
    }, 20);
  });
  expect(await ouvrirNiveauCourant(page)).toBe(false);
  await expect(page.locator('.niveau')).toHaveText('16');
  await page.locator('.dialogue').click();
  expect(await ouvrirNiveauCourant(page)).toBe(true);
  await expect(page.locator('.niveau')).toHaveText('Ouvert');
});

test('un autre obstacle reste un échec au lieu d’être masqué', async ({ page }) => {
  await page.setContent('<button class="niveau courant">16</button><div style="position:fixed;inset:0;background:white"></div>');
  await expect(ouvrirNiveauCourant(page)).rejects.toThrow();
});
