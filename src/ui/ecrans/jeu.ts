import { choisirCoup } from '../../core/bot';
import { NOMBRE_NIVEAUX, niveau } from '../../core/campagne';
import { CHAPITRES, NIVEAUX_PAR_CHAPITRE } from '../../core/chapitres';
import { FACES, type Face } from '../../core/lettres';
import type { NiveauDef } from '../../core/niveau';
import { libelleCourt, libelleObjectif } from '../../core/objectifs';
import { Partie, type ResultatCoup } from '../../core/partie';
import { PROFIL_HUMAIN } from '../../core/profils';
import {
  type Booster, COUPS_ACHETES, PRIX, acheter, campagneTerminee, enregistrerDefi, enregistrerMots, enregistrerNiveau, niveauOuvert, serieActive, utiliserBooster,
} from '../../core/progression';
import { cleDuJour, medailleDefi } from '../../core/quotidien';
import { cheminPour } from '../../core/solveur';
import type { App, Ecran } from '../app';
import { ICONES, iconeObjectif } from '../art';
import { bouton, boutonRond, compteurPlumes, dialogue, etoilesHtml, icone, majPlumes, modale, toast } from '../commun';
import { attendre, formatNombre, h } from '../dom';
import { nav } from '../navigation';
import { type StatutSelection, VuePlateau } from '../plateauVue';
import { jouerScoreVirgule } from './defi';

const MESSAGES_REFUS: Record<string, string> = {
  court: 'Trois lettres au moins',
  inconnu: "Ce mot n'est pas dans le dictionnaire",
  deja: 'Déjà trouvé dans cette partie',
  chemin: 'Lettres non reliées',
};

function eloge(longueur: number): string | null {
  if (longueur >= 9) return 'Monumental !';
  if (longueur >= 8) return 'Magistral !';
  if (longueur >= 7) return 'Superbe !';
  if (longueur >= 6) return 'Très beau !';
  return null;
}

