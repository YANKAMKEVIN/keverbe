import { describe, expect, it } from 'vitest';
import { index, voisines } from '../../src/core/hex';
import { creerPlateau } from '../../src/core/plateau';
import { creerRng } from '../../src/core/rng';
import { SelectionChemin } from '../../src/core/selection';

/** Plateau 5×5 sans trou ni obstacle. */
function plateau() {
  return creerPlateau({ cols: 5, lignes: 5, pOr: 0 }, creerRng(3));
}

describe('Sélection au doigt (logique pure)', () => {
  it('glisser ajoute des cases voisines, refuse les cases éloignées et les répétitions', () => {
    const p = plateau();
    const s = new SelectionChemin(p);
    const a = index(p, 2, 2);
    const b = voisines(p, a)[0]!;
    const loin = index(p, 0, 0);
    expect(s.ajouter(a)).toBe('ajoutee');
    expect(s.ajouter(a)).toBeNull();
    expect(s.ajouter(loin)).toBeNull();
    expect(s.ajouter(b)).toBe('ajoutee');
    expect(s.chemin).toEqual([a, b]);
  });

  it('repasser sur l\'avant-dernière lettre retire la dernière (retour arrière)', () => {
    const p = plateau();
    const s = new SelectionChemin(p);
    const a = index(p, 2, 2);
    const [b, c] = voisines(p, a).filter((x) => voisines(p, x).length > 0);
    s.ajouter(a);
    s.ajouter(b!);
    expect(s.ajouter(a)).toBe('retour');
    expect(s.chemin).toEqual([a]);
    // Une case déjà prise, autre que l'avant-dernière, est refusée.
    s.ajouter(c!);
    const d = voisines(p, c!).find((x) => x !== a && !voisines(p, a).includes(x) && x !== c);
    if (d !== undefined) {
      s.ajouter(d);
      expect(s.ajouter(a)).toBeNull();
    }
  });

  it('refuse les plombs et les lettres scellées', () => {
    const p = plateau();
    const a = index(p, 1, 1);
    const [b, c] = voisines(p, a);
    p.tuiles[b!]!.type = 'plomb';
    p.tuiles[c!]!.cire = 2;
    const s = new SelectionChemin(p);
    s.ajouter(a);
    expect(s.ajouter(b!)).toBeNull();
    expect(s.ajouter(c!)).toBeNull();
    expect(s.chemin).toEqual([a]);
  });

  it('appuis successifs : prolonger, raccourcir, puis valider en touchant la dernière lettre', () => {
    const p = plateau();
    const s = new SelectionChemin(p);
    const a = index(p, 2, 2);
    const b = voisines(p, a)[0]!;
    const c = voisines(p, b).find((x) => x !== a)!;
    expect(s.appui(a, false)).toBe('nouvelle');
    expect(s.appui(b, false)).toBe('ajoutee');
    expect(s.appui(c, false)).toBe('ajoutee');
    expect(s.appui(b, false)).toBe('tronquee');
    expect(s.chemin).toEqual([a, b]);
    expect(s.appui(b, false)).toBe('soumettre');
  });

  it('un appui loin du chemin en recommence un nouveau ; sur une case injouable il le vide', () => {
    const p = plateau();
    const s = new SelectionChemin(p);
    const a = index(p, 0, 0);
    const loin = index(p, 4, 4);
    s.appui(a, false);
    expect(s.appui(loin, false)).toBe('nouvelle');
    expect(s.chemin).toEqual([loin]);
    p.tuiles[a]!.type = 'plomb';
    expect(s.appui(a, false)).toBe('nouvelle');
    expect(s.chemin).toEqual([]);
  });

  it('pendant un glissement, un nouvel appui repart de zéro', () => {
    const p = plateau();
    const s = new SelectionChemin(p);
    const a = index(p, 2, 2);
    const b = voisines(p, a)[0]!;
    s.appui(a, false);
    expect(s.appui(b, true)).toBe('nouvelle');
    expect(s.chemin).toEqual([b]);
  });
});
