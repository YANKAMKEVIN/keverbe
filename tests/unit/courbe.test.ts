import { describe, expect, it } from 'vitest';
import { type MesureNiveau, TENSION_ECHEC, alertes, analyser, horsCourbe, mediane, tendanceLocale, tension } from '../../tools/courbe-analyse';

const numeros = (n: number): number[] => Array.from({ length: n }, (_, i) => i + 1);
/** Montée régulière avec un léger bruit déterministe. */
const montee = (n: number): number[] => numeros(n).map((k) => 0.5 + 0.01 * k + 0.004 * Math.sin(k * 1.7));

describe('Courbe de difficulté : analyse', () => {
  it('médiane (paire, impaire, vide)', () => {
    expect(mediane([3, 1, 2])).toBe(2);
    expect(mediane([4, 1, 3, 2])).toBe(2.5);
    expect(Number.isNaN(mediane([]))).toBe(true);
  });

  it('tension : part des mots accordés, échec plafonné', () => {
    expect(tension(6, 12)).toBe(0.5);
    expect(tension(null, 12)).toBe(TENSION_ECHEC);
    expect(tension(100, 10)).toBe(TENSION_ECHEC);
  });

  it('tendance locale : voisins seulement, et du même groupe', () => {
    expect(tendanceLocale([1, 100, 3], 1)).toEqual([100, 2, 100]);
    expect(tendanceLocale([1, 2, 3, 50, 60, 70], 2, [0, 0, 0, 1, 1, 1])).toEqual([2.5, 2, 1.5, 65, 60, 55]);
  });

  it('une montée régulière ne signale rien', () => {
    expect(horsCourbe(numeros(30), montee(30), 't')).toEqual([]);
  });

  it('un pic est signalé « plus dur », un creux « plus facile », et seulement eux', () => {
    const v = montee(30);
    v[11] = v[11]! + 0.2;
    v[20] = v[20]! - 0.2;
    const s = horsCourbe(numeros(30), v, 't');
    expect(s.map((x) => [x.numero, x.sens])).toEqual([[12, 'plus dur'], [21, 'plus facile']]);
    expect(s[0]!.z).toBeGreaterThan(2.5);
  });

  it('orientation inversée : moins de mots au départ = plus dur', () => {
    const v = numeros(20).map(() => 6);
    v[9] = 3;
    const s = horsCourbe(numeros(20), v, 'mots', { plusGrandEstPlusDur: false, echelleMin: 0.1 });
    expect(s).toHaveLength(1);
    expect(s[0]!.sens).toBe('plus dur');
  });

  it('un saut entre deux ateliers n\'est pas un écart quand on compare dans l\'atelier', () => {
    const v = [...montee(15), ...montee(15).map((x) => x + 0.3)];
    const groupes = numeros(30).map((k) => (k <= 15 ? 0 : 1));
    expect(horsCourbe(numeros(30), v, 't', { groupes })).toEqual([]);
    expect(horsCourbe(numeros(30), v, 't').length).toBeGreaterThan(0);
  });

  it('alertes absolues : échec, marge trop mince, plateau pauvre', () => {
    const base: MesureNiveau = { numero: 7, chapitre: 0, coups: 12, besoinReference: 8, besoinDebutant: 10, motsCourantsDepart: 30, etoilesReference: 3 };
    expect(alertes(base, 8)).toEqual([]);
    expect(alertes({ ...base, besoinReference: null }, 8)[0]!.raison).toMatch(/ne gagne pas/);
    expect(alertes({ ...base, besoinReference: 14 }, 8)[0]!.raison).toMatch(/14 mots pour 12/);
    expect(alertes({ ...base, besoinReference: 11 }, 8)[0]!.raison).toMatch(/marge de 1/);
    expect(alertes({ ...base, motsCourantsDepart: 4 }, 8)[0]!.raison).toMatch(/4 mots courants/);
  });

  it('analyse complète d\'une campagne synthétique : seul le niveau anormal ressort', () => {
    const mesures: MesureNiveau[] = numeros(30).map((n) => ({
      numero: n, chapitre: n <= 15 ? 0 : 1, coups: 20, besoinReference: 10 + Math.floor(n / 4), besoinDebutant: 14 + Math.floor(n / 4), motsCourantsDepart: 40, etoilesReference: 3,
    }));
    mesures[22] = { ...mesures[22]!, besoinReference: 19, besoinDebutant: null };
    const r = analyser(mesures);
    expect([...new Set(r.signaux.map((s) => s.numero))]).toEqual([23]);
    expect(r.signaux.every((s) => s.sens === 'plus dur')).toBe(true);
    expect(r.alertes.map((a) => a.numero)).toEqual([23]);
  });
});
