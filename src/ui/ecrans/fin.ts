import { etoilesTotales } from '../../core/progression';
import type { App, Ecran } from '../app';
import { logo, virgule } from '../art';
import { bouton } from '../commun';
import { formatNombre, h } from '../dom';
import { nav } from '../navigation';

export function ecranFin(app: App): Ecran {
  const s = app.sauvegarde;
  window.setTimeout(() => {
    app.fx.confettis(['#e8b44c', '#f3ead6', '#e4573d', '#7fc8a9', '#a98bf0'], 140);
    app.audio.victoire();
  }, 300);
  const racine = h('div.ecran.fin', {},
    h('div.fin-presse', { html: logo() }),
    h('h1', {}, 'La Grande Presse tourne !'),
    h('div.fin-virgule', { html: virgule('joie') }),
    h('p.fin-texte', {}, "Grâce à toi, l'Atelier Keverbe imprime de nouveau tous les mots du monde. Madame Virgule te remet le tablier de maître typographe."),
    h('div.fin-stats', {},
      h('div', {}, h('strong', {}, String(etoilesTotales(s))), h('small', {}, 'étoiles')),
      h('div', {}, h('strong', {}, formatNombre(s.lexique.distincts.length)), h('small', {}, 'mots différents')),
      h('div', {}, h('strong', {}, s.lexique.plusLong ?? '—'), h('small', {}, 'plus long mot')),
    ),
    h('p.fin-suite', {}, 'Le défi du jour continue chaque matin. À demain, maître !'),
    bouton("Retour à l'accueil", () => nav.titre(), 'primaire grand'),
  );
  return { element: racine, fond: '#121212' };
}
