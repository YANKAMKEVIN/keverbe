import { describe, expect, it } from 'vitest';
import { NOMBRE_NIVEAUX, niveau } from '../../src/core/campagne';
import { MOTS_AU_DEPART, Partie } from '../../src/core/partie';
import { estSelectionnable, motDuChemin, verifierChemin } from '../../src/core/plateau';
import { cleDuJour, defiDuJour, partieLibre } from '../../src/core/quotidien';
import { trouverMots } from '../../src/core/solveur';
import { dicos } from './aide';

/** Vérifie qu'un plateau de départ est sain et offre assez de mots. */
function verifierDepart(p: Partie, minimum: number, nom: string): number {
  const { mots } = dicos();
  const trouves = trouverMots(p.plateau, mots);
  expect(trouves.length, `${nom} : ${trouves.length} mots au départ`).toBeGreaterThanOrEqual(minimum);
  for (const t of trouves.slice(0, 50)) {
    expect(verifierChemin(p.plateau, t.chemin)).toBeNull();
    expect(motDuChemin(p.plateau, t.chemin)).toBe(t.mot);
  }
  // Toujours au moins une case jouable, et une case active a toujours une tuile.
  expect(p.plateau.tuiles.some((t) => estSelectionnable(t)), nom).toBe(true);
  p.plateau.actives.forEach((a, i) => expect(a === (p.plateau.tuiles[i] !== null), `${nom} case ${i}`).toBe(true));
  return trouves.length;
}

describe('Génération des grilles', () => {
  it(`chaque niveau de la campagne démarre avec au moins ${MOTS_AU_DEPART} mots jouables`, () => {
    const { mots } = dicos();
    for (let n = 1; n <= NOMBRE_NIVEAUX; n++) verifierDepart(new Partie(niveau(n), mots), MOTS_AU_DEPART, `niveau ${n}`);
  });

  it('les premiers niveaux offrent un large choix de mots courants (accueil des débutants)', () => {
    const { mots, courants } = dicos();
    for (let n = 1; n <= 5; n++) {
      const p = new Partie(niveau(n), mots);
      expect(trouverMots(p.plateau, courants).length, `niveau ${n}`).toBeGreaterThanOrEqual(15);
    }
  });

  it('le défi du jour est riche tous les jours d\'une année', () => {
    const { mots } = dicos();
    let min = Infinity;
    for (let k = 0; k < 365; k++) {
      const cle = cleDuJour(new Date(2027, 0, 1 + k));
      min = Math.min(min, verifierDepart(new Partie(defiDuJour(cle), mots), 40, `défi ${cle}`));
    }
    expect(min).toBeGreaterThanOrEqual(40);
  });

  it('la partie libre démarre riche quelle que soit la graine', () => {
    const { mots } = dicos();
    for (let g = 0; g < 40; g++) verifierDepart(new Partie(partieLibre((g * 2654435761) >>> 0), mots), 40, `libre ${g}`);
  });

  it('la tuile QU remplace toujours le Q seul', () => {
    const { mots } = dicos();
    for (let n = 1; n <= NOMBRE_NIVEAUX; n += 7) {
      for (const t of new Partie(niveau(n), mots).plateau.tuiles) if (t) expect(t.face).not.toBe('Q');
    }
  });

  it('une même graine donne toujours la même grille', () => {
    const { mots } = dicos();
    const a = new Partie(defiDuJour('2027-03-14'), mots).plateau.tuiles.map((t) => t?.face ?? '.').join('');
    const b = new Partie(defiDuJour('2027-03-14'), mots).plateau.tuiles.map((t) => t?.face ?? '.').join('');
    const c = new Partie(defiDuJour('2027-03-15'), mots).plateau.tuiles.map((t) => t?.face ?? '.').join('');
    expect(a).toBe(b);
    expect(a).not.toBe(c);
  });
});
