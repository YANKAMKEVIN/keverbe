import { describe, expect, it } from 'vitest';
import {
  CLE, CLE_SECOURS, VERSION_SAUVEGARDE, charger, ecrire, emballer, exporterCode, importerCode, migrer, normaliser, sauvegardeNeuve, somme,
} from '../../src/core/sauvegarde';

class Memoire {
  m = new Map<string, string>();
  getItem(k: string) { return this.m.get(k) ?? null; }
  setItem(k: string, v: string) { this.m.set(k, v); }
  removeItem(k: string) { this.m.delete(k); }
}

describe('Sauvegarde', () => {
  it('démarre neuve sans données', () => {
    const c = charger(new Memoire());
    expect(c.diagnostic).toBe('neuve');
    expect(c.sauvegarde.plumes).toBe(30);
  });

  it('fait l\'aller-retour', () => {
    const st = new Memoire();
    const s = sauvegardeNeuve();
    s.niveaux.n1 = { etoiles: 3, meilleur: 4200 };
    s.lexique.distincts.push('MAISON');
    ecrire(st, s);
    const c = charger(st);
    expect(c.diagnostic).toBe('ok');
    expect(c.sauvegarde.niveaux.n1).toEqual({ etoiles: 3, meilleur: 4200 });
    expect(c.sauvegarde.lexique.distincts).toEqual(['MAISON']);
  });

  it('garde la version précédente en secours et l\'utilise si la principale est corrompue', () => {
    const st = new Memoire();
    const s = sauvegardeNeuve();
    s.plumes = 111;
    ecrire(st, s);
    s.plumes = 222;
    ecrire(st, s);
    expect(st.getItem(CLE_SECOURS)).toContain('111');
    st.setItem(CLE, st.getItem(CLE)!.replace('222', '999'));
    const c = charger(st);
    expect(c.diagnostic).toBe('secours');
    expect(c.sauvegarde.plumes).toBe(111);
  });

  it('détecte un JSON cassé', () => {
    const st = new Memoire();
    st.setItem(CLE, '{"v":1,"som');
    const c = charger(st);
    expect(c.diagnostic).toBe('corrompue');
    expect(c.ecriturePermise).toBe(true);
  });

  it('n\'écrase jamais une sauvegarde d\'une version future', () => {
    const st = new Memoire();
    const donnees = JSON.stringify({ version: VERSION_SAUVEGARDE + 1 });
    st.setItem(CLE, JSON.stringify({ v: VERSION_SAUVEGARDE + 1, somme: somme(donnees), donnees }));
    const c = charger(st);
    expect(c.diagnostic).toBe('version-future');
    expect(c.ecriturePermise).toBe(false);
  });

  it('applique la chaîne de migrations', () => {
    const migrations = {
      [VERSION_SAUVEGARDE - 2]: (d: Record<string, unknown>) => ({ ...d, a: 1 }),
      [VERSION_SAUVEGARDE - 1]: (d: Record<string, unknown>) => ({ ...d, b: (d.a as number) + 1 }),
    };
    expect(migrer({}, VERSION_SAUVEGARDE - 2, migrations)).toEqual({ a: 1, b: 2 });
    expect(() => migrer({}, VERSION_SAUVEGARDE - 1, {})).toThrow(/Migration manquante/);
    // Une ancienne sauvegarde passe par les migrations au chargement.
    const st = new Memoire();
    const donnees = JSON.stringify({ plumes: 5 });
    st.setItem(CLE, JSON.stringify({ v: VERSION_SAUVEGARDE - 1, somme: somme(donnees), donnees }));
    const c = charger(st, { [VERSION_SAUVEGARDE - 1]: (d) => ({ ...d, plumes: (d.plumes as number) * 10 }) });
    expect(c.sauvegarde.plumes).toBe(50);
  });

  it('normalise des données douteuses champ par champ', () => {
    const s = normaliser({
      plumes: -50,
      niveaux: { n1: { etoiles: 9, meilleur: 'x' }, hack: { etoiles: 3 } },
      lexique: { distincts: ['MAISON', 'maison', 42, 'A'], plusLong: '<script>' },
      reglages: { son: 'oui', musique: false },
      defi: { scores: { '2026-11-27': { score: 900, medaille: 'platine' } }, serie: 3, meilleureSerie: 1 },
    });
    expect(s.plumes).toBe(0);
    expect(s.niveaux).toEqual({ n1: { etoiles: 3, meilleur: 0 } });
    expect(s.lexique.distincts).toEqual(['MAISON']);
    expect(s.lexique.plusLong).toBeNull();
    expect(s.reglages.son).toBe(true);
    expect(s.reglages.musique).toBe(false);
    expect(s.defi.scores['2026-11-27']).toEqual({ score: 900, medaille: null });
    expect(s.defi.meilleureSerie).toBe(3);
  });

  it('exporte et importe un code de transfert', () => {
    const s = sauvegardeNeuve();
    s.niveaux.n7 = { etoiles: 2, meilleur: 1234 };
    const code = exporterCode(s);
    expect(code.startsWith('KVB1-')).toBe(true);
    expect(importerCode(code)!.niveaux.n7).toEqual({ etoiles: 2, meilleur: 1234 });
    expect(importerCode('KVB1-nimporte')).toBeNull();
    expect(importerCode(emballer(s))).toBeNull();
  });

  it('survit à un stockage indisponible', () => {
    const casse = { getItem: () => { throw new Error('bloqué'); }, setItem: () => { throw new Error('plein'); }, removeItem: () => {} };
    expect(charger(casse).diagnostic).toBe('neuve');
    expect(ecrire(casse, sauvegardeNeuve())).toBe(false);
  });
});
