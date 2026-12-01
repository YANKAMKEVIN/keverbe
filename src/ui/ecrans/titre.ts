import { niveau } from '../../core/campagne';
import { CHAPITRES } from '../../core/chapitres';
import { etoilesTotales, niveauCourant, serieActive } from '../../core/progression';
import { cleDuJour } from '../../core/quotidien';
import type { App, Ecran } from '../app';
import { ICONES, logo, virgule } from '../art';
import { bouton, compteurPlumes, icone } from '../commun';
import { h, pluriel } from '../dom';
import { nav } from '../navigation';

export function ecranTitre(app: App): Ecran {
  const s = app.sauvegarde;
  const courant = niveauCourant(s);
  const chapitre = CHAPITRES[Math.floor((courant - 1) / 15)]!;
  const serie = serieActive(s, cleDuJour());
  const defiFait = Boolean(s.defi.scores[cleDuJour()]);
  const nouveau = Object.keys(s.niveaux).length === 0;
  // Tout premier lancement : on joue d'abord. La carte et l'histoire viennent après le premier niveau.
  // Décidé au toucher : la sauvegarde a pu changer depuis l'affichage de l'accueil.
  const premierPas = (): boolean => Object.keys(s.niveaux).length === 0 && !s.vus.includes('tuto');

  const flotteurs = h('div.flotteurs', { 'aria-hidden': 'true' });
  const lettres = 'AEIOURSTLNMCDPBGVQFHJXZ';
  for (let k = 0; k < 14; k++) {
    flotteurs.append(h('span.flotteur', { style: `--x:${(k * 37) % 100}%;--d:${8 + (k % 5) * 2.5}s;--r:${(k * 47) % 360}deg;--t:${(k % 4) * 0.25 + 0.7}` }, lettres[(k * 7) % lettres.length]!));
  }

  const racine = h('div.ecran.titre', {},
    flotteurs,
    h('header.barre-haut', {}, h('span'), h('span'), compteurPlumes(app)),
    h('div.titre-centre', {},
      h('div.titre-logo', { html: logo() }),
      h('p.titre-sous', {}, "l'Atelier des mots"),
      h('div.titre-virgule', { html: virgule('joie') }),
    ),
    h('nav.titre-menu', {},
      bouton(nouveau ? 'Commencer' : 'Continuer', () => (premierPas() ? nav.jeu(niveau(1)) : nav.carte()), 'primaire grand', 'suivant'),
      h('p.titre-progres', {}, nouveau ? 'Madame Virgule t\'attend dans la casse.' : `${chapitre.nom} · Niveau ${courant} · ${pluriel(etoilesTotales(s), 'étoile')}`),
      h('div.titre-duo', {},
        bouton('Défi du jour', () => nav.defi(), `secondaire${defiFait ? '' : ' brille'}`, 'calendrier'),
        bouton('Partie libre', () => nav.libre(), 'secondaire', 'infini'),
      ),
      h('div.titre-pied', {},
        serie > 0 ? h('span.serie', {}, h('span.flamme', { html: ICONES.flamme }), `${serie}`) : null,
        bouton('Lexique', () => nav.lexique(), 'lien', 'livre'),
        bouton('Réglages', () => nav.reglages(), 'lien', 'reglages'),
      ),
    ),
  );
  if (app.diagnostic === 'secours' || app.diagnostic === 'corrompue' || app.diagnostic === 'version-future') {
    const msg = app.diagnostic === 'secours'
      ? 'Ta sauvegarde était abîmée : la copie de secours a été restaurée.'
      : app.diagnostic === 'version-future'
        ? 'Ta sauvegarde vient d\'une version plus récente du jeu : elle est conservée intacte.'
        : 'Ta sauvegarde était illisible : une nouvelle partie commence.';
    racine.append(h('div.alerte-sauvegarde', {}, icone('medaille'), msg));
    app.diagnostic = 'ok';
  }
  return { element: racine, fond: '#101a33' };
}
