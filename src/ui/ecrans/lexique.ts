import { NOMBRE_NIVEAUX } from '../../core/campagne';
import { SUCCES, etoilesTotales } from '../../core/progression';
import type { App, Ecran } from '../app';
import { ICONES } from '../art';
import { boutonRond } from '../commun';
import { formatNombre, h } from '../dom';
import { nav } from '../navigation';

export function ecranLexique(app: App): Ecran {
  const s = app.sauvegarde;
  const l = s.lexique;
  const stat = (titre: string, valeur: string, detail?: string): HTMLElement => h('div.stat', {}, h('small', {}, titre), h('strong', {}, valeur), detail ? h('span', {}, detail) : null);
  const recents = [...l.distincts].slice(-60).reverse();
  const racine = h('div.ecran.lexique', {},
    h('header.barre-haut', {}, boutonRond('retour', 'Retour', () => nav.titre()), h('span.barre-titre', {}, 'Lexique'), h('span')),
    h('section.stats', {},
      stat('Mots joués', formatNombre(l.motsJoues)),
      stat('Mots différents', formatNombre(l.distincts.length)),
      stat('Plus long mot', l.plusLong ?? '—', l.plusLong ? `${l.plusLong.length} lettres` : undefined),
      stat('Meilleur mot', l.meilleurMot?.mot ?? '—', l.meilleurMot ? `${formatNombre(l.meilleurMot.points)} points` : undefined),
      stat('Rimes', formatNombre(l.rimes)),
      stat('Étoiles', `${etoilesTotales(s)}/${NOMBRE_NIVEAUX * 3}`),
      stat('Meilleure série', `${s.defi.meilleureSerie} j`),
      stat('Record libre', formatNombre(s.libre.meilleurScore)),
    ),
    h('h2.section-titre', {}, 'Succès'),
    h('section.succes', {}, ...SUCCES.map((x) => {
      const ok = s.medailles.includes(x.id);
      return h('div', { class: `succes-carte${ok ? ' obtenu' : ''}` }, h('span.succes-ic', { html: ICONES.medaille }), h('div', {}, h('strong', {}, x.nom), h('small', {}, x.description)));
    })),
    h('h2.section-titre', {}, 'Derniers mots trouvés'),
    recents.length ? h('section.nuage', {}, ...recents.map((m, k) => h('span', { style: `--k:${k}` }, m))) : h('p.vide', {}, 'Tes mots apparaîtront ici.'),
  );
  return { element: racine, fond: '#14203d' };
}
