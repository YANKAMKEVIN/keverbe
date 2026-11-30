import { describe, expect, it } from 'vitest';
import { NIVEAUX_PAR_CHAPITRE } from '../../src/core/chapitres';
import {
  PRIX, acheter, chapitreOuvert, enregistrerDefi, enregistrerNiveau, niveauCourant, niveauOuvert, serieActive, utiliserBooster, verifierSucces,
} from '../../src/core/progression';
import { cleDuDefi, cleDuJour, dateDeCle, defiDuJour, ecartJours, medailleDefi } from '../../src/core/quotidien';
import { sauvegardeNeuve } from '../../src/core/sauvegarde';

describe('Progression', () => {
  it('débloque les niveaux un par un', () => {
    const s = sauvegardeNeuve();
    expect(niveauOuvert(s, 1)).toBe(true);
    expect(niveauOuvert(s, 2)).toBe(false);
    enregistrerNiveau(s, 1, 2, 3000);
    expect(niveauOuvert(s, 2)).toBe(true);
    expect(niveauCourant(s)).toBe(2);
  });

  it('un atelier demande le précédent fini et assez d\'étoiles', () => {
    const s = sauvegardeNeuve();
    for (let n = 1; n <= NIVEAUX_PAR_CHAPITRE; n++) enregistrerNiveau(s, n, 1, 100);
    expect(chapitreOuvert(s, 1)).toBe(false); // 15 étoiles < 20
    enregistrerNiveau(s, 1, 3, 100);
    enregistrerNiveau(s, 2, 3, 100);
    enregistrerNiveau(s, 3, 3, 100);
    expect(chapitreOuvert(s, 1)).toBe(true);
    expect(niveauOuvert(s, 16)).toBe(true);
  });

  it('ne compte les étoiles et plumes qu\'une fois', () => {
    const s = sauvegardeNeuve();
    const a = enregistrerNiveau(s, 1, 2, 1000);
    expect(a.plumes).toBe(15);
    const b = enregistrerNiveau(s, 1, 2, 1500);
    expect(b.nouvellesEtoiles).toBe(0);
    expect(b.record).toBe(true);
    expect(b.plumes).toBe(1);
    expect(s.niveaux.n1).toEqual({ etoiles: 2, meilleur: 1500 });
    const c = enregistrerNiveau(s, 1, 0, 9999);
    expect(c.plumes).toBe(0);
    expect(s.niveaux.n1!.meilleur).toBe(1500);
  });

  it('gère la série de défis du jour', () => {
    const s = sauvegardeNeuve();
    expect(enregistrerDefi(s, '2026-11-25', 500, 'bronze').serie).toBe(1);
    expect(enregistrerDefi(s, '2026-11-26', 800, 'or').serie).toBe(2);
    const rejoue = enregistrerDefi(s, '2026-11-26', 300, null);
    expect(rejoue.plumes).toBe(0);
    expect(s.defi.scores['2026-11-26']).toEqual({ score: 800, medaille: 'or' });
    expect(serieActive(s, '2026-11-27')).toBe(2);
    expect(serieActive(s, '2026-11-29')).toBe(0);
    expect(enregistrerDefi(s, '2026-11-29', 100, null).serie).toBe(1);
    expect(s.defi.meilleureSerie).toBe(2);
    expect(verifierSucces(s).map((x) => x.id)).toContain('or-defi');
  });

  it('achète et consomme des bonus', () => {
    const s = sauvegardeNeuve();
    s.plumes = PRIX.joker;
    expect(acheter(s, 'joker')).toBe(true);
    expect(s.plumes).toBe(0);
    expect(acheter(s, 'joker')).toBe(false);
    expect(s.boosters.joker).toBe(2);
    expect(utiliserBooster(s, 'joker')).toBe(true);
    s.boosters.melange = 0;
    expect(utiliserBooster(s, 'melange')).toBe(false);
  });
});

describe('Défi du jour', () => {
  it('est le même pour une date donnée, différent le lendemain', () => {
    expect(defiDuJour('2026-11-27')).toEqual(defiDuJour('2026-11-27'));
    expect(defiDuJour('2026-11-27').graine).not.toBe(defiDuJour('2026-11-28').graine);
  });

  it('calcule les dates locales et les écarts', () => {
    expect(cleDuJour(new Date(2026, 0, 5))).toBe('2026-01-05');
    expect(ecartJours('2026-02-28', '2026-03-01')).toBe(1);
    expect(ecartJours('2026-12-31', '2027-01-01')).toBe(1);
  });

  it('attribue les médailles face à Madame Virgule', () => {
    expect(medailleDefi(1000, 1000)).toBe('or');
    expect(medailleDefi(800, 1000)).toBe('argent');
    expect(medailleDefi(500, 1000)).toBe('bronze');
    expect(medailleDefi(100, 1000)).toBeNull();
  });
});

describe('Défi joué à cheval sur minuit', () => {
  it('la clé est celle du plateau joué, pas celle de l\'horloge à la fin', () => {
    expect(cleDuDefi(defiDuJour('2026-11-29'))).toBe('2026-11-29');
    const d = dateDeCle('2026-11-29');
    expect(cleDuJour(d)).toBe('2026-11-29');
    expect(d.toLocaleDateString('fr-FR')).toBe('29/11/2026');
  });

  it('un défi plus ancien que le dernier joué ne fait ni reculer ni retomber la série', () => {
    const s = sauvegardeNeuve();
    enregistrerDefi(s, '2026-11-27', 500, null);
    enregistrerDefi(s, '2026-11-29', 500, null);
    expect(s.defi.serie).toBe(1);
    enregistrerDefi(s, '2026-11-28', 500, null);
    expect(s.defi.dernierJoue).toBe('2026-11-29');
    expect(s.defi.scores['2026-11-28']?.score).toBe(500);
    expect(serieActive(s, '2026-11-30')).toBe(1);
  });
});
