/**
 * Parcours complet automatisé : un joueur-robot au vocabulaire courant joue les
 * 120 niveaux dans l'ordre, en respectant les règles de déblocage et la sauvegarde.
 */
import { describe, expect, it } from 'vitest';
import { jouerJusquAuBout } from '../../src/core/bot';
import { NOMBRE_NIVEAUX, niveau } from '../../src/core/campagne';
import { Partie } from '../../src/core/partie';
import { PROFIL_HUMAIN } from '../../src/core/profils';
import {
  campagneTerminee, chapitreOuvert, enregistrerMots, enregistrerNiveau, etoilesTotales, niveauCourant, niveauOuvert, verifierSucces,
} from '../../src/core/progression';
import { charger, ecrire, sauvegardeNeuve } from '../../src/core/sauvegarde';
import { dicos } from './aide';

class Memoire {
  private m = new Map<string, string>();
  getItem(k: string) { return this.m.get(k) ?? null; }
  setItem(k: string, v: string) { this.m.set(k, v); }
  removeItem(k: string) { this.m.delete(k); }
}

describe('Parcours complet de la campagne', () => {
  it('le robot termine les 120 niveaux, ateliers débloqués au fil des étoiles', () => {
    const { mots, courants } = dicos();
    const profil = PROFIL_HUMAIN(courants);
    const stock = new Memoire();
    let s = sauvegardeNeuve();
    const repartition = [0, 0, 0, 0];
    for (let n = 1; n <= NOMBRE_NIVEAUX; n++) {
      expect(niveauCourant(s), `niveau courant avant ${n}`).toBe(n);
      expect(niveauOuvert(s, n), `niveau ${n} ouvert`).toBe(true);
      const p = new Partie(niveau(n), mots);
      jouerJusquAuBout(p, profil, mots);
      expect(p.etat, `niveau ${n}`).toBe('gagnee');
      const e = p.etoiles();
      repartition[e] = (repartition[e] ?? 0) + 1;
      enregistrerNiveau(s, n, e, p.score);
      enregistrerMots(s, p.mots, p.stats.rimes, p.stats.meilleurMot);
      verifierSucces(s);
      // Sauvegarde / rechargement à chaque niveau, comme dans le jeu.
      ecrire(stock, s);
      const c = charger(stock);
      expect(c.diagnostic).toBe('ok');
      s = c.sauvegarde;
    }
    expect(campagneTerminee(s)).toBe(true);
    for (let c = 0; c < 8; c++) expect(chapitreOuvert(s, c)).toBe(true);
    expect(etoilesTotales(s)).toBeGreaterThanOrEqual(200);
    expect(s.medailles).toContain('campagne');
    // Le robot n'est pas parfait : il ne fait pas 3 étoiles partout.
    expect(repartition[3] ?? 0).toBeLessThan(NOMBRE_NIVEAUX);
    expect((repartition[1] ?? 0) + (repartition[2] ?? 0)).toBeGreaterThan(0);
  });
});
