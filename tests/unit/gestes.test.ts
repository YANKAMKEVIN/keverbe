import { describe, expect, it } from 'vitest';
import { GestesPlateau, TOLERANCE_APPUI, TOLERANCE_GLISSE, caseSous } from '../../src/core/gestes';
import { centre, index, voisines } from '../../src/core/hex';
import { creerPlateau, type Plateau } from '../../src/core/plateau';
import { creerRng } from '../../src/core/rng';
import { SelectionChemin } from '../../src/core/selection';

/** Plateau 5×5 sans trou ni obstacle, et un journal de tout ce que les gestes signalent. */
function monter() {
  const p = creerPlateau({ cols: 5, lignes: 5, pOr: 0 }, creerRng(3));
  const journal = { changes: [] as number[][], soumis: [] as number[][], rangs: [] as number[], designes: [] as number[], annulations: 0 };
  const sel = new SelectionChemin(p);
  const g = new GestesPlateau(p, sel, {
    onChange: (c) => journal.changes.push([...c]),
    onSoumettre: (c) => journal.soumis.push([...c]),
    onSelectionTuile: (r) => journal.rangs.push(r),
    onDesigner: (i) => journal.designes.push(i),
    onAnnuler: () => journal.annulations++,
  });
  return { p, g, sel, journal };
}

/** Position du centre d'une case (doigt n° id). */
const sur = (p: Plateau, i: number, id = 1) => ({ id, ...centre(p, i) });
const HORS = (id = 1) => ({ id, x: -40, y: 300 });

/** Trois cases alignées en chemin : a – b – c voisines successives (c non voisine de a). */
function troisCases(p: Plateau): [number, number, number] {
  const a = index(p, 2, 2);
  for (const b of voisines(p, a)) {
    const c = voisines(p, b).find((x) => x !== a && !voisines(p, a).includes(x));
    if (c !== undefined) return [a, b, c];
  }
  throw new Error('pas de chemin');
}

