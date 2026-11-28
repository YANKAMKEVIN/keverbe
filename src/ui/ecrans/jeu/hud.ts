import type { Chapitre } from '../../../core/chapitres';
import type { NiveauDef } from '../../../core/niveau';
import { libelleCourt, libelleObjectif } from '../../../core/objectifs';
import type { Partie } from '../../../core/partie';
import type { Booster } from '../../../core/progression';
import type { App } from '../../app';
import { ICONES, iconeObjectif } from '../../art';
import { boutonRond, compteurPlumes, majPlumes } from '../../commun';
import { formatNombre, h } from '../../dom';
import type { StatutSelection, VuePlateau } from '../../plateauVue';

/** En-tête, objectifs, score et aperçu du mot : tout l'affichage autour du plateau. */
export interface Hud {
  readonly elements: readonly HTMLElement[];
  readonly zoneScore: HTMLElement;
  readonly calque: HTMLElement;
  majHud(anime?: boolean): void;
  majBadges(racine: HTMLElement): void;
  majApercu(vue: VuePlateau, chemin: readonly number[]): StatutSelection;
  /** Affiche un mot et une information dans l'aperçu. */
  apercuTexte(mot: string | null, info: string, statut?: string): void;
  banniere(texte: string, classe?: string): void;
  flotter(texte: string, x: number, y: number, classe?: string): void;
}

