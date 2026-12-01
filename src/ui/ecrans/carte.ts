import { NOMBRE_NIVEAUX, niveau } from '../../core/campagne';
import { CHAPITRES, NIVEAUX_PAR_CHAPITRE } from '../../core/chapitres';
import { chapitreOuvert, etoilesChapitre, etoilesTotales, niveauCourant, niveauOuvert } from '../../core/progression';
import type { App, Ecran } from '../app';
import { ICONES, motifChapitre } from '../art';
import { boutonRond, compteurPlumes, dialogue, etoilesHtml, icone } from '../commun';
import { h } from '../dom';
import { nav } from '../navigation';

export function ecranCarte(app: App, chapitreVise?: number): Ecran {
  const s = app.sauvegarde;
  const courant = niveauCourant(s);
  const liste = h('div.chapitres');
  for (const c of CHAPITRES) {
    const ouvert = chapitreOuvert(s, c.index);
    const section = h('section', { class: `chapitre${ouvert ? '' : ' ferme'}`, id: `chapitre-${c.index}`, style: `--accent:${c.accent};--fond-ch:${c.fond}` });
    const entete = h('div.chapitre-entete', {},
      h('div.chapitre-art', { html: motifChapitre(c) }),
      h('div.chapitre-titres', {},
        h('span.chapitre-num', {}, `Atelier ${c.index + 1}`),
        h('h2', {}, c.nom),
        h('p', {}, c.sousTitre),
      ),
      h('div.chapitre-etoiles', {}, icone('etoile'), `${etoilesChapitre(s, c.index)}/${NIVEAUX_PAR_CHAPITRE * 3}`),
    );
    section.append(entete);
    if (!ouvert) {
      const manque = Math.max(0, c.etoilesRequises - etoilesTotales(s));
      section.append(h('div.chapitre-verrou', {}, h('span.cadenas', { html: ICONES.cadenas }),
        h('p', {}, c.index > 0 && manque === 0 ? `Termine l'atelier précédent pour entrer.` : `Encore ${manque} étoile${manque > 1 ? 's' : ''} pour ouvrir (${c.etoilesRequises} au total).`)));
      liste.append(section);
      continue;
    }
    const chemin = h('div.chemin-niveaux');
    for (let j = 1; j <= NIVEAUX_PAR_CHAPITRE; j++) {
      const n = c.index * NIVEAUX_PAR_CHAPITRE + j;
      const ok = niveauOuvert(s, n);
      const r = s.niveaux[`n${n}`];
      const boss = j === NIVEAUX_PAR_CHAPITRE;
      const btn = h('button', {
        type: 'button',
        class: `niveau${ok ? '' : ' verrouille'}${n === courant ? ' courant' : ''}${boss ? ' boss' : ''}${r?.etoiles ? ' fait' : ''}`,
        style: `--decal:${Math.round(Math.sin(j * 0.9) * 32)}px`,
        'data-niveau': n,
        'aria-label': `Niveau ${n}${ok ? '' : ' verrouillé'}`,
        disabled: !ok,
      },
      h('span.niveau-hex', {}, h('span.niveau-num', {}, ok ? String(n) : '')),
      ok ? etoilesHtml(r?.etoiles ?? 0, 3, 'petites') : h('span.niveau-cadenas', { html: ICONES.cadenas }),
      );
      if (ok) btn.addEventListener('click', () => {
        app.audio.clic();
        nav.jeu(niveau(n));
      });
      chemin.append(btn);
    }
    section.append(chemin);
    liste.append(section);
  }
  const total = h('div.total-etoiles', {}, icone('etoile'), `${etoilesTotales(s)}/${NOMBRE_NIVEAUX * 3}`);
  const racine = h('div.ecran.carte', {},
    h('header.barre-haut.fixe', {}, boutonRond('retour', 'Accueil', () => nav.titre()), total, compteurPlumes(app)),
    liste,
  );
  const cible = chapitreVise ?? Math.floor((courant - 1) / NIVEAUX_PAR_CHAPITRE);
  window.setTimeout(() => {
    const el = chapitreVise !== undefined ? racine.querySelector(`#chapitre-${cible}`) : racine.querySelector('.niveau.courant') ?? racine.querySelector(`#chapitre-${cible}`);
    el?.scrollIntoView({ block: chapitreVise !== undefined ? 'start' : 'center', behavior: 'auto' });
  }, 30);
  // Le premier niveau s'est joué sans un mot de Madame Virgule : elle accueille l'apprenti ici.
  const accueil = CHAPITRES[0];
  if (accueil && s.vus.includes('tuto') && !s.vus.includes('intro-0')) {
    s.vus.push('intro-0');
    app.sauver();
    window.setTimeout(() => void dialogue(app, accueil.intro, 'joie'), 60);
  }
  return { element: racine, fond: CHAPITRES[cible]?.fond ?? '#101a33' };
}
