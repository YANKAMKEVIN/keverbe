import { NOMBRE_NIVEAUX, niveau } from '../../../core/campagne';
import { CHAPITRES, NIVEAUX_PAR_CHAPITRE } from '../../../core/chapitres';
import { phrasePerformance, raisonDefaite, titreVictoire } from '../../../core/eloges';
import { libelleObjectif } from '../../../core/objectifs';
import { nomMedaille, texteDePartage } from '../../../core/partage';
import { COUPS_ACHETES, PRIX, acheter, campagneTerminee, enregistrerDefi, enregistrerMots, enregistrerNiveau, etoilesTotales, niveauOuvert } from '../../../core/progression';
import { cleDuDefi, dateDeCle, medailleDefi } from '../../../core/quotidien';
import { ICONES, iconeObjectif, virgule } from '../../art';
import { bouton, dialogue, etoilesHtml, icone, modale, toast } from '../../commun';
import { attendre, formatNombre, h, pluriel } from '../../dom';
import { nav } from '../../navigation';
import type { ContexteJeu } from './contexte';

/** Fin de partie : enregistre les mots puis affiche le bilan adapté au mode. */
export async function terminer(ctx: ContexteJeu): Promise<void> {
  const { def, partie, vue, etat } = ctx;
  etat.fini = true;
  vue.verrou = true;
  enregistrerNouveauxMots(ctx);
  if (def.mode === 'quotidien') return terminerDefi(ctx);
  if (partie.etat === 'gagnee') return victoire(ctx);
  return defaite(ctx);
}

/**
 * Ajoute au lexique les mots joués depuis le dernier bilan seulement : après « +5 mots », la
 * partie se termine une seconde fois et les premiers mots ne doivent pas compter deux fois.
 */
function enregistrerNouveauxMots(ctx: ContexteJeu): void {
  const { app, partie, etat } = ctx;
  enregistrerMots(app.sauvegarde, partie.mots.slice(etat.motsEnregistres), partie.stats.rimes - etat.rimesEnregistrees, partie.stats.meilleurMot);
  etat.motsEnregistres = partie.mots.length;
  etat.rimesEnregistrees = partie.stats.rimes;
}

function etoilesSonores(ctx: ContexteJeu, n: number): void {
  for (let k = 0; k < n; k++) window.setTimeout(() => ctx.app.audio.etoile(k), (300 + k * 260) * ctx.app.vitesse);
}

