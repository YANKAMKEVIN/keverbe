import { libelleObjectif } from '../../../core/objectifs';
import { enregistrerMots } from '../../../core/progression';
import type { ICONES } from '../../art';
import { iconeObjectif } from '../../art';
import { bouton, modale } from '../../commun';
import { h } from '../../dom';
import { nav } from '../../navigation';
import type { ContexteJeu } from './contexte';

/** Garde les mots d'une partie abandonnée dans le lexique. */
function garderMots(ctx: ContexteJeu): void {
  const { app, partie } = ctx;
  if (partie.mots.length) enregistrerMots(app.sauvegarde, partie.mots, partie.stats.rimes, partie.stats.meilleurMot);
  app.sauver();
}

/** Menu pause : objectifs, reprendre, recommencer / terminer, son, retour. */
export function ouvrirPause(ctx: ContexteJeu, terminerLibre: () => Promise<void>): void {
  const { app, def, campagne } = ctx;
  app.audio.clic();
  const r = app.sauvegarde.reglages;
  const corps = h('div.menu-pause');
  const fermer = modale(corps, { titre: 'Pause' });
  const bascule = (lib: string, cle: 'son' | 'musique', ic: keyof typeof ICONES): HTMLButtonElement =>
    bouton(`${lib} : ${r[cle] ? 'oui' : 'non'}`, () => {
      r[cle] = !r[cle];
      app.appliquerReglages();
      app.sauver();
      fermer();
      ouvrirPause(ctx, terminerLibre);
    }, 'secondaire', ic);
  corps.append(
    h('div.objectifs-liste', {}, ...def.objectifs.map((o) => h('p', {}, h('span.puce-ic', { html: iconeObjectif(o.type) }), libelleObjectif(o)))),
    bouton('Reprendre', () => fermer(), 'primaire'),
    def.mode !== 'libre'
      ? bouton('Recommencer', () => {
        fermer();
        garderMots(ctx);
        nav.jeu(def);
      }, 'secondaire', 'rejouer')
      : bouton('Terminer la partie', () => {
        fermer();
        void terminerLibre();
      }, 'secondaire', 'coche'),
    h('div.ligne-boutons', {}, bascule('Son', 'son', 'son'), bascule('Musique', 'musique', 'musique')),
    bouton(campagne ? 'Retour à la carte' : "Retour à l'accueil", () => {
      fermer();
      garderMots(ctx);
      if (campagne) nav.carte(def.chapitre);
      else nav.titre();
    }, 'lien', 'carte'),
  );
}
