import { choisirCoup } from '../../core/bot';
import { CHAPITRES, NIVEAUX_PAR_CHAPITRE } from '../../core/chapitres';
import type { NiveauDef } from '../../core/niveau';
import { Partie } from '../../core/partie';
import { PROFIL_HUMAIN } from '../../core/profils';
import type { App, Ecran } from '../app';
import { dialogue } from '../commun';
import { formatNombre, h } from '../dom';
import { VuePlateau } from '../plateauVue';
import { barreBonus, choisirJoker } from './jeu/bonus';
import { installerClavier } from './jeu/clavier';
import type { ContexteJeu, EtatJeu } from './jeu/contexte';
import { soumettre } from './jeu/coup';
import { terminer, terminerLibre } from './jeu/fin';
import { creerHud } from './jeu/hud';
import { ouvrirPause } from './jeu/pause';
import { Tutoriel } from './jeu/tutoriel';
import { isNative } from '../../native/natif';

/** Écran de jeu : assemble l'affichage, le plateau, les bonus, le clavier et la fin de partie. */
export function ecranJeu(app: App, def: NiveauDef): Ecran {
  const dicos = app.dicos!;
  const partie = new Partie(def, dicos.mots);
  const chapitre = CHAPITRES[def.chapitre]!;
  const campagne = def.mode === 'campagne';
  const racine = h('div.ecran.jeu', { 'data-mode': def.mode, style: `--accent:${campagne ? chapitre.accent : '#e8b44c'}` });
  const etat: EtatJeu = { fini: false, occupe: false, scoreVirgule: null, motsEnregistres: 0, rimesEnregistrees: 0 };

  const hud = creerHud(app, def, partie, chapitre, () => ouvrirPause(ctx, () => terminerLibre(ctx)));
  const zonePlateau = h('div.zone-plateau', {}, hud.calque);
  const vue = new VuePlateau(zonePlateau, partie.plateau, {
    vitesse: app.vitesse,
    onChange: (c) => hud.majApercu(vue, c),
    onSoumettre: (c) => jouer(c),
    onSelectionTuile: (rang) => {
      app.audio.selection(rang);
      app.vibrer(6);
    },
    onDesigner: (idx) => choisirJoker(ctx, idx),
  });
  const ctx: ContexteJeu = { app, def, dicos, partie, chapitre, campagne, racine, hud, vue, etat };
  const tutoriel = new Tutoriel(ctx);
  const jouer = (c: readonly number[]): void => void soumettre(ctx, c, () => terminer(ctx), () => tutoriel.finir());

  racine.append(...hud.elements, zonePlateau, barreBonus(ctx));
  const retirerClavier = installerClavier(ctx, jouer, (idx) => choisirJoker(ctx, idx));

  /* ---------- Démarrage ---------- */
  hud.majHud();
  hud.majBadges(racine);
  hud.majApercu(vue, []);

  const demarrer = async (): Promise<void> => {
    const cleIntro = `intro-${def.chapitre}`;
    // Premier niveau jamais joué : aucune parole avant le premier geste, la main montre un mot.
    // Madame Virgule raconte l'atelier à l'arrivée sur la carte (voir ecranCarte).
    const premierPas = campagne && def.numero === 1 && !app.sauvegarde.vus.includes('tuto');
    // L'histoire du premier atelier se raconte sur la carte, jamais par-dessus le niveau 1.
    if (campagne && def.chapitre > 0 && (def.numero - 1) % NIVEAUX_PAR_CHAPITRE === 0 && !app.sauvegarde.vus.includes(cleIntro)) {
      app.sauvegarde.vus.push(cleIntro);
      app.sauver();
      await dialogue(app, chapitre.intro, 'joie');
    }
    if (premierPas) {
      app.sauvegarde.vus.push('tuto');
      app.sauver();
      void tutoriel.montrer();
    }
    if (def.mode === 'quotidien') {
      void app.scoreVirgule(def).then((sv) => {
        etat.scoreVirgule = sv;
        const note = hud.zoneScore.querySelector('.score-note');
        if (note) note.textContent = `Madame Virgule : ${formatNombre(sv)}`;
      }, () => {});
    }
  };
  window.setTimeout(() => void demarrer(), 50);

  // Crochets pour le robot de test de bout en bout (et le parcours au doigt de l'appli Android).
  if (app.modeRobot || isNative()) {
    (window as unknown as Record<string, unknown>).__keverbe = {
      partie,
      occupe: () => etat.occupe,
      fini: () => etat.fini,
      indice: () => choisirCoup(partie, PROFIL_HUMAIN(dicos.courants), dicos.mots)?.chemin ?? null,
      ecran: (i: number) => vue.positionEcran(i),
    };
  }

  return {
    element: racine,
    fond: campagne ? chapitre.fond : '#101a33',
    quitter: () => {
      retirerClavier();
      tutoriel.finir();
      for (const f of document.querySelectorAll('.flottant')) f.remove();
    },
  };
}