async function victoire(ctx: ContexteJeu): Promise<void> {
  const { app, def, partie, hud, chapitre } = ctx;
  const coupsDavance = Number.isFinite(partie.coupsRestants) ? partie.coupsRestants : 0;
  app.audio.victoire();
  hud.banniere('Atelier en ordre !', 'victoire');
  app.fx.confettis([chapitre.accent, '#efe8d8', '#c9c7c0', '#c62828']);
  if (partie.bonusFinal > 0) {
    await attendre(700 * app.vitesse);
    hud.banniere(`Fin en beauté : +${formatNombre(partie.bonusFinal)}`, 'eloge');
    hud.majHud(true);
  }
  const etoiles = partie.etoiles();
  const bilan = enregistrerNiveau(app.sauvegarde, def.numero, etoiles, partie.score);
  app.sauver();
  await attendre(1100 * app.vitesse);
  const derniere = def.numero === NOMBRE_NIVEAUX;
  const finChapitre = def.numero % NIVEAUX_PAR_CHAPITRE === 0;
  const suivantOuvert = niveauOuvert(app.sauvegarde, def.numero + 1);
  const campagneFinie = derniere && campagneTerminee(app.sauvegarde);
  // Atelier fini sans assez d'étoiles pour le suivant : Madame Virgule parle avant le bilan
  // (elle s'affichait derrière la fenêtre et lui prenait le focus clavier).
  if (finChapitre && !suivantOuvert && !campagneFinie) await dialogue(app, [chapitre.fin], 'joie');
  // Le bilan arrive en file (une ligne toutes les 300 ms) : étoiles, score, exploit, gain, puis la
  // prochaine récompense en dernier. Les boutons sont là tout de suite : rien ne bloque la main.
  const prochainAtelier = CHAPITRES[def.chapitre + 1];
  const manque = prochainAtelier ? prochainAtelier.etoilesRequises - etoilesTotales(app.sauvegarde) : 0;
  const suite = campagneFinie ? 'Tous les ateliers sont en ordre !'
    : !finChapitre ? `Niveau ${def.numero + 1} ouvert`
    : prochainAtelier && manque > 0 ? `Encore ${pluriel(manque, 'étoile')} pour ouvrir ${prochainAtelier.nom}`
    : prochainAtelier ? `${prochainAtelier.nom} t'ouvre ses portes`
    : 'Dernier atelier terminé !';
  const corps = h('div.resultat.file', {},
    h('div.res-portrait', { html: virgule(etoiles === 3 ? 'surprise' : 'joie') }),
    etoilesHtml(etoiles, 3, 'grandes anime'),
    h('div.res-score', {}, h('small', {}, 'Score'), h('strong', {}, formatNombre(partie.score))),
    h('p.res-exploit', {}, phrasePerformance({ ...partie.stats, coupsRestants: coupsDavance })),
    h('div.res-details', {},
      bilan.record && !bilan.premiereVictoire ? h('p.record', {}, 'Nouveau record !') : null,
      h('p.gain', {}, icone('plume'), `+${pluriel(bilan.plumes, 'plume')}`),
    ),
    h('p.res-suite', {}, icone('etoile'), suite),
  );
  const fermer = modale(corps, { titre: titreVictoire(etoiles, def.numero, partie.score), classe: 'modale-resultat', fermable: false, tampon: 'Bon à tirer' });
  etoilesSonores(ctx, etoiles);
  const actions = h('div.actions');
  actions.append(bouton('Carte', () => {
    fermer();
    nav.carte(def.chapitre);
  }, 'secondaire', 'carte'), bouton('Rejouer', () => {
    fermer();
    nav.jeu(def);
  }, 'secondaire', 'rejouer'));
  if (campagneFinie) {
    actions.append(bouton('La suite…', async () => {
      fermer();
      await dialogue(app, [chapitre.fin], 'joie');
      nav.fin();
    }, 'primaire', 'suivant'));
  } else if (suivantOuvert) {
    actions.append(bouton('Suivant', async () => {
      fermer();
      if (finChapitre) {
        await dialogue(app, [chapitre.fin], 'joie');
        nav.carte(def.chapitre + 1);
      } else nav.jeu(niveau(def.numero + 1));
    }, 'primaire', 'suivant'));
  } else if (finChapitre) {
    const prochain = CHAPITRES[def.chapitre + 1];
    corps.append(h('p.note', {}, prochain ? `${prochain.nom} s'ouvre avec ${prochain.etoilesRequises} étoiles. Rejoue des niveaux pour en gagner !` : ''));
  }
  corps.append(actions);
}

async function defaite(ctx: ContexteJeu): Promise<void> {
  const { app, def, partie, vue, hud, etat, racine } = ctx;
  app.audio.defaite();
  app.sauver();
  await attendre(500 * app.vitesse);
  const ligne = (k: number): string => {
    const o = def.objectifs[k]!;
    return o.type === 'score' ? `${formatNombre(partie.score)}/${formatNombre(o.cible)}` : `${partie.progres[k]}/${o.cible}`;
  };
  const corps = h('div.resultat.defaite', {},
    h('div.res-portrait', { html: virgule('calme') }),
    h('p.res-raison', {}, raisonDefaite(def.objectifs, def.objectifs.map((o, k) => (o.type === 'score' ? partie.score : partie.progres[k] ?? 0)))),
    h('div.objectifs-liste', {}, ...def.objectifs.map((o, k) => h('p', { class: partie.progres[k]! >= o.cible ? 'fait' : '' }, h('span.puce-ic', { html: iconeObjectif(o.type) }), `${libelleObjectif(o)} — ${ligne(k)}`))),
  );
  const fermer = modale(corps, { titre: 'Presque !', classe: 'modale-resultat', fermable: false, tampon: 'À revoir' });
  const actions = h('div.actions');
  const peutAcheter = app.sauvegarde.plumes >= PRIX.coups;
  if (peutAcheter) {
    actions.append(bouton(`+${COUPS_ACHETES} mots · ${PRIX.coups}`, () => {
      if (!acheter(app.sauvegarde, 'coups')) return;
      app.sauver();
      partie.ajouterCoups(COUPS_ACHETES);
      etat.fini = false;
      vue.verrou = false;
      hud.majHud(true);
      hud.majBadges(racine);
      fermer();
    }, 'primaire', 'plume'));
  }
  actions.append(bouton('Réessayer', () => {
    fermer();
    nav.jeu(def);
  }, peutAcheter ? 'secondaire' : 'primaire', 'rejouer'), bouton('Carte', () => {
    fermer();
    nav.carte(def.chapitre);
  }, 'lien', 'carte'));
  corps.append(actions);
}

