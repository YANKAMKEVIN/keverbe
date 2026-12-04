import { VALEURS } from '../core/lettres';
import type { Tuile } from '../core/plateau';
import { creerRng } from '../core/rng';
import { s } from './dom';

/** Dessin SVG des tuiles du plateau (sans état ni entrées). */

/** Unité de dessin : rayon d'un hexagone en coordonnées SVG. */
export const R = 50;
export const HAUT = Math.sqrt(3) * R;

/** Dégradés partagés par toutes les tuiles. */
export const DEFS_PLATEAU = `<defs>
      <linearGradient id="t-papier" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f6f4ef"/><stop offset="0.7" stop-color="#cfcdc6"/><stop offset="1" stop-color="#b9b7b0"/></linearGradient>
      <linearGradient id="t-choisi" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#454545"/><stop offset="1" stop-color="#1a1a1a"/></linearGradient>
      <linearGradient id="t-indice" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#dc4640"/><stop offset="1" stop-color="#b02020"/></linearGradient>
      <linearGradient id="t-valide" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2f9158"/><stop offset="1" stop-color="#1f6b3f"/></linearGradient>
      <linearGradient id="t-deja" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#858585"/><stop offset="1" stop-color="#5b5b5b"/></linearGradient>
      <linearGradient id="t-or" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff0b8"/><stop offset="0.55" stop-color="#ebb64a"/><stop offset="1" stop-color="#c0821f"/></linearGradient>
      <linearGradient id="t-plomb" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#5b5b5b"/><stop offset="1" stop-color="#333333"/></linearGradient>
      <radialGradient id="t-cire" cx="0.4" cy="0.35" r="0.7"><stop offset="0" stop-color="#e04a42"/><stop offset="1" stop-color="#9c1c1c"/></radialGradient>
      <radialGradient id="t-lueur" cx="0.5" cy="0.5" r="0.5"><stop offset="0" stop-color="#fff6d0" stop-opacity="0.9"/><stop offset="1" stop-color="#fff6d0" stop-opacity="0"/></radialGradient>
    </defs>`;

export function points(cx: number, cy: number, r: number): string {
  return Array.from({ length: 6 }, (_, k) => {
    const a = (Math.PI / 3) * k;
    return `${(cx + r * Math.cos(a)).toFixed(2)},${(cy + r * Math.sin(a)).toFixed(2)}`;
  }).join(' ');
}

export function tache(idx: number, r: number): string {
  const rng = creerRng(idx * 2654435761);
  const n = 11;
  const pts = Array.from({ length: n }, (_, k) => {
    const a = (Math.PI * 2 * k) / n;
    const rr = r * (0.72 + rng.next() * 0.38);
    return [Math.cos(a) * rr, Math.sin(a) * rr] as const;
  });
  let d = `M${pts[0]![0].toFixed(1)},${pts[0]![1].toFixed(1)}`;
  for (let k = 0; k < n; k++) {
    const p = pts[(k + 1) % n]!;
    const q = pts[k]!;
    const mx = (p[0] + q[0]) / 2;
    const my = (p[1] + q[1]) / 2;
    d += ` Q${q[0].toFixed(1)},${q[1].toFixed(1)} ${mx.toFixed(1)},${my.toFixed(1)}`;
  }
  // Petites gouttes autour.
  for (let k = 0; k < 3; k++) {
    const a = rng.next() * Math.PI * 2;
    const dist = r * (1.05 + rng.next() * 0.2);
    const gr = 2 + rng.next() * 4;
    d += ` M${(Math.cos(a) * dist + gr).toFixed(1)},${(Math.sin(a) * dist).toFixed(1)} a${gr},${gr} 0 1,0 ${-2 * gr},0 a${gr},${gr} 0 1,0 ${2 * gr},0`;
  }
  return `${d} Z`;
}

const SCEAU = (() => {
  const pts: string[] = [];
  for (let k = 0; k < 24; k++) {
    const a = (Math.PI * 2 * k) / 24;
    const r = k % 2 === 0 ? 27 : 24;
    pts.push(`${(Math.cos(a) * r).toFixed(1)},${(Math.sin(a) * r).toFixed(1)}`);
  }
  return pts.join(' ');
})();

