/**
 * Rapport de courbe de difficulté : deux robots (joueur de référence et débutant) jouent
 * les 120 niveaux tels qu'ils sont livrés ; les niveaux qui sortent de la courbe sont
 * listés dans docs/courbe-difficulte.md, pour décision. Aucun niveau n'est modifié.
 * Lancer : npm run courbe
 */
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { jouerJusquAuBout } from '../src/core/bot';
import { NOMBRE_NIVEAUX, niveau } from '../src/core/campagne';
import { CHAPITRES, NIVEAUX_PAR_CHAPITRE } from '../src/core/chapitres';
import { libelleCourt } from '../src/core/objectifs';
import { Partie } from '../src/core/partie';
import { PROFIL_HUMAIN } from '../src/core/profils';
import { trouverMots } from '../src/core/solveur';
import { type MesureNiveau, TENSION_ECHEC, analyser, tension } from './courbe-analyse';
import { chargerDicos } from './dicos-node';

/** Réglages modifiés par la première passe, en attente de validation par Kevin. */
const EN_ATTENTE = new Set([68, 110]);

const { mots, courants } = chargerDicos();
const reference = PROFIL_HUMAIN(courants);
const debutant = { vocabulaire: courants, longueurMax: 4 };

/** Mots nécessaires pour gagner avec une réserve large (80), ou null en cas d'échec. */
function besoin(n: number, profil: typeof reference): number | null {
  const p = new Partie({ ...niveau(n), coups: 80 }, mots);
  const b = jouerJusquAuBout(p, profil, mots);
  return p.etat === 'gagnee' ? b : null;
}

const debut = Date.now();
const mesures: MesureNiveau[] = [];
for (let n = 1; n <= NOMBRE_NIVEAUX; n++) {
  const def = niveau(n);
  const depart = new Partie(def, mots);
  const motsCourantsDepart = trouverMots(depart.plateau, courants).length;
  const finale = new Partie(def, mots);
  jouerJusquAuBout(finale, reference, mots);
  const etoiles = finale.etat !== 'gagnee' ? 0 : finale.score >= def.etoiles[1] ? 3 : finale.score >= def.etoiles[0] ? 2 : 1;
  mesures.push({ numero: n, chapitre: def.chapitre, coups: def.coups, besoinReference: besoin(n, reference), besoinDebutant: besoin(n, debutant), motsCourantsDepart, etoilesReference: etoiles });
  process.stdout.write(`\r${n}/${NOMBRE_NIVEAUX}`);
}
process.stdout.write('\n');

const { signaux, alertes } = analyser(mesures);
const signales = [...new Set([...signaux.map((s) => s.numero), ...alertes.map((a) => a.numero)])].sort((a, b) => a - b);
const pct = (x: number): string => (x >= TENSION_ECHEC ? 'échec' : `${Math.round(x * 100)} %`);
const nom = (n: number): string => {
  const c = CHAPITRES[mesures[n - 1]!.chapitre]!;
  return `n${n} (${c.nom}, ${((n - 1) % NIVEAUX_PAR_CHAPITRE) + 1}/15)${EN_ATTENTE.has(n) ? ' ⏳' : ''}`;
};
const formatMesure = (m: string, v: number): string => (m.startsWith('tension') ? pct(v) : `${Math.round(2 ** v - 1)}`);