export function titreJeu(def: NiveauDef, chapitre: Chapitre): HTMLElement {
  if (def.mode === 'campagne') return h('div.jeu-titre', {}, h('span.surtitre', {}, chapitre.nom), h('strong', {}, `Niveau ${def.numero}`));
  if (def.mode === 'quotidien') {
    return h('div.jeu-titre', {}, h('span.surtitre', {}, 'Défi du jour'), h('strong', {}, new Date().toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' })));
  }
  return h('div.jeu-titre', {}, h('span.surtitre', {}, 'Partie libre'), h('strong', {}, 'Sans limite'));
}

export function creerHud(app: App, def: NiveauDef, partie: Partie, chapitre: Chapitre, surPause: () => void): Hud {
  const campagne = def.mode === 'campagne';
  const entete = h('header.jeu-entete', {}, boutonRond('pause', 'Pause', surPause), titreJeu(def, chapitre), compteurPlumes(app));

  /* Objectifs et coups */
  const puces = def.objectifs.map((o) => {
    const val = h('span.puce-val');
    const puce = h('div.puce', { title: libelleObjectif(o), 'data-type': o.type }, h('span.puce-ic', { html: iconeObjectif(o.type) }), h('span.puce-txt', {}, h('small', {}, libelleCourt(o)), val));
    return { puce, val };
  });
  const coupsVal = h('strong.coups-val');
  const coups = h('div.coups', { title: 'Mots restants' }, coupsVal, h('small', {}, 'mots'));
  const bandeau = h('div.bandeau', {}, h('div.puces', {}, ...puces.map((p) => p.puce)), coups);

  /* Score */
  const scoreVal = h('strong.score-val', {}, '0');
  const jauge = h('div.jauge-rempli');
  const jaugeBox = h('div.jauge', {}, jauge);
  const maxJauge = campagne ? def.etoiles[1] * 1.08 : 1;
  const reperes: HTMLElement[] = [];
  if (campagne) {
    for (const [k, seuil] of def.etoiles.entries()) {
      const r = h('span.repere', { style: `left:${((seuil / maxJauge) * 100).toFixed(1)}%`, html: ICONES.etoile, title: `${k + 2} étoiles : ${formatNombre(seuil)}` });
      reperes.push(r);
      jaugeBox.append(r);
    }
  }
  const note = def.mode === 'quotidien' ? 'Madame Virgule réfléchit…' : 'Meilleur : ' + formatNombre(app.sauvegarde.libre.meilleurScore);
  const zoneScore = h('div.zone-score', {}, h('div.score-ligne', {}, h('span', {}, 'Score'), scoreVal), campagne ? jaugeBox : h('div.score-note', {}, note));

  /* Aperçu du mot */
  const apercuMot = h('div.apercu-mot');
  const apercuInfo = h('div.apercu-info', {}, 'Glisse sur des lettres voisines');
  const apercu = h('div.apercu', { 'aria-live': 'polite' }, apercuMot, apercuInfo);

  const calque = h('div.calque-messages');

  function majHud(anime = false): void {
    def.objectifs.forEach((o, k) => {
      const v = partie.progres[k]!;
      const { puce, val } = puces[k]!;
      val.textContent = o.type === 'score' ? `${formatNombre(Math.min(partie.score, o.cible))} / ${formatNombre(o.cible)}` : `${v} / ${o.cible}`;
      const ok = v >= o.cible;
      if (ok && !puce.classList.contains('faite') && anime) {
        puce.classList.add('vient');
        app.audio.etoile(1);
      }
      puce.classList.toggle('faite', ok);
    });
    const r = partie.coupsRestants;
    coupsVal.textContent = Number.isFinite(r) ? String(Math.max(0, r)) : '∞';
    coups.classList.toggle('alerte', Number.isFinite(r) && r <= 3);
    scoreVal.textContent = formatNombre(partie.score);
    if (campagne) {
      jauge.style.width = `${Math.min(100, (partie.score / maxJauge) * 100).toFixed(1)}%`;
      def.etoiles.forEach((seuil, k) => reperes[k]!.classList.toggle('atteint', partie.score >= seuil));
    }
    if (anime) {
      scoreVal.classList.remove('pulse');
      void scoreVal.offsetWidth;
      scoreVal.classList.add('pulse');
    }
  }

  function majBadges(racine: HTMLElement): void {
    for (const el of racine.querySelectorAll<HTMLElement>('[data-bonus]')) {
      const n = app.sauvegarde.boosters[el.dataset.bonus as Booster];
      el.textContent = n > 0 ? String(n) : '+';
      el.classList.toggle('vide', n === 0);
    }
    majPlumes(app);
  }

  function apercuTexte(mot: string | null, info: string, statut?: string): void {
    if (mot !== null) apercuMot.textContent = mot;
    apercuInfo.textContent = info;
    if (statut !== undefined) apercu.dataset.statut = statut;
  }

  function majApercu(vue: VuePlateau, chemin: readonly number[]): StatutSelection {
    vue.effacerIndice();
    if (chemin.length === 0) {
      const n = partie.mots.length;
      apercuTexte('', def.mode === 'libre' || n > 0 ? `${n} mot${n > 1 ? 's' : ''} trouvé${n > 1 ? 's' : ''}` : 'Glisse sur des lettres voisines', '');
      vue.dessinerSelection('neutre');
      return 'neutre';
    }
    const ev = partie.evaluer(chemin);
    const statut: StatutSelection = ev.statut === 'valide' ? 'valide' : ev.statut === 'deja' ? 'deja' : 'neutre';
    const info = ev.statut === 'valide' ? `+${formatNombre(ev.points)}` : ev.statut === 'deja' ? 'déjà trouvé' : ev.statut === 'court' ? '' : '…';
    apercuTexte(ev.mot, info, ev.statut);
    vue.dessinerSelection(statut);
    return statut;
  }

  function banniere(texte: string, classe = ''): void {
    const b = h('div', { class: `banniere ${classe}`.trim() }, texte);
    calque.append(b);
    window.setTimeout(() => b.remove(), 1400 * Math.max(app.vitesse, 0.4));
  }

  function flotter(texte: string, x: number, y: number, classe = ''): void {
    const f = h('div', { class: `flottant ${classe}`.trim(), style: `left:${x}px;top:${y}px` }, texte);
    document.body.append(f);
    window.setTimeout(() => f.remove(), 1100);
  }

  return { elements: [entete, bandeau, zoneScore, apercu], zoneScore, calque, majHud, majBadges, majApercu, apercuTexte, banniere, flotter };
}