export function dessinerTuile(interieur: SVGGElement, t: Tuile): void {
  interieur.innerHTML = '';
  const r = R - 3;
  const g = interieur.parentNode as SVGGElement | null;
  if (g) {
    g.classList.toggle('plomb', t.type === 'plomb');
    g.classList.toggle('or', t.or);
    g.classList.toggle('scellee', t.cire > 0);
    g.classList.toggle('speciale', t.special !== null);
  }
  if (t.type === 'plomb') {
    interieur.append(
      s('polygon', { points: points(0, 5, r), class: 'ombre-plomb' }),
      s('polygon', { points: points(0, 0, r), fill: 'url(#t-plomb)', class: 'corps' }),
      s('polygon', { points: points(0, 0, r - 6), fill: 'none', stroke: '#c9c7c0', 'stroke-opacity': 0.25 }),
    );
    const poids = s('g', { class: 'poids' });
    poids.innerHTML = '<circle cx="0" cy="-13" r="7" fill="none" stroke="#141414" stroke-width="4"/><path d="M-16 -4 H16 L22 20 H-22 Z" fill="#141414"/><path d="M-9 8 H9" stroke="#8d8b84" stroke-width="2.5" stroke-linecap="round"/>';
    interieur.append(poids);
    return;
  }
  interieur.append(
    s('polygon', { points: points(0, 5, r), class: t.or ? 'ombre-or' : 'ombre' }),
    s('polygon', { points: points(0, 0, r), fill: t.or ? 'url(#t-or)' : 'url(#t-papier)', class: 'corps' }),
    s('polygon', { points: points(0, 0, r - 5), class: 'filet' }),
    // Le cran : l'encoche qui indique au typographe le sens du caractère.
    s('path', { d: `M-9 ${(r * 0.866 + 2.6).toFixed(1)} H9`, class: 'cran' }),
  );
  if (t.special) {
    interieur.append(s('circle', { cx: 0, cy: 0, r: r, fill: 'url(#t-lueur)', class: 'lueur' }));
    const marque = s('g', { class: `marque ${t.special}`, transform: 'translate(-24,-22)' });
    marque.innerHTML = t.special === 'etoile'
      ? '<path d="M0 -10 L2.6 -2.6 L10 0 L2.6 2.6 L0 10 L-2.6 2.6 L-10 0 L-2.6 -2.6 Z" fill="#c62828"/>'
      : '<path d="M0 -11 L6 -4 H2 V4 H6 L0 11 L-6 4 H-2 V-4 H-6 Z" fill="#1a1a1a"/>';
    interieur.append(marque);
  }
  const lettre = s('text', {
    x: t.face === 'QU' ? 0 : -3, y: t.face === 'QU' ? 8 : 12, 'text-anchor': 'middle', class: `lettre${t.face === 'QU' ? ' qu' : ''}`,
  }, t.face === 'QU' ? 'Qu' : t.face);
  interieur.append(lettre);
  interieur.append(s('text', { x: 19, y: 35, 'text-anchor': 'middle', class: 'valeur' }, String(VALEURS[t.face] * (t.or ? 2 : 1))));
  if (t.cire > 0) {
    const cire = s('g', { class: 'cire' });
    cire.innerHTML = `<polygon points="${points(0, 0, r)}" fill="#6e1212" opacity="0.38"/>
      <polygon points="${SCEAU}" fill="url(#t-cire)" transform="translate(0,2)"/>
      <circle cx="0" cy="2" r="17" fill="none" stroke="#6e1212" stroke-width="2" opacity="0.6"/>
      ${t.cire === 1 ? '<path d="M-20 -10 L-6 -2 L-10 8 L2 14 M8 -18 L4 -6 L14 2" stroke="#3b0a04" stroke-width="2.4" fill="none" stroke-linecap="round"/>' : ''}
      <text x="0" y="12" text-anchor="middle" class="lettre-cire">${t.face === 'QU' ? 'Qu' : t.face}</text>`;
    interieur.append(cire);
  }
}

