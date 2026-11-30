import { choisirCoup } from '../../../core/bot';
import { FACES, type Face } from '../../../core/lettres';
import { lettresDeTouche } from '../../../core/saisie';
import { PROFIL_HUMAIN } from '../../../core/profils';
import { type Booster, PRIX, acheter, utiliserBooster } from '../../../core/progression';
import { ICONES } from '../../art';
import { bouton, icone, modale, toast } from '../../commun';
import { h } from '../../dom';
import { type ContexteJeu, occuper } from './contexte';

const NOMS: Record<Booster, string> = { melange: 'Mélanger', indice: 'Indice', joker: 'Joker' };
const DESCRIPTIONS: Record<Booster, string> = {
  melange: 'Redistribue toutes les lettres libres du plateau.',
  indice: 'Madame Virgule te souffle un mot utile pour tes objectifs.',
  joker: 'Change une lettre du plateau en celle de ton choix.',
};

/** Barre des bonus (mélanger, indice, joker) et achats associés. */
export function barreBonus(ctx: ContexteJeu): HTMLElement {
  const btn = (b: Booster, ic: keyof typeof ICONES): HTMLButtonElement => {
    const badge = h('span.badge', { 'data-bonus': b });
    const el = h('button.bonus', { type: 'button', 'aria-label': NOMS[b], title: NOMS[b] }, icone(ic), h('span.bonus-nom', {}, NOMS[b]), badge);
    el.addEventListener('click', () => void utiliser(ctx, b));
    return el;
  };
  return h('nav.barre-bonus', {}, btn('melange', 'melange'), btn('indice', 'indice'), btn('joker', 'joker'));
}

async function utiliser(ctx: ContexteJeu, b: Booster): Promise<void> {
  const { app, partie, vue, hud, etat, racine, dicos } = ctx;
  if (etat.occupe || etat.fini) return;
  app.audio.clic();
  if (app.sauvegarde.boosters[b] <= 0) {
    proposerAchat(ctx, b);
    return;
  }
  if (b === 'melange') {
    utiliserBooster(app.sauvegarde, b);
    app.sauver();
    occuper(ctx, true);
    vue.effacerSelection();
    await vue.animerDeplacements(partie.melanger());
    occuper(ctx, false);
  } else if (b === 'indice') {
    const coup = choisirCoup(partie, PROFIL_HUMAIN(dicos.courants), dicos.mots);
    if (!coup) {
      toast('Aucun indice : essaie de mélanger');
      return;
    }
    utiliserBooster(app.sauvegarde, b);
    app.sauver();
    vue.effacerSelection();
    vue.montrerIndice(coup.chemin);
    hud.apercuTexte(null, `Un mot de ${coup.mot.length} lettres se cache ici`);
  } else {
    vue.modeDesignation = !vue.modeDesignation;
    racine.classList.toggle('designation', vue.modeDesignation);
    const auClavier = window.matchMedia?.('(hover: hover) and (pointer: fine)').matches ?? false;
    hud.apercuTexte(null, vue.modeDesignation ? (auClavier ? 'Touche la lettre à changer (ou tape-la puis Entrée)' : 'Touche la lettre à changer') : '');
  }
  hud.majBadges(racine);
}

/** Joker : choisit la nouvelle lettre d'une case désignée. */
export function choisirJoker(ctx: ContexteJeu, idx: number): void {
  const { app, partie, vue, hud, racine } = ctx;
  const t = partie.plateau.tuiles[idx];
  if (!t || t.type !== 'lettre' || t.cire > 0) {
    toast('Choisis une lettre libre');
    return;
  }
  vue.modeDesignation = false;
  racine.classList.remove('designation');
  const grille = h('div.choix-lettres');
  const fermer = modale(h('div', {}, h('p.aide', {}, `Remplacer « ${t.face === 'QU' ? 'Qu' : t.face} » par :`), grille), { titre: 'Joker', classe: 'modale-joker' });
  // Au clavier : taper une lettre la choisit directement (Q donne « Qu »).
  grille.addEventListener('keydown', (e) => {
    const l = lettresDeTouche(e.key);
    if (!l) return;
    const face = l === 'Q' ? 'QU' : l;
    const cible = [...grille.querySelectorAll<HTMLButtonElement>('.choix-lettre')].find((b) => b.dataset.face === face);
    if (cible) {
      e.preventDefault();
      cible.click();
    }
  });
  for (const f of FACES) {
    const b = h('button.choix-lettre', { type: 'button', 'data-face': f }, f === 'QU' ? 'Qu' : f);
    b.addEventListener('click', () => {
      if (!utiliserBooster(app.sauvegarde, 'joker')) return;
      partie.changerLettre(idx, f as Face);
      vue.rafraichir(t.id);
      app.audio.special();
      app.sauver();
      hud.majBadges(racine);
      fermer();
    });
    grille.append(b);
  }
}

function proposerAchat(ctx: ContexteJeu, b: Booster): void {
  const { app, hud, racine } = ctx;
  const corps = h('div.achat', {}, h('div.achat-ic', { html: ICONES[b] }), h('p', {}, DESCRIPTIONS[b]));
  const fermer = modale(corps, { titre: NOMS[b] });
  const peut = app.sauvegarde.plumes >= PRIX[b];
  corps.append(h('div.actions', {}, bouton(`Acheter · ${PRIX[b]}`, () => {
    if (acheter(app.sauvegarde, b)) {
      app.sauver();
      hud.majBadges(racine);
      fermer();
      toast(`${NOMS[b]} ajouté`);
    }
  }, peut ? 'primaire' : 'primaire desactive', 'plume')));
  if (!peut) corps.append(h('p.note', {}, `Il te faut ${PRIX[b]} plumes. Gagne-en en terminant des niveaux et le défi du jour.`));
}
