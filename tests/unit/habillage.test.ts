import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { VERBE } from '../../src/ui/atelier';

/**
 * Habillage « atelier d'imprimerie » : palette, lettrage, verbe, et les règles que la matière
 * doit tenir (contrastes AA, animations peu coûteuses, aucun composant du vieux moule).
 */
const src = fileURLToPath(new URL('../../src/', import.meta.url));
const lire = (f: string): string => readFileSync(src + f, 'utf8');
const feuilles = readdirSync(src + 'styles').filter((f) => f.endsWith('.css'));
const css = feuilles.map((f) => lire(`styles/${f}`)).join('\n');
const base = lire('styles/base.css');

const jeton = (nom: string): string => {
  const m = new RegExp(`--${nom}:\\s*(#[0-9a-f]{6})`).exec(base);
  if (!m) throw new Error(`jeton --${nom} introuvable`);
  return m[1]!;
};
const lum = (hex: string): number => {
  const f = (v: number): number => (v / 255 <= 0.03928 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4);
  const n = parseInt(hex.slice(1), 16);
  return 0.2126 * f(n >> 16) + 0.7152 * f((n >> 8) & 255) + 0.0722 * f(n & 255);
};
const contraste = (a: string, b: string): number => {
  const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p) as [number, number];
  return (x + 0.05) / (y + 0.05);
};

describe("Habillage : atelier d'imprimerie", () => {
  it('le verbe du jeu est « Composer », jamais « Jouer »', () => {
    expect(VERBE).toBe('Composer');
    const titre = lire('ui/ecrans/titre.ts');
    expect(titre).toContain('boutonCompose(VERBE');
    expect(titre).not.toMatch(/'(Jouer|Commencer|Continuer)'/);
  });

  it('la palette de la planche est celle des jetons : #1A1A1A, #EFE8D8, #C62828, #5B5B5B', () => {
    expect(jeton('fond')).toBe('#1a1a1a');
    expect(jeton('papier')).toBe('#efe8d8');
    expect(jeton('rouge')).toBe('#c62828');
    expect(jeton('plomb')).toBe('#5b5b5b');
    // Les teintes du moule précédent (nuit bleue, feuille d'or) ont quitté les feuilles de style.
    expect(css).not.toMatch(/#101a33|#14203d|#e8b44c|#ffe39a/i);
  });

  it('chaque couple texte / matière tient le contraste AA (4,5:1)', () => {
    const couples: [string, string, string][] = [
      ['encre sur papier', jeton('encre'), jeton('papier')],
      ['encre sur étiquette', jeton('encre'), jeton('papier-2')],
      ['plomb sur papier (texte secondaire)', jeton('plomb'), jeton('papier')],
      ['rouge du tampon sur papier', jeton('rouge'), jeton('papier')],
      ['papier sur plomb encré de rouge (bouton principal)', jeton('papier'), jeton('rouge')],
      ['papier sur marbre', jeton('texte'), jeton('fond')],
      ['texte doux sur marbre', jeton('texte-doux'), jeton('marbre')],
      ['rouge clair sur marbre', jeton('rouge-clair'), jeton('marbre')],
      ['vert (mot valide) sur marbre', jeton('vert'), jeton('fond')],
      ['encre sur plomb poli', jeton('encre'), jeton('plomb-clair')],
    ];
    for (const [nom, a, b] of couples) expect(contraste(a, b), nom).toBeGreaterThanOrEqual(4.5);
  });

  it('lettrage : Playfair Display SC embarquée avec sa licence, aucune police distante', () => {
    const polices = lire('styles/polices.css');
    const fichiers = [...polices.matchAll(/url\('\.\.\/(assets\/polices\/[^']+)'\)/g)].map((m) => m[1]!);
    expect(fichiers.filter((f) => f.includes('playfair-display-sc')).length).toBeGreaterThanOrEqual(3);
    for (const f of fichiers) expect(existsSync(src + f), f).toBe(true);
    expect(polices).not.toMatch(/https?:/);
    expect(lire('assets/polices/OFL-PlayfairDisplaySC.txt')).toContain('SIL Open Font License');
    expect(lire('assets/polices/OFL-Outfit.txt')).toContain('SIL Open Font License');
    expect(base).toMatch(/--titre:\s*'Playfair Display SC'/);
    expect(css + lire('ui/art.ts')).not.toContain('Fraunces');
  });

  it("les animations ne touchent qu'à transform et opacity", () => {
    const blocs = [...css.matchAll(/@keyframes\s+([\w-]+)\s*\{((?:[^{}]*\{[^{}]*\})*)\s*\}/g)];
    expect(blocs.length).toBeGreaterThan(15);
    for (const [, nom, corps] of blocs) {
      const proprietes = [...corps!.matchAll(/([a-z-]+)\s*:/g)].map((m) => m[1]!);
      expect(proprietes.filter((p) => p !== 'transform' && p !== 'opacity'), `@keyframes ${nom}`).toEqual([]);
    }
    expect(css).not.toContain('backdrop-filter');
  });

  it('aucun composant du moule commun : lettres flottantes, halo, bulle arrondie, bouton doré', () => {
    expect(css).not.toMatch(/\.flotteur|\.btn\.brille|radial-gradient\(closest-side/);
    expect(/\.btn\.primaire[^{]*\{[^}]*\}/.exec(css)![0]).toContain('var(--rouge)');
    expect(/\n\.bulle \{[^}]*\}/.exec(css)![0]).not.toContain('border-radius');
    // Mouvement respecté : le mouvement signature et les décors s'arrêtent si l'appareil le demande.
    expect(css).toMatch(/prefers-reduced-motion: reduce\) \{\s*\.logo-bloc/);
  });
});