describe('Gestes sur le plateau (logique pure, sans DOM)', () => {
  it('glisser sur trois lettres puis lever le doigt propose le mot', () => {
    const { p, g, journal } = monter();
    const [a, b, c] = troisCases(p);
    expect(g.bas(sur(p, a))).toBe(true);
    expect(g.pointeurActif).toBe(1);
    g.deplacer(sur(p, b));
    g.deplacer(sur(p, c));
    g.haut(sur(p, c));
    expect(journal.soumis).toEqual([[a, b, c]]);
    expect(journal.rangs).toEqual([0, 1, 2]);
    expect(journal.changes.at(-1)).toEqual([a, b, c]);
    expect(g.pointeurActif).toBeNull();
  });

  it('bouger plusieurs fois dans la même case ne la compte qu\'une fois', () => {
    const { p, g, journal } = monter();
    const [a, b] = troisCases(p);
    g.bas(sur(p, a));
    const cb = centre(p, b);
    for (const d of [0, 0.1, -0.1, 0.2]) g.deplacer({ id: 1, x: cb.x + d, y: cb.y - d });
    g.haut(sur(p, b));
    expect(journal.rangs).toEqual([0, 1]);
    expect(journal.soumis).toEqual([[a, b]]);
  });

  it('revenir en arrière : repasser sur l\'avant-dernière lettre retire la dernière', () => {
    const { p, g, journal } = monter();
    const [a, b, c] = troisCases(p);
    g.bas(sur(p, a));
    g.deplacer(sur(p, b));
    g.deplacer(sur(p, c));
    g.deplacer(sur(p, b));
    expect(journal.changes.at(-1)).toEqual([a, b]);
    g.deplacer(sur(p, a));
    expect(journal.changes.at(-1)).toEqual([a]);
    // On repart dans l'autre sens : le chemin se reconstruit.
    g.deplacer(sur(p, b));
    g.haut(sur(p, b));
    expect(journal.soumis).toEqual([[a, b]]);
  });

  it('relâcher hors du plateau propose quand même le mot (pointeur capturé)', () => {
    const { p, g, journal } = monter();
    const [a, b, c] = troisCases(p);
    g.bas(sur(p, a));
    g.deplacer(sur(p, b));
    g.deplacer(sur(p, c));
    g.deplacer(HORS());
    expect(journal.changes.at(-1)).toEqual([a, b, c]);
    g.haut(HORS());
    expect(journal.soumis).toEqual([[a, b, c]]);
  });

  it('sortir du plateau puis y revenir prolonge le même chemin', () => {
    const { p, g, journal } = monter();
    const [a, b, c] = troisCases(p);
    g.bas(sur(p, a));
    g.deplacer(sur(p, b));
    g.deplacer(HORS());
    g.deplacer(sur(p, c));
    g.haut(sur(p, c));
    expect(journal.soumis).toEqual([[a, b, c]]);
  });

  it('deux doigts : le second est ignoré, du début à la fin', () => {
    const { p, g, journal } = monter();
    const [a, b, c] = troisCases(p);
    const loin = index(p, 0, 0);
    expect(g.bas(sur(p, a, 1))).toBe(true);
    expect(g.bas(sur(p, loin, 2))).toBe(false);
    g.deplacer(sur(p, b, 2));
    g.haut(sur(p, b, 2));
    expect(journal.soumis).toEqual([]);
    expect(journal.changes.at(-1)).toEqual([a]);
    g.deplacer(sur(p, b, 1));
    g.deplacer(sur(p, c, 1));
    g.haut(sur(p, c, 1));
    expect(journal.soumis).toEqual([[a, b, c]]);
  });

  it('deux doigts : le premier levé, le second (posé avant) ne pilote rien', () => {
    const { p, g, journal } = monter();
    const [a, b, c] = troisCases(p);
    g.bas(sur(p, a, 1));
    g.bas(sur(p, c, 2));
    g.haut(sur(p, a, 1));
    g.deplacer(sur(p, b, 2));
    g.haut(sur(p, b, 2));
    expect(journal.soumis).toEqual([]);
    expect(journal.changes.at(-1)).toEqual([a]);
    // Un nouveau doigt, lui, est suivi.
    expect(g.bas(sur(p, b, 3))).toBe(true);
    expect(g.pointeurActif).toBe(3);
  });

  it('geste annulé par le système en plein glisser : sélection effacée, rien n\'est proposé', () => {
    const { p, g, sel, journal } = monter();
    const [a, b] = troisCases(p);
    g.bas(sur(p, a));
    g.deplacer(sur(p, b));
    g.annuler(sur(p, b));
    expect(journal.annulations).toBe(1);
    expect(sel.chemin).toEqual([]);
    expect(journal.changes.at(-1)).toEqual([]);
    expect(journal.soumis).toEqual([]);
    expect(g.pointeurActif).toBeNull();
  });

  it('appuis successifs : toucher les lettres une à une, puis la dernière pour valider', () => {
    const { p, g, journal } = monter();
    const [a, b, c] = troisCases(p);
    for (const i of [a, b, c]) {
      g.bas(sur(p, i));
      g.haut(sur(p, i));
    }
    expect(journal.soumis).toEqual([]);
    expect(journal.changes.at(-1)).toEqual([a, b, c]);
    g.bas(sur(p, c));
    expect(journal.soumis).toEqual([[a, b, c]]);
    g.haut(sur(p, c));
    expect(journal.soumis).toHaveLength(1);
  });

  it('un petit tremblement du doigt sur la même case reste un appui, pas un glisser', () => {
    const { p, g, journal } = monter();
    const [a] = troisCases(p);
    const ca = centre(p, a);
    g.bas(sur(p, a));
    g.deplacer({ id: 1, x: ca.x + 0.05, y: ca.y });
    g.haut(sur(p, a));
    expect(journal.soumis).toEqual([]);
    expect(journal.changes.at(-1)).toEqual([a]);
  });

  it('toucher hors du plateau ne fait rien (le défilement de la page reste possible)', () => {
    const { g, journal } = monter();
    expect(g.bas(HORS())).toBe(false);
    expect(g.pointeurActif).toBeNull();
    expect(journal).toEqual({ changes: [], soumis: [], rangs: [], designes: [], annulations: 0 });
  });

  it('pendant une animation (verrou), les gestes sont ignorés', () => {
    const { p, g, journal } = monter();
    const [a, b] = troisCases(p);
    g.bas(sur(p, a));
    g.verrou = true;
    g.deplacer(sur(p, b));
    expect(journal.changes.at(-1)).toEqual([a]);
    g.haut(sur(p, b));
    expect(g.bas(sur(p, b))).toBe(false);
    g.verrou = false;
    expect(g.bas(sur(p, b))).toBe(true);
  });

  it('mode joker : un appui désigne la case sans la sélectionner', () => {
    const { p, g, sel, journal } = monter();
    const [a] = troisCases(p);
    g.modeDesignation = true;
    expect(g.bas(sur(p, a))).toBe(true);
    expect(journal.designes).toEqual([a]);
    expect(sel.chemin).toEqual([]);
    expect(g.pointeurActif).toBeNull();
  });

  it('tolérance : large au toucher, réduite en glissant (passage en diagonale)', () => {
    const { p, g, journal } = monter();
    const [a, b] = troisCases(p);
    const cb = centre(p, b);
    const ca = centre(p, a);
    // Point sur la droite a→b, à 0,8 rayon du centre de b, côté opposé à a.
    const n = Math.hypot(cb.x - ca.x, cb.y - ca.y);
    const loin = { id: 1, x: cb.x + ((cb.x - ca.x) / n) * 0.8, y: cb.y + ((cb.y - ca.y) / n) * 0.8 };
    const proche = caseSous(p, loin.x, loin.y, TOLERANCE_APPUI);
    expect(caseSous(p, loin.x, loin.y, TOLERANCE_GLISSE)).toBeNull();
    g.bas(sur(p, a));
    g.deplacer(loin);
    expect(journal.changes.at(-1)).toEqual([a]);
    expect(proche).not.toBeNull();
  });

  it('caseSous ignore les cases vides', () => {
    const { p } = monter();
    const i = index(p, 1, 1);
    const c = centre(p, i);
    expect(caseSous(p, c.x, c.y, 0.5)).toBe(i);
    p.tuiles[i] = null;
    expect(caseSous(p, c.x, c.y, 0.5)).toBeNull();
    expect(caseSous(p, c.x, c.y, 2)).not.toBe(i);
  });
});
