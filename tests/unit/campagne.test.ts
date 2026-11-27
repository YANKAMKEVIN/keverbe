import { describe, expect, it } from 'vitest';
import calibrage from '../../src/data/calibrage.json';
import { NOMBRE_NIVEAUX, niveau, niveauBrut } from '../../src/core/campagne';
import { CHAPITRES } from '../../src/core/chapitres';

describe('Campagne', () => {
  it('compte 8 ateliers de 15 niveaux', () => {
    expect(CHAPITRES).toHaveLength(8);
    expect(NOMBRE_NIVEAUX).toBe(120);
  });

  it('chaque niveau est calibré et cohérent', () => {
    const ids = new Set<string>();
    for (let n = 1; n <= NOMBRE_NIVEAUX; n++) {
      const d = niveau(n);
      ids.add(d.id);
      expect((calibrage as Record<string, unknown>)[d.id], d.id).toBeDefined();
      expect(d.coups).toBeGreaterThanOrEqual(4);
      expect(d.coups).toBeLessThanOrEqual(45);
      expect(d.objectifs.length).toBeGreaterThan(0);
      for (const o of d.objectifs) expect(o.cible).toBeGreaterThan(0);
      expect(d.etoiles[1]).toBeGreaterThan(d.etoiles[0]);
      const couches = (d.plateau.encre ?? []).reduce((s, [, k]) => s + k, 0);
      const enc = d.objectifs.find((o) => o.type === 'encre');
      if (enc) expect(enc.cible).toBeLessThanOrEqual(couches);
      const cire = d.objectifs.find((o) => o.type === 'cire');
      if (cire) expect(cire.cible).toBeLessThanOrEqual((d.plateau.cire ?? []).length);
    }
    expect(ids.size).toBe(NOMBRE_NIVEAUX);
  });

  it('la génération est stable (le calibrage reste valable)', () => {
    expect(JSON.stringify(niveauBrut(57))).toBe(JSON.stringify(niveauBrut(57)));
  });

  it('les ateliers introduisent leur mécanique', () => {
    const types = (n: number) => niveau(n).objectifs.map((o) => o.type);
    expect(types(16)).toContain('or');
    expect(types(31)).toContain('plomb');
    expect(types(46)).toContain('encre');
    expect(types(61)).toContain('cire');
    expect(types(76)).toContain('rime');
  });

  it('demande de plus en plus d\'étoiles pour ouvrir les ateliers', () => {
    for (let c = 1; c < CHAPITRES.length; c++) {
      expect(CHAPITRES[c]!.etoilesRequises).toBeGreaterThan(CHAPITRES[c - 1]!.etoilesRequises);
    }
  });
});
