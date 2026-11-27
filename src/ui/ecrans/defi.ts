import { jouerJusquAuBout } from '../../core/bot';
import type { NiveauDef } from '../../core/niveau';
import { Partie } from '../../core/partie';
import { PROFIL_HUMAIN } from '../../core/profils';
import { serieActive } from '../../core/progression';
import { COUPS_DEFI, cleDuJour, defiDuJour } from '../../core/quotidien';
import type { App, Dicos, Ecran } from '../app';
import { ICONES, virgule } from '../art';
import { bouton, boutonRond, icone } from '../commun';
import { formatNombre, h } from '../dom';
import { nav } from '../navigation';

const cacheVirgule = new Map<string, number>();

/** Score de Madame Virgule (le joueur de référence) sur ce défi. */
export function jouerScoreVirgule(def: NiveauDef, dicos: Dicos): number {
  const deja = cacheVirgule.get(def.id);
  if (deja !== undefined) return deja;
  const p = new Partie(def, dicos.mots);
  jouerJusquAuBout(p, PROFIL_HUMAIN(dicos.courants), dicos.mots);
  cacheVirgule.set(def.id, p.score);
  return p.score;
}

function tempsRestant(): string {
  const maintenant = new Date();
  const demain = new Date(maintenant.getFullYear(), maintenant.getMonth(), maintenant.getDate() + 1);
  const ms = demain.getTime() - maintenant.getTime();
  const hh = Math.floor(ms / 3_600_000);
  const mm = Math.floor((ms % 3_600_000) / 60_000);
  return `${hh} h ${String(mm).padStart(2, '0')}`;
}

export function ecranDefi(app: App): Ecran {
  const cle = cleDuJour();
  const def = defiDuJour(cle);
  const resultat = app.sauvegarde.defi.scores[cle];
  const serie = serieActive(app.sauvegarde, cle);
  const virguleScore = app.dicos ? jouerScoreVirgule(def, app.dicos) : 0;

  const historique = h('div.histo');
  const jours = 7;
  for (let k = jours - 1; k >= 0; k--) {
    const d = new Date();
    d.setDate(d.getDate() - k);
    const c = cleDuJour(d);
    const r = app.sauvegarde.defi.scores[c];
    historique.append(h('div', { class: `histo-jour ${r ? `joue ${r.medaille ?? ''}` : ''}`.trim(), title: c },
      h('span', {}, d.toLocaleDateString('fr-FR', { weekday: 'narrow' })),
      h('i', {}),
    ));
  }

  const carte = h('section.carte-defi', {},
    h('div.defi-date', {}, icone('calendrier'), new Date().toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' })),
    h('h1', {}, 'Le défi du jour'),
    h('p.defi-regle', {}, `Un même plateau pour tout le monde. ${COUPS_DEFI} mots pour marquer le plus de points possible.`),
    h('div.defi-duel', {},
      h('div.duel-virgule', { html: virgule(resultat?.medaille === 'or' ? 'surprise' : 'calme') }),
      h('div.duel-texte', {},
        h('small', {}, 'Score de Madame Virgule'),
        h('strong', {}, formatNombre(virguleScore)),
        h('span', {}, 'Bats-la pour décrocher l\'or.'),
      ),
    ),
    resultat
      ? h('div.defi-resultat', {}, h('span', { class: `medaille ${resultat.medaille ?? 'aucune'}`, html: ICONES.medaille }), h('div', {}, h('small', {}, 'Ton score'), h('strong', {}, formatNombre(resultat.score))))
      : null,
    h('div.defi-serie', {}, h('span.flamme', { html: ICONES.flamme }), h('strong', {}, String(serie)), h('span', {}, `jour${serie > 1 ? 's' : ''} d'affilée`), historique),
    bouton(resultat ? "S'entraîner encore" : 'Relever le défi', () => nav.jeu(def), 'primaire grand', resultat ? 'rejouer' : 'suivant'),
    h('p.defi-prochain', {}, `Prochain défi dans ${tempsRestant()}`),
  );

  const racine = h('div.ecran.defi', {}, h('header.barre-haut', {}, boutonRond('retour', 'Retour', () => nav.titre()), h('span.barre-titre', {}, 'Défi du jour'), h('span')), carte);
  return { element: racine, fond: '#1a1438' };
}