export function ecranJeu(app: App, def: NiveauDef): Ecran {
  const dicos = app.dicos!;
  const partie = new Partie(def, dicos.mots);
  const chapitre = CHAPITRES[def.chapitre]!;
  const campagne = def.mode === 'campagne';
  const racine = h('div.ecran.jeu', { 'data-mode': def.mode, style: `--accent:${campagne ? chapitre.accent : '#e8b44c'}` });
  let fini = false;
  let occupe = false;
  let scoreVirgule: number | null = null;

  /* ---------- En-tête ---------- */
  const titre = campagne
    ? h('div.jeu-titre', {}, h('span.surtitre', {}, chapitre.nom), h('strong', {}, `Niveau ${def.numero}`))
    : def.mode === 'quotidien'
      ? h('div.jeu-titre', {}, h('span.surtitre', {}, 'Défi du jour'), h('strong', {}, new Date().toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' })))
      : h('div.jeu-titre', {}, h('span.surtitre', {}, 'Partie libre'), h('strong', {}, 'Sans limite'));
  const entete = h('header.jeu-entete', {}, boutonRond('pause', 'Pause', () => pause()), titre, compteurPlumes(app));

  /* ---------- Objectifs et coups ---------- */
  const puces = def.objectifs.map((o) => {
    const val = h('span.puce-val');
    const puce = h('div.puce', { title: libelleObjectif(o), 'data-type': o.type }, h('span.puce-ic', { html: iconeObjectif(o.type) }), h('span.puce-txt', {}, h('small', {}, libelleCourt(o)), val));
    return { puce, val };
  });
  const coupsVal = h('strong.coups-val');
  const coups = h('div.coups', { title: 'Mots restants' }, coupsVal, h('small', {}, 'mots'));
  const bandeau = h('div.bandeau', {}, h('div.puces', {}, ...puces.map((p) => p.puce)), coups);

  /* ---------- Score ---------- */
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
  const zoneScore = h('div.zone-score', {}, h('div.score-ligne', {}, h('span', {}, 'Score'), scoreVal), campagne ? jaugeBox : h('div.score-note', {}, def.mode === 'quotidien' ? 'Madame Virgule réfléchit…' : 'Meilleur : ' + formatNombre(app.sauvegarde.libre.meilleurScore)));

  /* ---------- Aperçu du mot ---------- */
  const apercuMot = h('div.apercu-mot');
  const apercuInfo = h('div.apercu-info', {}, 'Glisse sur des lettres voisines');
  const apercu = h('div.apercu', { 'aria-live': 'polite' }, apercuMot, apercuInfo);

  /* ---------- Plateau ---------- */
  const zonePlateau = h('div.zone-plateau');
  const calque = h('div.calque-messages');
  zonePlateau.append(calque);

  const vue = new VuePlateau(zonePlateau, partie.plateau, {
    vitesse: app.vitesse,
    onChange: (c) => majApercu(c),
    onSoumettre: (c) => void soumettre(c),
    onSelectionTuile: (rang) => {
      app.audio.selection(rang);
      app.vibrer(6);
    },
    onDesigner: (idx) => choisirJoker(idx),
  });

  /* ---------- Bonus ---------- */
  const btnBonus = (b: Booster, nom: string, ic: keyof typeof ICONES): HTMLButtonElement => {
    const badge = h('span.badge', { 'data-bonus': b });
    const btn = h('button.bonus', { type: 'button', 'aria-label': nom, title: nom }, icone(ic), h('span.bonus-nom', {}, nom), badge);
    btn.addEventListener('click', () => void utiliser(b));
    return btn;
  };
  const barreBonus = h('nav.barre-bonus', {}, btnBonus('melange', 'Mélanger', 'melange'), btnBonus('indice', 'Indice', 'indice'), btnBonus('joker', 'Joker', 'joker'));

  racine.append(entete, bandeau, zoneScore, apercu, zonePlateau, barreBonus);

  /* ---------- Mises à jour ---------- */
  function majBadges(): void {
    for (const el of racine.querySelectorAll<HTMLElement>('[data-bonus]')) {
      const b = el.dataset.bonus as Booster;
      const n = app.sauvegarde.boosters[b];
      el.textContent = n > 0 ? String(n) : '+';
      el.classList.toggle('vide', n === 0);
    }
    majPlumes(app);
  }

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

  function majApercu(chemin: readonly number[]): StatutSelection {
    vue.effacerIndice();
    if (chemin.length === 0) {
      apercuMot.textContent = '';
      apercuInfo.textContent = def.mode === 'libre' || partie.mots.length > 0 ? `${partie.mots.length} mot${partie.mots.length > 1 ? 's' : ''} trouvé${partie.mots.length > 1 ? 's' : ''}` : 'Glisse sur des lettres voisines';
      apercu.dataset.statut = '';
      vue.dessinerSelection('neutre');
      return 'neutre';
    }
    const ev = partie.evaluer(chemin);
    apercuMot.textContent = ev.mot;
    const statut: StatutSelection = ev.statut === 'valide' ? 'valide' : ev.statut === 'deja' ? 'deja' : 'neutre';
    apercu.dataset.statut = ev.statut;
    apercuInfo.textContent = ev.statut === 'valide' ? `+${formatNombre(ev.points)}` : ev.statut === 'deja' ? 'déjà trouvé' : ev.statut === 'court' ? '' : '…';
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

  /* ---------- Jouer un mot ---------- */
  async function soumettre(chemin: readonly number[]): Promise<void> {
    if (occupe || fini) return;
    const c = [...chemin];
    const ev = partie.evaluer(c);
    if (ev.statut !== 'valide') {
      if (c.length >= 2 || ev.statut !== 'court') {
        vue.secouer(c);
        app.audio.refus();
        app.vibrer(30);
        if (ev.mot.length >= 3 || ev.statut === 'deja') toast(MESSAGES_REFUS[ev.statut] ?? 'Mot refusé', 'refus');
      }
      vue.effacerSelection();
      majApercu([]);
      return;
    }
    occupe = true;
    vue.verrou = true;
    const positions = c.map((i) => vue.positionEcran(i));
    const orAvant = c.filter((i) => partie.plateau.tuiles[i]?.or).length;
    const r = partie.jouer(c) as Extract<ResultatCoup, { ok: true }>;
    tutorielFini();
    vue.effacerSelection();
    apercuMot.textContent = r.mot;
    apercu.dataset.statut = 'joue';
    apercuInfo.textContent = `+${formatNombre(r.points.total)}`;
    app.audio.valide(r.mot.length);
    app.vibrer(15);
    const der = positions[positions.length - 1]!;
    flotter(`+${formatNombre(r.points.total)}`, der.x, der.y, r.points.rime ? 'rime' : '');
    for (const p of positions) app.fx.eclat(p.x, p.y, ['#f3ead6', chapitre.accent, '#e8b44c'], 5, 0.6);
    if (orAvant > 0) {
      app.audio.or();
      app.fx.eclat(der.x, der.y, ['#ffe39a', '#e8b44c', '#fff6d0'], 10 * orAvant, 1);
    }
    if (r.points.rime) {
      app.audio.rime(r.points.serieRimes);
      banniere(r.points.serieRimes > 1 ? `Rime ×${r.points.serieRimes} !` : 'Rime !', 'rime');
    } else {
      const e = eloge(r.mot.length);
      if (e) banniere(e, 'eloge');
    }
    if (r.effet.specialCree) app.audio.special();
    if (r.effet.cire.some((x) => x.cire === 0)) app.audio.cire();
    await vue.animer(r.effet);
    if (r.effet.plombsLivres.length) {
      app.audio.plomb();
      for (const p of r.effet.plombsLivres) {
        const pos = vue.positionEcran(p.idx);
        app.fx.eclat(pos.x, pos.y, ['#8d97ab', '#c4cbd9'], 12, 0.8);
      }
    }
    if (r.melangeAuto) {
      banniere('Plus aucun mot : on mélange !', 'info');
      await vue.animerDeplacements(r.melangeAuto);
    }
    majHud(true);
    majApercu([]);
    occupe = false;
    vue.verrou = false;
    if (partie.etat !== 'en-cours') await terminer();
  }

  /* ---------- Bonus ---------- */
  async function utiliser(b: Booster): Promise<void> {
    if (occupe || fini) return;
    app.audio.clic();
    if (app.sauvegarde.boosters[b] <= 0) {
      proposerAchat(b);
      return;
    }
    if (b === 'melange') {
      utiliserBooster(app.sauvegarde, b);
      app.sauver();
      occupe = true;
      vue.verrou = true;
      vue.effacerSelection();
      await vue.animerDeplacements(partie.melanger());
      occupe = false;
      vue.verrou = false;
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
      apercuInfo.textContent = `Un mot de ${coup.mot.length} lettres se cache ici`;
    } else {
      vue.modeDesignation = !vue.modeDesignation;
      racine.classList.toggle('designation', vue.modeDesignation);
      apercuInfo.textContent = vue.modeDesignation ? 'Touche la lettre à changer' : '';
    }
    majBadges();
  }

  function choisirJoker(idx: number): void {
    const t = partie.plateau.tuiles[idx];
    if (!t || t.type !== 'lettre' || t.cire > 0) {
      toast('Choisis une lettre libre');
      return;
    }
    vue.modeDesignation = false;
    racine.classList.remove('designation');
    const grille = h('div.choix-lettres');
    const fermer = modale(h('div', {}, h('p.aide', {}, `Remplacer « ${t.face === 'QU' ? 'Qu' : t.face} » par :`), grille), { titre: 'Joker', classe: 'modale-joker' });
    for (const f of FACES) {
      const b = h('button.choix-lettre', { type: 'button' }, f === 'QU' ? 'Qu' : f);
      b.addEventListener('click', () => {
        if (!utiliserBooster(app.sauvegarde, 'joker')) return;
        partie.changerLettre(idx, f as Face);
        vue.rafraichir(t.id);
        app.audio.special();
        app.sauver();
        majBadges();
        fermer();
      });
      grille.append(b);
    }
  }

  function proposerAchat(b: Booster): void {
    const noms: Record<Booster, string> = { melange: 'Mélanger', indice: 'Indice', joker: 'Joker' };
    const desc: Record<Booster, string> = {
      melange: 'Redistribue toutes les lettres libres du plateau.',
      indice: 'Madame Virgule te souffle un mot utile pour tes objectifs.',
      joker: 'Change une lettre du plateau en celle de ton choix.',
    };
    const corps = h('div.achat', {}, h('div.achat-ic', { html: ICONES[b] }), h('p', {}, desc[b]));
    const fermer = modale(corps, { titre: noms[b] });
    const peut = app.sauvegarde.plumes >= PRIX[b];
    corps.append(h('div.actions', {}, bouton(`Acheter · ${PRIX[b]}`, () => {
      if (acheter(app.sauvegarde, b)) {
        app.sauver();
        majBadges();
        fermer();
        toast(`${noms[b]} ajouté`);
      }
    }, peut ? 'primaire' : 'primaire desactive', 'plume')));
    if (!peut) corps.append(h('p.note', {}, `Il te faut ${PRIX[b]} plumes. Gagne-en en terminant des niveaux et le défi du jour.`));
  }

  /* ---------- Pause ---------- */
  function pause(): void {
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
        pause();
      }, 'secondaire', ic);
    corps.append(
      h('div.objectifs-liste', {}, ...def.objectifs.map((o) => h('p', {}, h('span.puce-ic', { html: iconeObjectif(o.type) }), libelleObjectif(o)))),
      bouton('Reprendre', () => fermer(), 'primaire'),
      def.mode !== 'libre' ? bouton('Recommencer', () => {
        fermer();
        if (partie.mots.length) enregistrerMots(app.sauvegarde, partie.mots, partie.stats.rimes, partie.stats.meilleurMot);
        app.sauver();
        nav.jeu(def);
      }, 'secondaire', 'rejouer') : bouton('Terminer la partie', () => {
        fermer();
        void terminerLibre();
      }, 'secondaire', 'coche'),
      h('div.ligne-boutons', {}, bascule('Son', 'son', 'son'), bascule('Musique', 'musique', 'musique')),
      bouton(campagne ? 'Retour à la carte' : "Retour à l'accueil", () => {
        fermer();
        if (partie.mots.length) enregistrerMots(app.sauvegarde, partie.mots, partie.stats.rimes, partie.stats.meilleurMot);
        app.sauver();
        if (campagne) nav.carte(def.chapitre);
        else nav.titre();
      }, 'lien', 'carte'),
    );
  }

  /* ---------- Fin de partie ---------- */
  async function terminer(): Promise<void> {
    fini = true;
    vue.verrou = true;
    enregistrerMots(app.sauvegarde, partie.mots, partie.stats.rimes, partie.stats.meilleurMot);
    if (def.mode === 'quotidien') return terminerDefi();
    if (partie.etat === 'gagnee') return victoire();
    return defaite();
  }

  async function victoire(): Promise<void> {
    app.audio.victoire();
    banniere('Atelier en ordre !', 'victoire');
    app.fx.confettis([chapitre.accent, '#f3ead6', '#e8b44c', '#e4573d']);
    if (partie.bonusFinal > 0) {
      await attendre(700 * app.vitesse);
      banniere(`Fin en beauté : +${formatNombre(partie.bonusFinal)}`, 'eloge');
      majHud(true);
    }
    const etoiles = partie.etoiles();
    const bilan = enregistrerNiveau(app.sauvegarde, def.numero, etoiles, partie.score);
    app.sauver();
    await attendre(1100 * app.vitesse);
    const derniere = def.numero === NOMBRE_NIVEAUX;
    const finChapitre = def.numero % NIVEAUX_PAR_CHAPITRE === 0;
    const suivantOuvert = niveauOuvert(app.sauvegarde, def.numero + 1);
    const corps = h('div.resultat', {},
      etoilesHtml(etoiles, 3, 'grandes anime'),
      h('div.res-score', {}, h('small', {}, 'Score'), h('strong', {}, formatNombre(partie.score))),
      h('div.res-details', {},
        partie.stats.meilleurMot ? h('p', {}, 'Meilleur mot : ', h('b', {}, partie.stats.meilleurMot.mot), ` (${formatNombre(partie.stats.meilleurMot.points)})`) : null,
        bilan.record && !bilan.premiereVictoire ? h('p.record', {}, 'Nouveau record !') : null,
        h('p.gain', {}, icone('plume'), `+${bilan.plumes} plumes`),
      ),
    );
    const fermer = modale(corps, { titre: ['', 'Bien joué', 'Très bien joué', 'Parfait !'][etoiles], classe: 'modale-resultat', fermable: false });
    etoilesSonores(etoiles);
    const actions = h('div.actions');
    actions.append(bouton('Carte', () => {
      fermer();
      nav.carte(def.chapitre);
    }, 'secondaire', 'carte'), bouton('Rejouer', () => {
      fermer();
      nav.jeu(def);
    }, 'secondaire', 'rejouer'));
    if (derniere && campagneTerminee(app.sauvegarde)) {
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
        } else nav.jeu(niveauSuivant());
      }, 'primaire', 'suivant'));
    } else if (finChapitre) {
      const prochain = CHAPITRES[def.chapitre + 1];
      corps.append(h('p.note', {}, prochain ? `${prochain.nom} s'ouvre avec ${prochain.etoilesRequises} étoiles. Rejoue des niveaux pour en gagner !` : ''));
      void dialogue(app, [chapitre.fin], 'joie');
    }
    corps.append(actions);
  }

  function etoilesSonores(n: number): void {
    for (let k = 0; k < n; k++) window.setTimeout(() => app.audio.etoile(k), (300 + k * 260) * app.vitesse);
  }

  const niveauSuivant = (): NiveauDef => niveau(def.numero + 1);

  async function defaite(): Promise<void> {
    app.audio.defaite();
    app.sauver();
    await attendre(500 * app.vitesse);
    const corps = h('div.resultat.defaite', {},
      h('div.portrait-petit', { html: '' }),
      h('p', {}, 'Plus de mots disponibles… Il manquait si peu !'),
      h('div.objectifs-liste', {}, ...def.objectifs.map((o, k) => h('p', { class: partie.progres[k]! >= o.cible ? 'fait' : '' }, h('span.puce-ic', { html: iconeObjectif(o.type) }), `${libelleObjectif(o)} — ${o.type === 'score' ? formatNombre(partie.score) : partie.progres[k]}/${o.type === 'score' ? formatNombre(o.cible) : o.cible}`))),
    );
    const fermer = modale(corps, { titre: 'Presque !', classe: 'modale-resultat', fermable: false });
    const actions = h('div.actions');
    if (app.sauvegarde.plumes >= PRIX.coups) {
      actions.append(bouton(`+${COUPS_ACHETES} mots · ${PRIX.coups}`, () => {
        if (!acheter(app.sauvegarde, 'coups')) return;
        app.sauver();
        partie.ajouterCoups(COUPS_ACHETES);
        fini = false;
        vue.verrou = false;
        majHud(true);
        majBadges();
        fermer();
      }, 'primaire', 'plume'));
    }
    actions.append(bouton('Réessayer', () => {
      fermer();
      nav.jeu(def);
    }, app.sauvegarde.plumes >= PRIX.coups ? 'secondaire' : 'primaire', 'rejouer'), bouton('Carte', () => {
      fermer();
      nav.carte(def.chapitre);
    }, 'lien', 'carte'));
    corps.append(actions);
  }

  async function terminerDefi(): Promise<void> {
    app.audio.victoire();
    app.fx.confettis(['#e8b44c', '#f3ead6', '#e4573d']);
    const cle = cleDuJour();
    const sv = scoreVirgule ?? jouerScoreVirgule(def, dicos);
    const medaille = medailleDefi(partie.score, sv);
    const bilan = enregistrerDefi(app.sauvegarde, cle, partie.score, medaille);
    app.sauver();
    await attendre(800 * app.vitesse);
    const nomMedaille = medaille === 'or' ? "Médaille d'or" : medaille === 'argent' ? "Médaille d'argent" : medaille === 'bronze' ? 'Médaille de bronze' : 'Pas de médaille cette fois';
    const partage = `KEVERBE · Défi du ${new Date().toLocaleDateString('fr-FR')}\n${medaille === 'or' ? '🥇' : medaille === 'argent' ? '🥈' : medaille === 'bronze' ? '🥉' : '✒️'} ${formatNombre(partie.score)} points en ${partie.mots.length} mots\nMeilleur mot : ${partie.stats.meilleurMot?.mot ?? '—'}\nSérie : ${serieActive(app.sauvegarde, cle)} jour${bilan.serie > 1 ? 's' : ''} 🔥`;
    const corps = h('div.resultat', {},
      h('div', { class: `medaille-grande ${medaille ?? 'aucune'}`, html: ICONES.medaille }),
      h('p.nom-medaille', {}, nomMedaille),
      h('div.res-duel', {},
        h('div', {}, h('small', {}, 'Toi'), h('strong', {}, formatNombre(partie.score))),
        h('div', {}, h('small', {}, 'Madame Virgule'), h('strong', {}, formatNombre(sv))),
      ),
      h('div.res-details', {},
        partie.stats.meilleurMot ? h('p', {}, 'Meilleur mot : ', h('b', {}, partie.stats.meilleurMot.mot)) : null,
        h('p', {}, icone('flamme'), `Série : ${bilan.serie} jour${bilan.serie > 1 ? 's' : ''}`),
        bilan.plumes ? h('p.gain', {}, icone('plume'), `+${bilan.plumes} plumes`) : h('p.note', {}, 'Entraînement : les plumes ne comptent qu\'au premier essai.'),
      ),
    );
    const fermer = modale(corps, { titre: 'Défi terminé', classe: 'modale-resultat', fermable: false });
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

  async function terminerLibre(): Promise<void> {
    fini = true;
    enregistrerMots(app.sauvegarde, partie.mots, partie.stats.rimes, partie.stats.meilleurMot);
    const record = partie.score > app.sauvegarde.libre.meilleurScore;
    app.sauvegarde.libre.meilleurScore = Math.max(app.sauvegarde.libre.meilleurScore, partie.score);
    app.sauver();
    const corps = h('div.resultat', {},
      h('div.res-score', {}, h('small', {}, 'Score'), h('strong', {}, formatNombre(partie.score))),
      h('p', {}, `${partie.mots.length} mots, dont ${partie.stats.rimes} rimes.`),
      record ? h('p.record', {}, 'Nouveau record !') : null,
    );
    const fermer = modale(corps, { titre: 'Partie libre', classe: 'modale-resultat', fermable: false });
    corps.append(h('div.actions', {}, bouton('Accueil', () => {
      fermer();
      nav.titre();
    }, 'primaire')));
  }

  /* ---------- Clavier ---------- */
  let frappe = '';
  const clavier = (e: KeyboardEvent): void => {
    if (document.querySelector('.voile, .dialogue') || occupe || fini) return;
    if (e.key === 'Escape') {
      frappe = '';
      vue.effacerSelection();
      majApercu([]);
      return;
    }
    if (e.key === 'Enter') {
      if (vue.selection.length) void soumettre(vue.selection);
      frappe = '';
      return;
    }
    if (e.key === 'Backspace') frappe = frappe.slice(0, -1);
    else if (/^[a-zA-ZÀ-ÿ]$/.test(e.key)) frappe += e.key.normalize('NFD').replace(/[̀-ͯ]/g, '').toUpperCase();
    else return;
    e.preventDefault();
    const c = frappe ? cheminPour(partie.plateau, frappe) : null;
    vue.definirSelection(c ?? []);
    if (c) majApercu(c);
    else {
      majApercu([]);
      if (frappe) {
        apercuMot.textContent = frappe;
        apercuInfo.textContent = 'introuvable sur le plateau';
        apercu.dataset.statut = 'introuvable';
      }
    }
  };
  window.addEventListener('keydown', clavier);

  /* ---------- Tutoriel ---------- */
  let main: HTMLElement | null = null;
  function tutorielFini(): void {
    main?.remove();
    main = null;
  }
  async function tutoriel(): Promise<void> {
    const coup = choisirCoup(partie, { vocabulaire: dicos.courants, longueurMax: 4 }, dicos.mots);
    if (!coup) return;
    await attendre(300);
    const pts = coup.chemin.map((i) => vue.positionEcran(i));
    main = h('div.main-tuto', { html: '<svg viewBox="0 0 40 48"><path d="M14 4a4 4 0 018 0v16l9 2c3 .7 5 3.5 4.5 6.5L33 42H14L6 30a3.6 3.6 0 015.5-4.5L14 28z" fill="#f3ead6" stroke="#14203d" stroke-width="2.2" stroke-linejoin="round"/></svg>' });
    document.body.append(main);
    const images = pts.map((p, k) => ({ transform: `translate(${p.x - 14}px, ${p.y - 4}px)`, offset: 0.15 + (0.6 * k) / Math.max(1, pts.length - 1) }));
    main.animate([{ transform: images[0]!.transform, opacity: 0, offset: 0 }, ...images.map((x) => ({ ...x, opacity: 1 })), { transform: images[images.length - 1]!.transform, opacity: 0, offset: 1 }], { duration: 2600, iterations: Infinity, easing: 'ease-in-out' });
    vue.montrerIndice(coup.chemin);
  }

  /* ---------- Démarrage ---------- */
  majHud();
  majBadges();
  majApercu([]);

  const demarrer = async (): Promise<void> => {
    const cleIntro = `intro-${def.chapitre}`;
    if (campagne && (def.numero - 1) % NIVEAUX_PAR_CHAPITRE === 0 && !app.sauvegarde.vus.includes(cleIntro)) {
      app.sauvegarde.vus.push(cleIntro);
      app.sauver();
      await dialogue(app, chapitre.intro, 'joie');
    }
    if (campagne && def.numero === 1 && !app.sauvegarde.vus.includes('tuto')) {
      app.sauvegarde.vus.push('tuto');
      app.sauver();
      void tutoriel();
    }
    if (def.mode === 'quotidien') {
      window.setTimeout(() => {
        const sv = jouerScoreVirgule(def, dicos);
        scoreVirgule = sv;
        const note = zoneScore.querySelector('.score-note');
        if (note) note.textContent = `Madame Virgule : ${formatNombre(sv)}`;
      }, 400);
    }
  };
  window.setTimeout(() => void demarrer(), 50);

  // Crochets pour le robot de test de bout en bout.
  if (app.modeRobot) {
    (window as unknown as Record<string, unknown>).__keverbe = {
      partie,
      occupe: () => occupe,
      fini: () => fini,
      indice: () => choisirCoup(partie, PROFIL_HUMAIN(dicos.courants), dicos.mots)?.chemin ?? null,
      ecran: (i: number) => vue.positionEcran(i),
    };
  }


  return {
    element: racine,
    fond: campagne ? chapitre.fond : '#101a33',
    quitter: () => {
      window.removeEventListener('keydown', clavier);
      tutorielFini();
      for (const f of document.querySelectorAll('.flottant')) f.remove();
    },
  };
}
