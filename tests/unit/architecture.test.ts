import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

const racine = fileURLToPath(new URL('../../src/', import.meta.url));

function fichiers(dossier: string): string[] {
  return readdirSync(dossier).flatMap((nom) => {
    const chemin = join(dossier, nom);
    return statSync(chemin).isDirectory() ? fichiers(chemin) : [chemin];
  });
}

const sources = fichiers(racine).filter((f) => /\.(ts|css)$/.test(f));

describe('Architecture', () => {
  it('aucun fichier source ne dépasse 400 lignes (pas de fichier-dieu)', () => {
    const gros = sources
      .map((f) => ({ f: f.slice(racine.length), n: readFileSync(f, 'utf8').split('\n').length }))
      .filter((x) => x.n > 400);
    expect(gros).toEqual([]);
  });

  it('le moteur (src/core) ne touche jamais au DOM ni au navigateur', () => {
    for (const f of sources.filter((x) => x.includes('/core/'))) {
      const code = readFileSync(f, 'utf8');
      expect(code, f).not.toMatch(/\b(document|window|localStorage|navigator)\./);
      expect(code, f).not.toMatch(/from '\.\.\/ui/);
    }
  });
});
