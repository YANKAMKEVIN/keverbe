import { describe, expect, it } from 'vitest';
import { niveau } from '../../src/core/campagne';
import type { NiveauDef } from '../../src/core/niveau';
import { Partie } from '../../src/core/partie';
import { defiDuJour, partieLibre } from '../../src/core/quotidien';
import { POINTS_PAR_COUP_RESTANT } from '../../src/core/score';
import { cheminPour, trouverMots } from '../../src/core/solveur';
import { dicos } from './aide';

function premierMot(p: Partie) {
  return trouverMots(p.plateau, dicos().mots).find((t) => !p.mots.includes(t.mot))!;
}

const simple = (coups: number, cible: number): NiveauDef => ({
  ...niveau(1),
  coups,
  objectifs: [{ type: 'score', cible }],
});

describe('Partie', () => {
  it('un mot inconnu ou trop court ne coûte pas de coup', () => {
    const p = new Partie(simple(5, 99999), dicos().mots);
    const avant = p.coupsRestants;
    expect(p.jouer([0, 1]).ok).toBe(false);
    expect(p.coupsRestants).toBe(avant);
  });

  it('refuse un mot déjà joué', () => {
    const p = new Partie(simple(10, 99999), dicos().mots);
    const t = premierMot(p);
    expect(p.jouer(t.chemin).ok).toBe(true);
    const c = cheminPour(p.plateau, t.mot);
    if (c) {
      const r = p.jouer(c);
      expect(r.ok).toBe(false);
      if (!r.ok) expect(r.raison).toBe('deja');
    }
  });

  it('gagne quand les objectifs sont atteints, avec bonus des coups restants', () => {
    const p = new Partie(simple(10, 1), dicos().mots);
    const r = p.jouer(premierMot(p).chemin);
    expect(r.ok && r.etat).toBe('gagnee');
    expect(p.bonusFinal).toBe(9 * POINTS_PAR_COUP_RESTANT);
    expect(p.etoiles()).toBeGreaterThanOrEqual(1);
  });

  it('perd quand les coups sont épuisés, et peut repartir avec des coups achetés', () => {
    const p = new Partie(simple(2, 999999), dicos().mots);
    p.jouer(premierMot(p).chemin);
    p.jouer(premierMot(p).chemin);
    expect(p.etat).toBe('perdue');
    expect(p.etoiles()).toBe(0);
    expect(p.jouer(premierMot(p).chemin).ok).toBe(false);
    p.ajouterCoups(5);
    expect(p.etat).toBe('en-cours');
    expect(p.coupsRestants).toBe(5);
  });

  it('le défi du jour se joue jusqu\'au dernier coup', () => {
    const p = new Partie(defiDuJour('2026-11-27'), dicos().mots);
    for (let k = 0; k < 11; k++) {
      p.jouer(premierMot(p).chemin);
      expect(p.etat).toBe('en-cours');
    }
    p.jouer(premierMot(p).chemin);
    expect(p.etat).toBe('gagnee');
    expect(p.bonusFinal).toBe(0);
  });

  it('la partie libre ne s\'arrête jamais', () => {
    const p = new Partie(partieLibre(123), dicos().mots);
    for (let k = 0; k < 40; k++) expect(p.jouer(premierMot(p).chemin).ok).toBe(true);
    expect(p.etat).toBe('en-cours');
  });

  it('deux parties d\'un même niveau sont identiques (rejouabilité, défi partagé)', () => {
    const a = new Partie(niveau(30), dicos().mots);
    const b = new Partie(niveau(30), dicos().mots);
    for (let k = 0; k < 5; k++) {
      const t = premierMot(a);
      a.jouer(t.chemin);
      b.jouer(t.chemin);
    }
    expect(a.plateau.tuiles.map((t) => t?.face)).toEqual(b.plateau.tuiles.map((t) => t?.face));
    expect(a.score).toBe(b.score);
  });

  it('le joker change une lettre libre', () => {
    const p = new Partie(simple(5, 99999), dicos().mots);
    expect(p.changerLettre(0, 'Z')).toBe(true);
    expect(p.plateau.tuiles[0]!.face).toBe('Z');
  });
});
