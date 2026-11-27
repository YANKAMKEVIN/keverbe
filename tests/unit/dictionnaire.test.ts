import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { Dictionnaire } from '../../src/core/dictionnaire';
import { dicos } from './aide';

describe('Dictionnaire', () => {
  it('décode le codage par préfixe', () => {
    expect(Dictionnaire.decoder('0ABC2D3E0B')).toEqual(['ABC', 'ABD', 'ABDE', 'B']);
  });

  it('construit un trie à partir de mots', () => {
    const d = Dictionnaire.depuisMots(['chat', 'chaton', 'chien', 'chat']);
    expect(d.taille).toBe(3);
    expect(d.contient('CHAT')).toBe(true);
    expect(d.contient('CHATO')).toBe(false);
    expect(d.estPrefixe('CHATO')).toBe(true);
    expect(d.estPrefixe('CHO')).toBe(false);
  });

  it('contient le vocabulaire français courant (accents retirés)', () => {
    const { mots } = dicos();
    expect(mots.taille).toBeGreaterThan(150_000);
    for (const m of ['MAISON', 'ECOLE', 'COEUR', 'ETRE', 'FORET', 'NOEL', 'QUAI', 'CHANTIONS', 'ZEBRE', 'ARBRE', 'SALOPETTE', 'PISSENLIT']) {
      expect(mots.contient(m), m).toBe(true);
    }
    for (const m of ['XQZT', 'MAISONN', 'KEVERBE', 'AB', 'PUTAIN', 'SALOPE']) expect(mots.contient(m), m).toBe(false);
  });

  it('les mots courants sont tous des mots jouables', () => {
    const { mots } = dicos();
    const code = Dictionnaire.decoder(readFileSync('src/data/courants.txt', 'ascii'));
    expect(code.length).toBeGreaterThan(15_000);
    for (const m of code.filter((_, i) => i % 50 === 0)) expect(mots.contient(m), m).toBe(true);
  });

  it('exclut les grossièretés et les Q sans U', () => {
    const { mots } = dicos();
    expect(mots.contient('MERDE')).toBe(false);
    expect(mots.contient('COQ')).toBe(false);
  });
});
