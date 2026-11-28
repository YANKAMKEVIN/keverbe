/**
 * Budget de poids du site construit (dist/), mesuré compressé (gzip) comme sur le réseau.
 * Échoue si un morceau dépasse son plafond : le démarrage sur téléphone reste rapide.
 */
import { readdirSync, readFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';

const DOSSIER = new URL('../dist/assets/', import.meta.url);
/** Plafonds en kilo-octets compressés (marge d'environ 30 % sur l'existant). */
const PLAFONDS = [
  { motif: /^index-.*\.js$/, nom: 'code du jeu (chargé au démarrage)', ko: 50 },
  { motif: /^index-.*\.css$/, nom: 'styles', ko: 12 },
  { motif: /^dico\.worker-.*\.js$/, nom: 'worker du dictionnaire (dictionnaires complet et courant)', ko: 175 },
  { motif: /^mots-.*\.js$/, nom: 'dictionnaire complet (repli sans worker)', ko: 130 },
  { motif: /^courants-.*\.js$/, nom: 'mots courants (indices, robot)', ko: 37 },
];

const fichiers = readdirSync(DOSSIER);
let echecs = 0;
for (const p of PLAFONDS) {
  const trouves = fichiers.filter((f) => p.motif.test(f));
  if (trouves.length === 0) {
    console.error(`✗ ${p.nom} : aucun fichier ${p.motif}`);
    echecs++;
    continue;
  }
  for (const f of trouves) {
    const ko = gzipSync(readFileSync(new URL(f, DOSSIER))).length / 1024;
    const ok = ko <= p.ko;
    if (!ok) echecs++;
    console.log(`${ok ? '✓' : '✗'} ${p.nom} : ${ko.toFixed(1)} Ko (plafond ${p.ko} Ko)`);
  }
}
process.exit(echecs ? 1 : 0);
