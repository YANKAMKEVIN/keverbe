import { defineConfig } from '@playwright/test';

// Port choisi au hasard (5200-5999) et transmis aux workers par l'environnement.
process.env.KEVERBE_PORT ??= String(5200 + Math.floor(Math.random() * 800));
const port = Number(process.env.KEVERBE_PORT);

/**
 * Tests navigateur sur le site construit (npm run build) : fumée, traversée des écrans,
 * glisser au doigt (vrais évènements tactiles). Le long parcours robot reste dans
 * tests/e2e/parcours.mjs (npm run e2e).
 */
export default defineConfig({
  testDir: 'tests/e2e/specs',
  // Captures de référence sans suffixe de plateforme : la CI tourne aussi sous Linux.
  snapshotPathTemplate: '{testDir}/__captures__/{arg}{ext}',
  fullyParallel: true,
  workers: 2,
  retries: process.env.CI ? 1 : 0,
  forbidOnly: Boolean(process.env.CI),
  timeout: 60_000,
  reporter: process.env.CI ? [['list'], ['github']] : 'list',
  // Machine partagée : vérifie que le serveur lancé sert bien KEVERBE avant le premier test.
  globalSetup: './tests/e2e/verifier-serveur.ts',
  use: {
    baseURL: `http://127.0.0.1:${port}`,
    trace: 'off',
    locale: 'fr-FR',
    // Même dessin des lettres sur toutes les machines : sans ce réglage, Chromium ajuste les
    // contours des polices (hinting) selon la machine, et les captures de référence prises sur un
    // poste ne correspondent plus à celles de la CI. Sans ajustement, comme sur un téléphone.
    launchOptions: { args: ['--font-render-hinting=none'] },
  },
  projects: [
    {
      name: 'telephone',
      testIgnore: /ordinateur\.spec\.ts/,
      use: { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true },
    },
    {
      // Souris, sans écran tactile : la partie et les commandes au format ordinateur.
      name: 'ordinateur',
      testMatch: /(ordinateur|cibles)\.spec\.ts/,
      use: { viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1, isMobile: false, hasTouch: false },
    },
  ],
  webServer: {
    command: `npx vite preview --host 127.0.0.1 --port ${port} --strictPort`,
    url: `http://127.0.0.1:${port}/`,
    reuseExistingServer: false,
    timeout: 60_000,
  },
});
