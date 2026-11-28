import { describe, expect, it } from 'vitest';
import { nomMedaille, texteDePartage } from '../../src/core/partage';

describe('Partage du défi du jour', () => {
  const base = { date: new Date(2026, 10, 28), medaille: 'or' as const, score: 12345, mots: 12, meilleurMot: 'IMPRIMER', serie: 3 };

  it('résume médaille, score, mots, meilleur mot et série', () => {
    const t = texteDePartage(base);
    const lignes = t.split('\n');
    expect(lignes).toHaveLength(4);
    expect(lignes[0]).toBe('KEVERBE · Défi du 28/11/2026');
    expect(lignes[1]).toBe('🥇 12 345 points en 12 mots');
    expect(lignes[2]).toBe('Meilleur mot : IMPRIMER');
    expect(lignes[3]).toBe('Série : 3 jours 🔥');
  });

  it('accorde au singulier et gère l\'absence de médaille ou de mot', () => {
    const t = texteDePartage({ ...base, medaille: null, mots: 1, meilleurMot: null, serie: 1, score: 0 });
    expect(t).toContain('✒️ 0 points en 1 mot\n');
    expect(t).toContain('Meilleur mot : —');
    expect(t).toContain('Série : 1 jour 🔥');
  });

  it('nomme chaque médaille', () => {
    expect(nomMedaille('or')).toBe("Médaille d'or");
    expect(nomMedaille('argent')).toBe("Médaille d'argent");
    expect(nomMedaille('bronze')).toBe('Médaille de bronze');
    expect(nomMedaille(null)).toBe('Pas de médaille cette fois');
  });
});
