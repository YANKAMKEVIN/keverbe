import './styles.css';
import { niveau } from './core/campagne';
import { partieLibre } from './core/quotidien';
import { App } from './ui/app';
import { logo } from './ui/art';
import { bouton, toast } from './ui/commun';
import { h } from './ui/dom';
import { pieger } from './ui/focus';
import { ecranCarte } from './ui/ecrans/carte';
import { ecranDefi } from './ui/ecrans/defi';
import { ecranFin } from './ui/ecrans/fin';
import { ecranJeu } from './ui/ecrans/jeu';
import { ecranLexique } from './ui/ecrans/lexique';
import { ecranReglages } from './ui/ecrans/reglages';
import { ecranTitre } from './ui/ecrans/titre';
import { nav } from './ui/navigation';
import { initNatif, isNative } from './native/natif';

const app = new App(document.getElementById('app')!, document.getElementById('fx') as HTMLCanvasElement);

/** Les écrans de jeu attendent le dictionnaire (chargé en arrière-plan). */
let chargementActif = false;
async function avecDicos(suite: () => void): Promise<void> {
  if (chargementActif) return;
  if (app.dicos) return suite();
  chargementActif = true;
  let annule = false;
  let liberer = (): void => {};
  const fermer = (): void => {
    liberer();
    voile.remove();
    chargementActif = false;
  };
  const annuler = (): void => { annule = true; fermer(); };
  const message = h('p', { role: 'status' }, 'On range les lettres…');
  const actions = h('div.ligne-boutons', {}, bouton('Revenir à l’accueil', annuler, 'secondaire', undefined, { 'data-annuler-chargement': '' }));
  const voile = h('div.chargement', { role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Préparation des lettres' },
    h('div.chargement-logo', { html: logo() }), message, actions);
  document.body.append(voile);
  liberer = pieger(voile, annuler);
  try {
    await app.chargerDicos();
  } catch {
    if (annule) return;
    message.setAttribute('role', 'alert');
    message.textContent = 'Les lettres n’ont pas pu être chargées. Ta progression est conservée.';
    // Un import de module échoué peut rester en cache dans la page : recharger permet une
    // vraie nouvelle tentative, sans effacer la sauvegarde ni les réglages.
    const recharger = bouton('Recharger les lettres', () => window.location.reload(), 'primaire');
    actions.prepend(recharger);
    recharger.focus();
    return;
  }
  if (annule) return;
  fermer();
  suite();
}

nav.titre = () => app.afficher(ecranTitre(app));
nav.carte = (c) => app.afficher(ecranCarte(app, c));
nav.jeu = (def) => void avecDicos(() => app.afficher(ecranJeu(app, def)));
nav.defi = () => void avecDicos(() => app.afficher(ecranDefi(app)));
nav.libre = () => void avecDicos(() => app.afficher(ecranJeu(app, partieLibre((Date.now() ^ 0x5bd1e995) >>> 0))));
nav.lexique = () => app.afficher(ecranLexique(app));
nav.reglages = () => app.afficher(ecranReglages(app));
nav.fin = () => app.afficher(ecranFin(app));

app.surSucces = (liste) => {
  for (const [k, x] of liste.entries()) window.setTimeout(() => toast(`Succès : ${x.nom}`, 'succes'), 2200 * k + 600);
};

// Appli Android : bouton retour (voir src/native/retour.ts) et passage en arrière-plan.
const ecranAffiche = (): HTMLElement | null => app.racine.querySelector(':scope > .ecran:not(.ecran-sortie)');
initNatif({
  etatRetour() {
    const voile = document.querySelector<HTMLElement>('.voile:not(.sort)');
    const ecran = ecranAffiche();
    return {
      ecran: [...(ecran?.classList ?? [])].find((c) => c !== 'ecran' && !c.startsWith('ecran-')) ?? '',
      fenetre: document.querySelector('.chargement') ? 'fermable' : voile ? (voile.querySelector('.modale > .fermer') ? 'fermable' : 'bloquee') : null,
      dialogue: !!document.querySelector('.dialogue:not(.sort)'),
    };
  },
  retour(a) {
    if (a === 'dialogue') document.querySelector<HTMLElement>('.dialogue:not(.sort)')?.click();
    else if (a === 'fermer') document.querySelector<HTMLElement>('[data-annuler-chargement], .voile:not(.sort) .modale > .fermer')?.click();
    else if (a === 'pause') ecranAffiche()?.querySelector<HTMLElement>('.jeu-entete .btn-rond')?.click();
    else if (a === 'accueil') nav.titre();
  },
  veille(active) {
    // La WebView ne prévient pas toujours la page (visibilitychange) : progression écrite et
    // son coupé ici aussi ; en pleine partie, la pause attend au retour.
    if (active) {
      app.ecrireMaintenant();
      const e = this.etatRetour();
      if (e.ecran === 'jeu' && !e.fenetre && !e.dialogue) this.retour('pause');
    }
    app.audio.mettreEnVeille(active);
  },
});

nav.titre();
void app.chargerDicos().then(() => app.preparerSon(), () => app.preparerSon());

// Hors ligne : service worker en production (pas dans la version fichier unique).
// L'appli Android embarque déjà tous ses fichiers : pas de service worker.
if (import.meta.env.PROD && import.meta.env.MODE !== 'single' && !app.modeRobot && !isNative() && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').catch(() => {});
  });
}

if (app.modeRobot || isNative()) {
  (window as unknown as Record<string, unknown>).__app = { app, nav, niveau };
}
