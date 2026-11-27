import { describe, expect, it } from 'vitest';
import { index } from '../../src/core/hex';
import { type Apparition, appliquerChemin, creerPlateau, melangerLettres, verifierChemin } from '../../src/core/plateau';
import { creerRng } from '../../src/core/rng';

const app = (): Apparition => ({ pOr: 0, plombsATomber: 0, plombsMaxSimultanes: 0 });
const compter = (p: ReturnType<typeof creerPlateau>) => p.tuiles.filter((t) => t !== null).length;

describe('Plateau', () => {
  it('est déterministe pour une même graine', () => {
    const a = creerPlateau({ cols: 7, lignes: 7, pOr: 0.1 }, creerRng(42));
    const b = creerPlateau({ cols: 7, lignes: 7, pOr: 0.1 }, creerRng(42));
    expect(a.tuiles.map((t) => t?.face)).toEqual(b.tuiles.map((t) => t?.face));
  });

  it('garde un équilibre de voyelles', () => {
    let voyelles = 0;
    let total = 0;
    for (let g = 0; g < 30; g++) {
      const p = creerPlateau({ cols: 7, lignes: 7, pOr: 0 }, creerRng(g));
      for (const t of p.tuiles) {
        if (!t) continue;
        total++;
        if ('AEIOUY'.includes(t.face)) voyelles++;
      }
    }
    expect(voyelles / total).toBeGreaterThan(0.36);
    expect(voyelles / total).toBeLessThan(0.48);
  });

  it('respecte les trous', () => {
    const p = creerPlateau({ cols: 5, lignes: 5, trous: [0, 12], pOr: 0 }, creerRng(1));
    expect(p.tuiles[0]).toBeNull();
    expect(p.tuiles[12]).toBeNull();
    expect(compter(p)).toBe(23);
  });

  it('refuse les chemins invalides', () => {
    const p = creerPlateau({ cols: 5, lignes: 5, cire: [[6, 1]], plombs: [7], pOr: 0 }, creerRng(1));
    expect(verifierChemin(p, [])).toBe('vide');
    expect(verifierChemin(p, [0, 1, 0])).toBe('repetition');
    expect(verifierChemin(p, [0, 24])).toBe('non-voisin');
    expect(verifierChemin(p, [5, 6])).toBe('non-selectionnable');
    expect(verifierChemin(p, [2, 7])).toBe('non-selectionnable');
    expect(verifierChemin(p, [0, 1, 2])).toBeNull();
  });

  it('la gravité remplit toujours le plateau', () => {
    const p = creerPlateau({ cols: 7, lignes: 7, trous: [24], pOr: 0 }, creerRng(3));
    const rng = creerRng(9);
    for (let k = 0; k < 30; k++) {
      const c = k % 7 === 3 ? 2 : k % 7;
      const chemin = [index(p, c, 6), index(p, c, 5), index(p, c, 4)];
      const effet = appliquerChemin(p, chemin, rng, app(), 3);
      expect(effet.retirees).toHaveLength(3);
      expect(effet.apparitions).toHaveLength(3);
      expect(compter(p)).toBe(48);
    }
  });

  it('nettoie l\'encre couche par couche', () => {
    const p = creerPlateau({ cols: 5, lignes: 5, encre: [[4, 2]], pOr: 0 }, creerRng(1));
    const e1 = appliquerChemin(p, [4, 3, 2], creerRng(1), app(), 3);
    expect(e1.encreNettoyee).toBe(1);
    expect(p.encre[4]).toBe(1);
    appliquerChemin(p, [4, 3, 2], creerRng(2), app(), 3);
    expect(p.encre[4]).toBe(0);
  });

  it('fissure la cire voisine, puis la libère', () => {
    const p = creerPlateau({ cols: 5, lignes: 5, cire: [[9, 2]], pOr: 0 }, creerRng(1));
    // Case 9 = colonne 1, ligne 4 ; ses voisines incluent la colonne 0 ligne 4.
    const id = p.tuiles[9]!.id;
    appliquerChemin(p, [4, 3, 2], creerRng(1), app(), 3);
    expect(p.tuiles.find((t) => t?.id === id)!.cire).toBe(1);
    appliquerChemin(p, [4, 3, 2], creerRng(2), app(), 3);
    expect(p.tuiles.find((t) => t?.id === id)!.cire).toBe(0);
  });

  it('un plomb touché coule, et il est livré en bas', () => {
    const p = creerPlateau({ cols: 3, lignes: 4, plombs: [index({ cols: 3, lignes: 4 }, 1, 2)], pOr: 0 }, creerRng(1));
    const id = p.tuiles[index(p, 1, 2)]!.id;
    // Mot dans la colonne 0 : touche le plomb (voisin), qui descend en bas puis est livré.
    const e = appliquerChemin(p, [index(p, 0, 1), index(p, 0, 2), index(p, 0, 3)], creerRng(5), app(), 3);
    expect(e.plombsLivres.map((x) => x.id)).toContain(id);
    expect(p.tuiles.some((t) => t?.type === 'plomb')).toBe(false);
    expect(compter(p)).toBe(12);
  });

  it('un mot long crée une étoile, qui emporte ses voisines', () => {
    const p = creerPlateau({ cols: 7, lignes: 7, pOr: 0 }, creerRng(4));
    const chemin = [0, 1, 2, 3, 4, 5];
    const e = appliquerChemin(p, chemin, creerRng(2), app(), 6);
    expect(e.specialCree?.special).toBe('etoile');
    const idx = p.tuiles.findIndex((t) => t?.special === 'etoile');
    expect(idx).toBeGreaterThanOrEqual(0);
    const e2 = appliquerChemin(p, [idx], creerRng(3), app(), 3);
    expect(e2.retirees.length).toBeGreaterThanOrEqual(3);
    expect(e2.retirees.some((r) => r.raison === 'etoile')).toBe(true);
  });

  it('un mot de 8 lettres crée une presse qui vide la colonne', () => {
    const p = creerPlateau({ cols: 7, lignes: 7, pOr: 0 }, creerRng(4));
    const e = appliquerChemin(p, [0, 1, 2, 3, 4, 5, 6, 13], creerRng(2), app(), 8);
    expect(e.specialCree?.special).toBe('presse');
    const idx = p.tuiles.findIndex((t) => t?.special === 'presse');
    const e2 = appliquerChemin(p, [idx], creerRng(3), app(), 3);
    expect(e2.retirees.length).toBe(7);
  });

  it('le mélange conserve les lettres', () => {
    const p = creerPlateau({ cols: 6, lignes: 6, plombs: [3], cire: [[10, 1]], pOr: 0 }, creerRng(8));
    const avant = p.tuiles.map((t) => t?.face).sort().join('');
    melangerLettres(p, creerRng(1));
    expect(p.tuiles.map((t) => t?.face).sort().join('')).toBe(avant);
    expect(p.tuiles[3]!.type).toBe('plomb');
    expect(p.tuiles[10]!.cire).toBe(1);
  });
});
