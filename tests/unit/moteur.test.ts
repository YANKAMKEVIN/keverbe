import { describe, expect, it } from 'vitest';
import { FACES, VALEURS, VOYELLES, estFace, tirerFace } from '../../src/core/lettres';
import { type Objectif, libelleCourt, libelleObjectif } from '../../src/core/objectifs';
import { creerPlateau } from '../../src/core/plateau';
import { enregistrerDefi, enregistrerMots, verifierSucces } from '../../src/core/progression';
import { cleDuJour, ecartJours } from '../../src/core/quotidien';
import { creerRng, hacher, melanger } from '../../src/core/rng';
import { sauvegardeNeuve } from '../../src/core/sauvegarde';
import { pointsMot } from '../../src/core/score';

describe('Hasard déterministe', () => {
  it('une graine donne toujours la même suite, dans [0, 1)', () => {
    const a = creerRng(42);
    const b = creerRng(42);
    for (let k = 0; k < 1000; k++) {
      const x = a.next();
      expect(x).toBe(b.next());
      expect(x).toBeGreaterThanOrEqual(0);
      expect(x).toBeLessThan(1);
    }
    expect(creerRng(43).next()).not.toBe(creerRng(42).next());
  });

  it('int reste dans ses bornes et couvre toutes les valeurs', () => {
    const r = creerRng(7);
    const vus = new Set<number>();
    for (let k = 0; k < 2000; k++) {
      const v = r.int(6);
      expect(Number.isInteger(v) && v >= 0 && v < 6).toBe(true);
      vus.add(v);
    }
    expect(vus.size).toBe(6);
  });

  it('le mélange est une permutation reproductible', () => {
    const a = melanger([1, 2, 3, 4, 5, 6, 7, 8], creerRng(1));
    const b = melanger([1, 2, 3, 4, 5, 6, 7, 8], creerRng(1));
    expect(a).toEqual(b);
    expect([...a].sort()).toEqual([1, 2, 3, 4, 5, 6, 7, 8]);
  });

  it('le hachage des clés de défi est stable (le défi du jour ne change pas entre versions)', () => {
    expect(hacher('keverbe-defi-2026-11-28')).toBe(hacher('keverbe-defi-2026-11-28'));
    expect(hacher('')).toBe(0x811c9dc5);
    expect(hacher('a')).toBe(0xe40c292c);
  });
});

describe('Lettres', () => {
  it('chaque face a une valeur, et le Q n\'existe qu\'en QU', () => {
    for (const f of FACES) expect(VALEURS[f]).toBeGreaterThan(0);
    expect(estFace('QU')).toBe(true);
    expect(estFace('Q')).toBe(false);
    expect(estFace('É')).toBe(false);
  });

  it('le tirage compense le manque de voyelles', () => {
    const r = creerRng(9);
    const part = (ratio: number): number => {
      let v = 0;
      for (let k = 0; k < 4000; k++) if (VOYELLES.has(tirerFace(r.next(), r.next(), ratio))) v++;
      return v / 4000;
    };
    const pauvre = part(0);
    const riche = part(1);
    expect(pauvre).toBeGreaterThan(0.75);
    expect(riche).toBeLessThan(0.25);
    expect(part(0.42)).toBeGreaterThan(0.35);
    expect(part(0.42)).toBeLessThan(0.5);
  });
});

describe('Objectifs', () => {
  const tous: Objectif[] = [
    { type: 'score', cible: 1500 }, { type: 'or', cible: 1 }, { type: 'or', cible: 3 }, { type: 'encre', cible: 2 },
    { type: 'plomb', cible: 1 }, { type: 'cire', cible: 4 }, { type: 'long', cible: 2, longueur: 6 }, { type: 'rime', cible: 1 },
  ];

  it('chaque objectif a un libellé complet et un libellé court', () => {
    for (const o of tous) {
      expect(libelleObjectif(o).length).toBeGreaterThan(5);
      expect(libelleCourt(o).length).toBeGreaterThan(2);
    }
  });

  it('accorde singulier et pluriel', () => {
    expect(libelleObjectif({ type: 'or', cible: 1 })).toBe("Collecte 1 sceau d'or");
    expect(libelleObjectif({ type: 'or', cible: 3 })).toBe("Collecte 3 sceaux d'or");
    expect(libelleObjectif({ type: 'plomb', cible: 1 })).toBe('Fais descendre 1 plomb');
    expect(libelleObjectif({ type: 'long', cible: 2, longueur: 6 })).toBe('Forme 2 mots de 6 lettres ou plus');
    expect(libelleCourt({ type: 'long', cible: 2, longueur: 6 })).toBe('6+ lettres');
  });
});

