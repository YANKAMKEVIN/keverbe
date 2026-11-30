import { describe, expect, it } from 'vitest';
import { pluriel } from '../../src/ui/dom';

describe('Pluriel des compteurs affichés', () => {
  it('0 et 1 restent au singulier, le pluriel commence à 2', () => {
    expect(pluriel(0, 'rime')).toBe('0 rime');
    expect(pluriel(1, 'étoile')).toBe('1 étoile');
    expect(pluriel(2, 'mot')).toBe('2 mots');
  });
  it('les grands nombres gardent l’espace des milliers', () => {
    expect(pluriel(1250, 'plume')).toMatch(/^1\s250 plumes$/);
  });
});
