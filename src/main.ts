import './styles.css';
import { niveau } from './core/campagne';
import { partieLibre } from './core/quotidien';
import { App } from './ui/app';
import { logo } from './ui/art';
import { toast } from './ui/commun';
import { h } from './ui/dom';
import { ecranCarte } from './ui/ecrans/carte';
import { ecranDefi } from './ui/ecrans/defi';
import { ecranFin } from './ui/ecrans/fin';
import { ecranJeu } from './ui/ecrans/jeu';
import { ecranLexique } from './ui/ecrans/lexique';
import { ecranReglages } from './ui/ecrans/reglages';
import { ecranTitre } from './ui/ecrans/titre';
import { nav } from './ui/navigation';

const app = new App(document.getElementById('app')!, document.getElementById('fx') as HTMLCanvasElement);

/** Les écrans de jeu attendent le dictionnaire (chargé en arrière-plan). */
async function avecDicos(suite: () => void): Promise<void> {
  if (app.dicos) return suite();
  const voile = h('div.chargement', {}, h('div.chargement-logo', { html: logo() }), h('p', {}, 'On range les lettres…'));
  document.body.append(voile);
  await app.chargerDicos();
  voile.remove();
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

nav.titre();
void app.chargerDicos().then(() => app.preparerSon(), () => app.preparerSon());

// Hors ligne : service worker en production (pas dans la version fichier unique).
if (import.meta.env.PROD && import.meta.env.MODE !== 'single' && !app.modeRobot && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').catch(() => {});
  });
}

if (app.modeRobot) {
  (window as unknown as Record<string, unknown>).__app = { app, nav, niveau };
}
