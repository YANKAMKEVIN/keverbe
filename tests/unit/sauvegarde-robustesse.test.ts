import { describe, expect, it } from 'vitest';
import {
  CLE, CLE_SECOURS, MIGRATIONS, VERSION_SAUVEGARDE, charger, ecrire, emballer, exporterCode, importerCode, normaliser, sauvegardeNeuve, somme,
} from '../../src/core/sauvegarde';

class Memoire {
  m = new Map<string, string>();
  getItem(k: string) { return this.m.get(k) ?? null; }
  setItem(k: string, v: string) { this.m.set(k, v); }
  removeItem(k: string) { this.m.delete(k); }
}

const enveloppe = (v: number, donnees: unknown): string => {
  const d = JSON.stringify(donnees);
  return JSON.stringify({ v, somme: somme(d), donnees: d });
};

describe('Sauvegarde : versions et migrations', () => {
  it('chaque version antérieure a sa migration', () => {
    for (let v = 1; v < VERSION_SAUVEGARDE; v++) expect(MIGRATIONS[v], `migration v${v}`).toBeTypeOf('function');
  });

  it('écrit la version courante dans l\'enveloppe', () => {
    const st = new Memoire();
    ecrire(st, sauvegardeNeuve());
    const env = JSON.parse(st.getItem(CLE)!);
    expect(env.v).toBe(VERSION_SAUVEGARDE);
    expect(JSON.parse(env.donnees).version).toBe(VERSION_SAUVEGARDE);
  });

  it('une sauvegarde future en principale n\'est jamais écrasée, même avec un secours lisible', () => {
    // Cas réel : la nouvelle version du jeu a écrit (et gardé l'ancienne en secours),
    // puis une ancienne version encore en cache hors ligne se lance.
    const st = new Memoire();
    const ancienne = sauvegardeNeuve();
    ancienne.plumes = 5;
    st.setItem(CLE_SECOURS, emballer(ancienne));
    st.setItem(CLE, enveloppe(VERSION_SAUVEGARDE + 1, { plumes: 999 }));
    const c = charger(st);
    expect(c.diagnostic).toBe('version-future');
    expect(c.ecriturePermise).toBe(false);
  });

  it('une sauvegarde future seulement en secours n\'empêche pas de jouer', () => {
    const st = new Memoire();
    const s = sauvegardeNeuve();
    s.plumes = 77;
    st.setItem(CLE, emballer(s));
    st.setItem(CLE_SECOURS, enveloppe(VERSION_SAUVEGARDE + 1, {}));
    const c = charger(st);
    expect(c.diagnostic).toBe('ok');
    expect(c.sauvegarde.plumes).toBe(77);
  });

  it('une migration qui plante fait basculer sur le secours', () => {
    if (VERSION_SAUVEGARDE < 2) {
      // Simulation avec une version « courante » fictive : la migration v0 → v1 plante.
      const st = new Memoire();
      st.setItem(CLE, enveloppe(VERSION_SAUVEGARDE - 1, { plumes: 1 }));
      const bon = sauvegardeNeuve();
      bon.plumes = 64;
      st.setItem(CLE_SECOURS, emballer(bon));
      const c = charger(st, { [VERSION_SAUVEGARDE - 1]: () => { throw new Error('boum'); } });
      expect(c.diagnostic).toBe('secours');
      expect(c.sauvegarde.plumes).toBe(64);
    }
  });
});

