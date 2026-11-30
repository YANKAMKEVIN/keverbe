import type { FullConfig } from '@playwright/test';

/**
 * Machine partagée : avant le premier test, vérifie que l'adresse testée sert bien KEVERBE
 * (et pas le jeu d'un autre projet lancé sur le même port).
 */
export default async function verifierServeur(config: FullConfig): Promise<void> {
  const base = config.projects[0]?.use.baseURL;
  if (!base) throw new Error('baseURL manquante dans playwright.config.ts');
  const page = await (await fetch(base)).text();
  if (!page.includes('<title>KEVERBE')) throw new Error(`${base} ne sert pas KEVERBE : vérifier le port (KEVERBE_PORT).`);
}
