import { type Page, expect, test } from '@playwright/test';
import { ouvrir, surveillerErreurs } from './outils';

/** Compte les contextes audio créés et les sons réellement lancés, avant tout script de la page. */
async function espionner(page: Page): Promise<void> {
  await page.addInitScript(() => {
    const w = window as any;
    w.__sons = 0;
    w.__contextes = 0;
    const C = window.AudioContext;
    window.AudioContext = class extends C {
      constructor(o?: AudioContextOptions) {
        super(o);
        w.__contextes++;
      }
    };
    // Les sources de tampon (bruits) ont leur propre start : on espionne les deux.
    for (const proto of [OscillatorNode.prototype, AudioBufferSourceNode.prototype] as { start: (...a: number[]) => void }[]) {
      const start = proto.start;
      proto.start = function (this: unknown, ...a: number[]) {
        w.__sons++;
        return start.apply(this, a);
      };
    }
  });
}

const mesure = (page: Page) =>
  page.evaluate(() => ({ etat: (window as any).__app.app.audio.etat as string, sons: (window as any).__sons as number, contextes: (window as any).__contextes as number }));

test.describe('Son préparé avant le premier appui', () => {
  test('au doigt : contexte prêt pendant le titre, muet, puis le premier appui le fait jouer sans en recréer', async ({ page }) => {
    const erreurs = surveillerErreurs(page);
    await espionner(page);
    await ouvrir(page);
    await page.waitForFunction(() => (window as any).__app.app.audio.etat !== 'absent');
    // Le jeu demande un son avant tout geste : il ne doit pas sortir.
    await page.evaluate(() => (window as any).__app.app.audio.clic());
    const avant = await mesure(page);
    expect(avant.contextes).toBe(1);
    expect(avant.sons).toBe(0);
    await page.getByRole('button', { name: 'Commencer', exact: true }).tap();
    await expect.poll(async () => (await mesure(page)).etat).toBe('running');
    await page.evaluate(() => (window as any).__app.app.audio.clic());
    const apres = await mesure(page);
    expect(apres.contextes).toBe(1);
    expect(apres.sons).toBeGreaterThan(0);
    expect(erreurs).toEqual([]);
  });

  test('au clavier : Entrée sur le premier bouton suffit à déverrouiller le son', async ({ page }) => {
    await espionner(page);
    await ouvrir(page);
    await page.waitForFunction(() => (window as any).__app.app.audio.etat !== 'absent');
    await page.getByRole('button', { name: 'Défi du jour', exact: true }).focus();
    await page.keyboard.press('Enter');
    await expect.poll(async () => (await mesure(page)).etat).toBe('running');
    await page.evaluate(() => (window as any).__app.app.audio.selection(3));
    const r = await mesure(page);
    expect(r.contextes).toBe(1);
    expect(r.sons).toBeGreaterThan(0);
  });

  test('son et musique coupés dans les réglages : aucun contexte audio n’est préparé', async ({ page }) => {
    await espionner(page);
    await ouvrir(page);
    await page.evaluate(() => {
      const app = (window as any).__app.app;
      app.sauvegarde.reglages.son = false;
      app.sauvegarde.reglages.musique = false;
      app.ecrireMaintenant();
    });
    await page.reload();
    await page.waitForFunction(() => (window as any).__app?.app.dicos != null);
    await page.waitForTimeout(2500);
    expect((await mesure(page)).contextes).toBe(0);
  });
});