describe('Sauvegarde : corruption', () => {
  const cas: Array<[string, string]> = [
    ['texte vide', ''],
    ['texte quelconque', 'bonjour'],
    ['nombre', '42'],
    ['null', 'null'],
    ['tableau', '[1,2,3]'],
    ['enveloppe sans données', '{"v":1,"somme":"x"}'],
    ['données non textuelles', '{"v":1,"somme":"x","donnees":{}}'],
    ['version non numérique', JSON.stringify({ v: '1', somme: somme('{}'), donnees: '{}' })],
    ['données qui ne sont pas un objet', JSON.stringify({ v: 1, somme: somme('[1]'), donnees: '[1]' })],
    ['données JSON cassées', JSON.stringify({ v: 1, somme: somme('{"a":'), donnees: '{"a":' })],
  ];
  for (const [nom, texte] of cas) {
    it(`repart d'une sauvegarde neuve : ${nom}`, () => {
      const st = new Memoire();
      st.setItem(CLE, texte);
      const c = charger(st);
      expect(c.diagnostic).toBe('corrompue');
      expect(c.sauvegarde).toMatchObject({ plumes: 30, niveaux: {} });
      expect(c.ecriturePermise).toBe(true);
    });
  }

  it('une sauvegarde tronquée (écriture interrompue) bascule sur le secours', () => {
    const st = new Memoire();
    const s = sauvegardeNeuve();
    s.niveaux.n1 = { etoiles: 2, meilleur: 800 };
    ecrire(st, s);
    s.niveaux.n2 = { etoiles: 1, meilleur: 300 };
    ecrire(st, s);
    st.setItem(CLE, st.getItem(CLE)!.slice(0, 40));
    const c = charger(st);
    expect(c.diagnostic).toBe('secours');
    expect(c.sauvegarde.niveaux.n1).toEqual({ etoiles: 2, meilleur: 800 });
  });

  it('une principale corrompue ne remplace jamais le bon secours à l\'écriture suivante', () => {
    const st = new Memoire();
    const s = sauvegardeNeuve();
    s.plumes = 50;
    ecrire(st, s);
    ecrire(st, s);
    st.setItem(CLE, 'abîmée');
    ecrire(st, s);
    expect(charger(st).diagnostic).toBe('ok');
    st.setItem(CLE, 'abîmée');
    expect(charger(st).sauvegarde.plumes).toBe(50);
  });

  it('un quota plein à l\'écriture renvoie faux sans planter', () => {
    const st = new Memoire();
    st.setItem = () => { throw new DOMException('quota', 'QuotaExceededError'); };
    expect(ecrire(st, sauvegardeNeuve())).toBe(false);
  });

  it('normalise des types totalement faux sans planter', () => {
    for (const brut of [null, 3, 'x', [], { niveaux: [], boosters: 'x', defi: 4, lexique: null, reglages: [] }]) {
      const s = normaliser(brut);
      expect(s.version).toBe(VERSION_SAUVEGARDE);
      expect(s.boosters).toEqual(sauvegardeNeuve().boosters);
    }
  });

  it('borne les listes et les nombres extrêmes', () => {
    const distincts = Array.from({ length: 7000 }, (_, k) => `MOT${String.fromCharCode(65 + (k % 26))}${String.fromCharCode(65 + Math.floor(k / 26) % 26)}${String.fromCharCode(65 + Math.floor(k / 676))}`);
    const s = normaliser({ plumes: 1e12, lexique: { distincts }, boosters: { melange: 5000, indice: NaN, joker: Infinity } });
    expect(s.plumes).toBe(999_999);
    expect(s.lexique.distincts.length).toBeLessThanOrEqual(6000);
    expect(s.boosters).toEqual({ melange: 999, indice: 3, joker: 1 });
  });

  it('un code de transfert abîmé ou étranger est refusé', () => {
    const code = exporterCode(sauvegardeNeuve());
    expect(importerCode(code.slice(0, -6))).toBeNull();
    expect(importerCode('')).toBeNull();
    expect(importerCode('KVB1-')).toBeNull();
    expect(importerCode(`  ${code}  `)).not.toBeNull();
    // Code d'une version future : refusé plutôt que mal interprété.
    const futur = `KVB1-${btoa(enveloppe(VERSION_SAUVEGARDE + 1, {}))}`;
    expect(importerCode(futur)).toBeNull();
  });

  it('un code de transfert conserve les mots accentués normalisés et les réglages', () => {
    const s = sauvegardeNeuve();
    s.lexique.distincts.push('COEUR', 'NOEL');
    s.reglages.animationsReduites = true;
    const r = importerCode(exporterCode(s))!;
    expect(r.lexique.distincts).toEqual(['COEUR', 'NOEL']);
    expect(r.reglages.animationsReduites).toBe(true);
  });
});
