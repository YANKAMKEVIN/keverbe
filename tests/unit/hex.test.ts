import { describe, expect, it } from 'vitest';
import { centre, index, sontVoisines, voisines } from '../../src/core/hex';

const d = { cols: 7, lignes: 7 };

describe('Grille hexagonale', () => {
  it('chaque case intérieure a 6 voisines', () => {
    expect(voisines(d, index(d, 3, 3))).toHaveLength(6);
    expect(voisines(d, index(d, 2, 3))).toHaveLength(6);
  });

  it('le voisinage est symétrique', () => {
    for (let i = 0; i < 49; i++) for (const j of voisines(d, i)) expect(voisines(d, j)).toContain(i);
  });

  it('les voisines sont à distance 1 hexagone (√3 rayons)', () => {
    for (let i = 0; i < 49; i++) {
      const a = centre(d, i);
      for (const j of voisines(d, i)) {
        const b = centre(d, j);
        expect(Math.hypot(a.x - b.x, a.y - b.y)).toBeCloseTo(Math.sqrt(3), 5);
      }
    }
  });

  it('les coins ont moins de voisines', () => {
    expect(voisines(d, index(d, 0, 0)).length).toBeLessThan(6);
    expect(sontVoisines(d, index(d, 0, 0), index(d, 6, 6))).toBe(false);
  });
});