async function terminerDefi(ctx: ContexteJeu): Promise<void> {
  const { app, def, partie, etat, racine } = ctx;
  app.audio.victoire();
  app.fx.confettis(['#efe8d8', '#c9c7c0', '#c62828']);
  // Le plateau joué est celui du jour où la partie a commencé, même si elle finit après minuit.
  const cle = cleDuDefi(def);
  const sv = etat.scoreVirgule ?? (await app.scoreVirgule(def).catch(() => 0));
  const medaille = medailleDefi(partie.score, sv);
  const bilan = enregistrerDefi(app.sauvegarde, cle, partie.score, medaille);
  app.sauver();
  await attendre(800 * app.vitesse);
  const partage = texteDePartage({
    date: dateDeCle(cle), medaille, score: partie.score, mots: partie.mots.length, meilleurMot: partie.stats.meilleurMot?.mot ?? null, serie: bilan.serie,
  });
  const jours = `${bilan.serie} jour${bilan.serie > 1 ? 's' : ''}`;
  const corps = h('div.resultat', {},
    h('div', { class: `medaille-grande ${medaille ?? 'aucune'}`, html: ICONES.medaille }),
    h('p.nom-medaille', {}, nomMedaille(medaille)),
    h('div.res-duel', {},
      h('div', {}, h('small', {}, 'Toi'), h('strong', {}, formatNombre(partie.score))),
      h('div', {}, h('small', {}, 'Madame Virgule'), h('strong', {}, formatNombre(sv))),
    ),
    h('div.res-details', {},
      partie.stats.meilleurMot ? h('p', {}, 'Meilleur mot : ', h('b', {}, partie.stats.meilleurMot.mot)) : null,
      h('p', {}, icone('flamme'), `Série : ${jours}`),
      bilan.plumes ? h('p.gain', {}, icone('plume'), `+${pluriel(bilan.plumes, 'plume')}`) : h('p.note', {}, 'Entraînement : les plumes ne comptent qu\'au premier essai.'),
    ),
  );
  const fermer = modale(corps, { titre: 'Défi terminé', classe: 'modale-resultat', fermable: false, tampon: 'Épreuve du jour' });
  corps.append(h('div.actions', {},
    bouton('Partager', async () => {
      try {
        if (navigator.share) await navigator.share({ text: partage });
        else {
          await navigator.clipboard.writeText(partage);
          toast('Résultat copié !');
        }
      } catch {
        /* partage annulé */
      }
    }, 'secondaire', 'partager'),
    bouton('Accueil', () => {
      fermer();
      nav.titre();
    }, 'primaire'),
  ));
  racine.dataset.partage = partage;
}

/** Fin volontaire de la partie libre (depuis le menu pause). */
export async function terminerLibre(ctx: ContexteJeu): Promise<void> {
  const { app, partie, etat } = ctx;
  etat.fini = true;
  enregistrerNouveauxMots(ctx);
  const record = partie.score > app.sauvegarde.libre.meilleurScore;
  app.sauvegarde.libre.meilleurScore = Math.max(app.sauvegarde.libre.meilleurScore, partie.score);
  app.sauver();
  const corps = h('div.resultat', {},
    h('div.res-score', {}, h('small', {}, 'Score'), h('strong', {}, formatNombre(partie.score))),
    h('p', {}, `${pluriel(partie.mots.length, 'mot')}, dont ${pluriel(partie.stats.rimes, 'rime')}.`),
    record ? h('p.record', {}, 'Nouveau record !') : null,
  );
  const fermer = modale(corps, { titre: 'Partie libre', classe: 'modale-resultat', fermable: false });
  corps.append(h('div.actions', {}, bouton('Accueil', () => {
    fermer();
    nav.titre();
  }, 'primaire')));
}
