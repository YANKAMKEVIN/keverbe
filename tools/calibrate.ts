/**
 * Calibre les 120 niveaux : un bot « humain » (mots courants, 7 lettres max) joue
 * chaque niveau ; on en déduit le nombre de coups accordés et les seuils d'étoiles.
 * Sortie : src/data/calibrage.json (versionné). Lancer : npm run calibrate
 */
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { PROFIL_HUMAIN } from '../src/core/profils';
import { jouerJusquAuBout } from '../src/core/bot';
import { NOMBRE_NIVEAUX, niveauBrut } from '../src/core/campagne';
import { Partie } from '../src/core/partie';
import { chargerDicos } from './dicos-node';

const { mots, courants } = chargerDicos();
const profil = PROFIL_HUMAIN(courants);
const sortie: Record<string, { coups: number; etoiles: [number, number]; facteur?: number }> = {};
const arrondir = (x: number, pas = 50): number => Math.max(pas, Math.round(x / pas) * pas);

const debut = Date.now();
for (let n = 1; n <= NOMBRE_NIVEAUX; n++) {
  const t = (n - 1) / (NOMBRE_NIVEAUX - 1);
  // Un niveau trop court est rallongé en relevant ses cibles.
  const minimum = Math.round(5 + 5 * t);
  let facteur = 1;
  let brut = niveauBrut(n);
  let besoin = 0;
  for (let essaiN = 0; essaiN < 6; essaiN++) {
    const f = essaiN === 0 ? 1 : Math.round(facteur * 1.3 * 100) / 100;
    const candidat = niveauBrut(n, f);
    const essai = new Partie({ ...candidat, coups: 80 }, mots);
    const b = jouerJusquAuBout(essai, profil, mots);
    if (essai.etat !== 'gagnee') {
      if (essaiN === 0) throw new Error(`Niveau ${n} : le bot n'y arrive pas (${b} coups)`);
      break;
    }
    facteur = f;
    brut = candidat;
    besoin = b;
    if (besoin >= minimum || n <= 3 || besoin > 24) break;
  }
  // Marge généreuse au début, plus serrée en fin de campagne.
  const marge = Math.max(2, Math.round(besoin * (0.55 - 0.3 * t)) + (n <= 5 ? 4 : 1));
  const coups = besoin + marge;
  const final = new Partie({ ...brut, coups }, mots);
  jouerJusquAuBout(final, profil, mots);
  if (final.etat !== 'gagnee') throw new Error(`Niveau ${n} : échec après calibrage`);
  const s = final.score;
  sortie[brut.id] = { coups, etoiles: [arrondir(s * 0.85), arrondir(s * 1.2)], ...(facteur !== 1 ? { facteur } : {}) };
  console.log(`n${n} besoin=${besoin} coups=${coups} f=${facteur} score=${s} obj=${brut.objectifs.map((o) => `${o.type}:${o.cible}`).join(',')}`);
}
writeFileSync(fileURLToPath(new URL('../src/data/calibrage.json', import.meta.url)), `${JSON.stringify(sortie, null, 1)}\n`);
console.log(`Calibrage terminé en ${((Date.now() - debut) / 1000).toFixed(1)} s`);