const lignes: string[] = [];
lignes.push('# Courbe de difficulté de la campagne', '');
lignes.push(`_Rapport généré par \`npm run courbe\` (${new Date().toISOString().slice(0, 10)}). Aucun niveau n'a été modifié : ce document sert à décider._`, '');
lignes.push('## Méthode', '');
lignes.push('Deux robots jouent chacun des 120 niveaux tels qu\'ils sont livrés (plateau, objectifs et calibrage actuels) :', '');
lignes.push('- **joueur de référence** : vocabulaire courant, mots de 6 lettres au plus (celui qui a servi au calibrage) ;');
lignes.push('- **débutant** : vocabulaire courant, mots de 4 lettres au plus.', '');
lignes.push('Mesures par niveau :', '');
lignes.push('- **tension** = mots nécessaires pour gagner ÷ mots accordés (100 % = gagné au dernier mot ; « échec » = pas gagné même avec 80 mots) ;');
lignes.push('- **mots courants au départ** : mots du vocabulaire courant jouables sur le plateau de départ (choix offert au joueur).', '');
lignes.push('Chaque mesure est comparée à la **médiane des niveaux voisins du même atelier** (jusqu\'à 5 avant et 5 après), car chaque atelier a sa mécanique et sa propre montée. Un niveau est signalé quand son écart dépasse 2,5 fois l\'écart typique de la campagne (score robuste : médiane des écarts absolus). Des alertes absolues s\'ajoutent : robot de référence qui perd ou gagne avec moins de 2 mots de marge, moins de 8 mots courants au départ. Le débutant ne sert qu\'en comparaison : il ne peut pas réussir les objectifs « mots longs », ses échecs n\'ont de sens que là où ses voisins réussissent.', '');
lignes.push(`⏳ = réglage modifié par la première passe, en attente de validation (niveaux ${[...EN_ATTENTE].join(' et ')}).`, '');
lignes.push('## Synthèse', '');
const tRef = mesures.map((m) => tension(m.besoinReference, m.coups));
const tDeb = mesures.map((m) => tension(m.besoinDebutant, m.coups));
lignes.push(`- ${signales.length} niveau${signales.length > 1 ? 'x' : ''} à regarder sur ${NOMBRE_NIVEAUX} : ${signales.map((n) => `n${n}`).join(', ') || 'aucun'}.`);
lignes.push(`- Le joueur de référence gagne ${mesures.filter((m) => m.besoinReference !== null && m.besoinReference <= m.coups).length} niveaux sur ${NOMBRE_NIVEAUX} avec les mots accordés ; le débutant en gagne ${mesures.filter((m) => m.besoinDebutant !== null && m.besoinDebutant <= m.coups).length}.`);
lignes.push('- Tension moyenne par atelier (un échec compte pour 120 %) :');
for (const [k, c] of CHAPITRES.entries()) {
  const t = tRef.slice(k * NIVEAUX_PAR_CHAPITRE, (k + 1) * NIVEAUX_PAR_CHAPITRE);
  const d = tDeb.slice(k * NIVEAUX_PAR_CHAPITRE, (k + 1) * NIVEAUX_PAR_CHAPITRE);
  const moy = (xs: number[]): number => xs.reduce((s, x) => s + Math.min(x, 1.2), 0) / xs.length;
  lignes.push(`  - ${c.nom} : ${pct(moy(t))} (référence), ${pct(moy(d))} (débutant).`);
}
lignes.push('', '## Niveaux hors courbe', '');
if (signales.length === 0) lignes.push('Aucun.');
else {
  lignes.push('| Niveau | Constat | Valeur | Voisins (médiane) | Écart |', '|---|---|---|---|---|');
  for (const s of signaux) {
    const voulu = s.numero <= 5 && s.mesure === 'tension (référence)' && s.sens === 'plus facile' ? ' — voulu : le calibrage donne 4 mots de marge en plus aux 5 premiers niveaux' : '';
    lignes.push(`| ${nom(s.numero)} | ${s.mesure} : **${s.sens}** que ses voisins | ${formatMesure(s.mesure, s.valeur)} | ${formatMesure(s.mesure, s.attendu)} | ${s.z > 0 ? '+' : ''}${s.z.toFixed(1)}${voulu} |`);
  }
  if (alertes.length) {
    lignes.push('', '### Alertes absolues', '');
    for (const a of alertes) lignes.push(`- ${nom(a.numero)} : ${a.raison}.`);
  }
  lignes.push('', '### Pistes (à décider, rien n\'est appliqué)', '');
  lignes.push('- Plus dur que ses voisins : accorder quelques mots de plus, ou baisser une cible d\'objectif.');
  lignes.push('- Plus facile que ses voisins : c\'est parfois voulu (respiration après un niveau difficile) ; sinon, retirer des mots accordés.');
  lignes.push('- Peu de mots courants au départ : le plateau est déroutant pour un joueur occasionnel, même si le robot s\'en sort.');
  lignes.push('- Toute modification passe ensuite par `npm run calibrate` puis `npm run courbe` pour vérifier.');
}
lignes.push('', '## Tous les niveaux', '');
lignes.push('| Niveau | Objectifs | Mots accordés | Référence | Débutant | Mots courants au départ | Étoiles (référence) |', '|---|---|---|---|---|---|---|');
for (const m of mesures) {
  const obj = niveau(m.numero).objectifs.map(libelleCourt).join(' · ');
  const b = (x: number | null): string => (x === null ? 'échec' : `${x} mots (${pct(x / m.coups)})`);
  lignes.push(`| ${signales.includes(m.numero) ? '**' : ''}n${m.numero}${signales.includes(m.numero) ? '**' : ''}${EN_ATTENTE.has(m.numero) ? ' ⏳' : ''} | ${obj} | ${m.coups} | ${b(m.besoinReference)} | ${b(m.besoinDebutant)} | ${m.motsCourantsDepart} | ${'★'.repeat(m.etoilesReference)}${'☆'.repeat(3 - m.etoilesReference)} |`);
}
lignes.push('');
const sortie = fileURLToPath(new URL('../docs/courbe-difficulte.md', import.meta.url));
writeFileSync(sortie, lignes.join('\n'));
console.log(`${signales.length} niveau(x) hors courbe : ${signales.join(', ')}`);
console.log(`Rapport écrit dans docs/courbe-difficulte.md (${((Date.now() - debut) / 1000).toFixed(1)} s)`);