describe('Score : barème', () => {
  it('le total est toujours un multiple de 5, la tuile QU vaut 5', () => {
    const p = creerPlateau({ cols: 3, lignes: 3, pOr: 0 }, creerRng(1));
    p.tuiles[0]!.face = 'QU';
    p.tuiles[1]!.face = 'I';
    p.tuiles[2]!.face = 'L';
    const d = pointsMot(p, [0, 1, 2], 'QUIL', null, 0);
    expect(d.base).toBe(7);
    expect(d.multiplicateur).toBe(2);
    expect(d.total).toBe(140);
    for (let serie = 0; serie < 6; serie++) expect(pointsMot(p, [0, 1, 2], 'QUIL', 'BIL', serie).total % 5).toBe(0);
  });

  it('une rime prolonge la série, un mot sans rime la remet à zéro', () => {
    const p = creerPlateau({ cols: 3, lignes: 3, pOr: 0 }, creerRng(2));
    for (const t of p.tuiles) if (t) t.face = 'A';
    const rime = pointsMot(p, [0, 1, 2], 'SER', 'MER', 2);
    expect(rime.rime).toBe(true);
    expect(rime.serieRimes).toBe(3);
    const pasRime = pointsMot(p, [0, 1, 2], 'SOL', 'MER', 2);
    expect(pasRime.serieRimes).toBe(0);
    expect(rime.total).toBeGreaterThan(pasRime.total);
  });
});

describe('Lexique et succès', () => {
  it('enregistre les mots joués, le plus long et le meilleur', () => {
    const s = sauvegardeNeuve();
    enregistrerMots(s, ['CHAT', 'IMPRIMER', 'CHAT'], 1, { mot: 'IMPRIMER', points: 1600 });
    expect(s.lexique.motsJoues).toBe(3);
    expect(s.lexique.distincts.filter((m) => m === 'CHAT')).toHaveLength(1);
    expect(s.lexique.plusLong).toBe('IMPRIMER');
    const ids = verifierSucces(s).map((x) => x.id);
    expect(ids).toEqual(expect.arrayContaining(['premier-mot', 'sept', 'gros-mot']));
    // Un succès n'est annoncé qu'une fois.
    expect(verifierSucces(s)).toEqual([]);
  });
});

describe('Défi du jour : calendrier', () => {
  it('les écarts de jours traversent mois, années et années bissextiles', () => {
    expect(ecartJours('2026-12-31', '2027-01-01')).toBe(1);
    expect(ecartJours('2028-02-28', '2028-03-01')).toBe(2);
    expect(ecartJours('2027-02-28', '2027-03-01')).toBe(1);
    expect(ecartJours('2026-11-28', '2026-11-28')).toBe(0);
  });

  it('le changement d\'heure ne casse ni la clé du jour ni la série', () => {
    expect(cleDuJour(new Date(2027, 2, 28, 1, 30))).toBe('2027-03-28');
    expect(cleDuJour(new Date(2027, 2, 28, 23, 59))).toBe('2027-03-28');
    const s = sauvegardeNeuve();
    enregistrerDefi(s, '2027-03-27', 100, null);
    expect(enregistrerDefi(s, '2027-03-28', 100, null).serie).toBe(2);
    enregistrerDefi(s, '2027-10-30', 100, null);
    expect(enregistrerDefi(s, '2027-10-31', 100, null).serie).toBe(2);
  });

  it('la série passe le Nouvel An', () => {
    const s = sauvegardeNeuve();
    enregistrerDefi(s, '2026-12-30', 100, null);
    enregistrerDefi(s, '2026-12-31', 100, null);
    expect(enregistrerDefi(s, '2027-01-01', 100, 'or').serie).toBe(3);
    expect(s.defi.meilleureSerie).toBe(3);
  });
});
