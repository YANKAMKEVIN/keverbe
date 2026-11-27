/** Direction artistique vectorielle : personnage, logo, motifs d'ateliers et icônes. */
import type { Chapitre } from '../core/chapitres';
import { creerRng } from '../core/rng';

const HEX = (cx: number, cy: number, r: number): string =>
  Array.from({ length: 6 }, (_, k) => {
    const a = (Math.PI / 3) * k;
    return `${(cx + r * Math.cos(a)).toFixed(2)},${(cy + r * Math.sin(a)).toFixed(2)}`;
  }).join(' ');

/** Madame Virgule : une virgule d'encre à lunettes dorées, gardienne de l'atelier. */
export function virgule(humeur: 'joie' | 'calme' | 'surprise' = 'calme'): string {
  const bouche = humeur === 'joie'
    ? '<path d="M50 70 Q60 80 70 70" stroke="#f3ead6" stroke-width="3" fill="none" stroke-linecap="round"/>'
    : humeur === 'surprise'
      ? '<ellipse cx="60" cy="73" rx="4.5" ry="5.5" fill="#f3ead6"/>'
      : '<path d="M52 72 Q60 77 68 72" stroke="#f3ead6" stroke-width="3" fill="none" stroke-linecap="round"/>';
  return `<svg viewBox="0 0 120 150" class="virgule" aria-hidden="true">
  <defs>
    <radialGradient id="vg-corps" cx="0.38" cy="0.32" r="0.75"><stop offset="0" stop-color="#3a3568"/><stop offset="0.55" stop-color="#1d1a3a"/><stop offset="1" stop-color="#0e0c20"/></radialGradient>
    <linearGradient id="vg-or" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ffe6a3"/><stop offset="1" stop-color="#c98a22"/></linearGradient>
  </defs>
  <ellipse cx="60" cy="144" rx="30" ry="4" fill="#000" opacity="0.25"/>
  <path d="M84 86 C88 112 70 134 40 142 C56 124 62 110 60 96 Z" fill="url(#vg-corps)"/>
  <circle cx="60" cy="58" r="40" fill="url(#vg-corps)"/>
  <circle cx="60" cy="18" r="11" fill="#1d1a3a"/>
  <path d="M66 12 C84 -6 104 -2 108 4 C96 6 84 12 70 18 Z" fill="#e4573d"/>
  <path d="M70 16 L100 2" stroke="#f3ead6" stroke-width="1.2" opacity="0.6"/>
  <ellipse cx="44" cy="40" rx="9" ry="5" fill="#fff" opacity="0.12" transform="rotate(-30 44 40)"/>
  <circle cx="47" cy="55" r="12" fill="#fff" opacity="0.08"/>
  <circle cx="73" cy="55" r="12" fill="#fff" opacity="0.08"/>
  <circle cx="47" cy="55" r="12" fill="none" stroke="url(#vg-or)" stroke-width="3"/>
  <circle cx="73" cy="55" r="12" fill="none" stroke="url(#vg-or)" stroke-width="3"/>
  <path d="M59 54 Q60 51 61 54" stroke="url(#vg-or)" stroke-width="2.5" fill="none"/>
  <ellipse class="oeil" cx="47" cy="56" rx="4" ry="5" fill="#f3ead6"/>
  <ellipse class="oeil" cx="73" cy="56" rx="4" ry="5" fill="#f3ead6"/>
  <circle cx="48.5" cy="54" r="1.4" fill="#1d1a3a"/>
  <circle cx="74.5" cy="54" r="1.4" fill="#1d1a3a"/>
  <circle cx="38" cy="70" r="5" fill="#e4573d" opacity="0.35"/>
  <circle cx="82" cy="70" r="5" fill="#e4573d" opacity="0.35"/>
  ${bouche}
</svg>`;
}

/** Logo : les lettres de KEVERBE sur des blocs typographiques hexagonaux. */
export function logo(): string {
  const lettres = 'KEVERBE'.split('');
  const r = 26;
  const pas = 46;
  const blocs = lettres.map((l, i) => {
    const cx = 32 + i * pas;
    const cy = 36 + (i % 2 === 1 ? 10 : 0);
    const or = i === 0;
    return `<g class="logo-bloc" style="--i:${i}">
      <polygon points="${HEX(cx, cy + 5, r)}" fill="${or ? '#8a5a12' : '#9f8b62'}"/>
      <polygon points="${HEX(cx, cy, r)}" fill="url(#${or ? 'lg-or' : 'lg-papier'})" stroke="${or ? '#fff1c4' : '#fffaf0'}" stroke-opacity="0.6" stroke-width="1.2"/>
      <text x="${cx}" y="${cy + 11}" text-anchor="middle" class="logo-lettre" fill="${or ? '#3a2405' : '#14203d'}">${l}</text>
    </g>`;
  }).join('');
  return `<svg viewBox="0 0 340 92" class="logo" role="img" aria-label="KEVERBE">
  <defs>
    <linearGradient id="lg-papier" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fffaf0"/><stop offset="1" stop-color="#e6d6b3"/></linearGradient>
    <linearGradient id="lg-or" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ffe9a8"/><stop offset="0.5" stop-color="#e8b44c"/><stop offset="1" stop-color="#b87a1c"/></linearGradient>
  </defs>${blocs}</svg>`;
}

/** Illustration d'en-tête propre à chaque atelier (générée, déterministe). */
export function motifChapitre(c: Chapitre, largeur = 360, hauteur = 140): string {
  const rng = creerRng(c.index * 7919 + 13);
  const a = c.accent;
  const parts: string[] = [];
  const r = (min: number, max: number): number => min + rng.next() * (max - min);
  switch (c.motif) {
    case 'casse':
      for (let y = 18; y < hauteur; y += 26) {
        for (let x = 10; x < largeur; x += 34) {
          parts.push(`<rect x="${x}" y="${y}" width="28" height="20" rx="2" fill="none" stroke="${a}" stroke-opacity="0.35"/>`);
          if (rng.next() < 0.45) parts.push(`<text x="${x + 14}" y="${y + 15}" text-anchor="middle" font-family="Fraunces, Georgia, serif" font-size="13" fill="${a}" fill-opacity="${r(0.3, 0.7).toFixed(2)}">${'ABCDEFGHIJLMNOPRSTUV'[rng.int(20)]}</text>`);
        }
      }
      break;
    case 'papier':
      for (let i = 0; i < 9; i++) {
        const x = r(0, largeur - 80);
        const y = r(10, hauteur - 50);
        parts.push(`<g transform="rotate(${r(-18, 18).toFixed(1)} ${x + 40} ${y + 25})"><rect x="${x}" y="${y}" width="80" height="54" rx="2" fill="#f3ead6" fill-opacity="${r(0.08, 0.2).toFixed(2)}" stroke="${a}" stroke-opacity="0.4"/>${[12, 22, 32, 42].map((dy) => `<line x1="${x + 8}" y1="${y + dy}" x2="${x + r(40, 72)}" y2="${y + dy}" stroke="${a}" stroke-opacity="0.3"/>`).join('')}</g>`);
      }
      for (let i = 0; i < 5; i++) parts.push(`<circle cx="${r(20, largeur - 20)}" cy="${r(20, hauteur - 20)}" r="${r(6, 11)}" fill="#e8b44c" fill-opacity="0.55"/>`);
      break;
    case 'forge':
      for (let i = 0; i < 14; i++) {
        const x = r(0, largeur);
        const h = r(30, 90);
        parts.push(`<path d="M${x - 14} ${hauteur} Q${x - 10} ${hauteur - h * 0.6} ${x} ${hauteur - h} Q${x + 10} ${hauteur - h * 0.6} ${x + 14} ${hauteur} Z" fill="${a}" fill-opacity="${r(0.15, 0.4).toFixed(2)}"/>`);
      }
      parts.push(`<path d="M${largeur / 2 - 60} 70 h120 l-20 18 h-14 v22 h22 v10 h-96 v-10 h22 v-22 h-14 z" fill="#0b0b10" fill-opacity="0.45" stroke="${a}" stroke-opacity="0.5"/>`);
      for (let i = 0; i < 22; i++) parts.push(`<circle cx="${r(0, largeur)}" cy="${r(0, hauteur)}" r="${r(0.8, 2.2)}" fill="#ffd08a" fill-opacity="${r(0.4, 0.9).toFixed(2)}"/>`);
      break;
    case 'jardin':
      for (let i = 0; i < 11; i++) {
        const x = r(10, largeur - 10);
        const h = r(40, 110);
        parts.push(`<path d="M${x} ${hauteur} C${x + r(-20, 20)} ${hauteur - h / 2} ${x + r(-20, 20)} ${hauteur - h * 0.8} ${x} ${hauteur - h}" stroke="${a}" stroke-opacity="0.45" fill="none" stroke-width="1.5"/>`);
        parts.push(`<path d="M${x} ${hauteur - h - 14} C${x + 9} ${hauteur - h - 4} ${x + 7} ${hauteur - h + 6} ${x} ${hauteur - h + 6} C${x - 7} ${hauteur - h + 6} ${x - 9} ${hauteur - h - 4} ${x} ${hauteur - h - 14} Z" fill="${a}" fill-opacity="${r(0.35, 0.7).toFixed(2)}"/>`);
      }
      break;
    case 'biblio': {
      let x = 6;
      while (x < largeur - 10) {
        const w = r(10, 22);
        const h = r(60, 120);
        parts.push(`<rect x="${x}" y="${hauteur - h}" width="${w}" height="${h}" rx="2" fill="${a}" fill-opacity="${r(0.12, 0.38).toFixed(2)}" stroke="${a}" stroke-opacity="0.4"/><line x1="${x + 2}" y1="${hauteur - h + 12}" x2="${x + w - 2}" y2="${hauteur - h + 12}" stroke="#e8b44c" stroke-opacity="0.5"/>`);
        x += w + r(1, 4);
      }
      parts.push(`<circle cx="${largeur * 0.78}" cy="40" r="15" fill="#e4573d" fill-opacity="0.75"/><circle cx="${largeur * 0.78}" cy="40" r="9" fill="none" stroke="#fff" stroke-opacity="0.3"/>`);
      break;
    }
    case 'astres': {
      const pts = Array.from({ length: 9 }, () => [r(10, largeur - 10), r(10, hauteur - 10)] as const);
      parts.push(`<polyline points="${pts.map((p) => p.join(',')).join(' ')}" fill="none" stroke="${a}" stroke-opacity="0.35"/>`);
      for (const [x, y] of pts) parts.push(`<circle cx="${x}" cy="${y}" r="2.6" fill="#fff" fill-opacity="0.85"/>`);
      for (let i = 0; i < 40; i++) parts.push(`<circle cx="${r(0, largeur)}" cy="${r(0, hauteur)}" r="${r(0.4, 1.3)}" fill="#fff" fill-opacity="${r(0.2, 0.7).toFixed(2)}"/>`);
      parts.push(`<path d="M${largeur - 60} 26 a24 24 0 1 0 22 34 a19 19 0 1 1 -22 -34 z" fill="${a}" fill-opacity="0.7"/>`);
      break;
    }
    case 'marche':
      for (let x = 0; x < largeur; x += 30) {
        parts.push(`<path d="M${x} 0 h30 v34 a15 12 0 0 1 -30 0 z" fill="${Math.round(x / 30) % 2 ? a : '#f3ead6'}" fill-opacity="${Math.round(x / 30) % 2 ? 0.55 : 0.22}"/>`);
      }
      for (let i = 0; i < 7; i++) {
        const x = r(10, largeur - 40);
        parts.push(`<rect x="${x}" y="${r(70, 100)}" width="${r(24, 40)}" height="${r(22, 36)}" rx="3" fill="${a}" fill-opacity="0.3"/>`);
      }
      break;
    case 'presse': {
      const roue = (cx: number, cy: number, rr: number, dents: number, op: number): string => {
        const d: string[] = [];
        for (let k = 0; k < dents * 2; k++) {
          const ang = (Math.PI * k) / dents;
          const rad = k % 2 === 0 ? rr : rr * 0.84;
          d.push(`${(cx + Math.cos(ang) * rad).toFixed(1)},${(cy + Math.sin(ang) * rad).toFixed(1)}`);
        }
        return `<g class="engrenage" style="transform-origin:${cx}px ${cy}px"><polygon points="${d.join(' ')}" fill="${a}" fill-opacity="${op}"/><circle cx="${cx}" cy="${cy}" r="${rr * 0.35}" fill="#121212" fill-opacity="0.7"/></g>`;
      };
      parts.push(roue(largeur * 0.25, 80, 56, 14, 0.22), roue(largeur * 0.58, 46, 36, 10, 0.32), roue(largeur * 0.82, 100, 46, 12, 0.18));
      break;
    }
  }
  return `<svg viewBox="0 0 ${largeur} ${hauteur}" preserveAspectRatio="xMidYMid slice" class="motif" aria-hidden="true">${parts.join('')}</svg>`;
}

/* ---------------- Icônes (traits, couleur courante) ---------------- */

const ic = (corps: string, vb = '0 0 24 24'): string =>
  `<svg viewBox="${vb}" class="icone" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${corps}</svg>`;

export const ICONES = {
  etoile: '<svg viewBox="0 0 24 24" class="icone" aria-hidden="true"><path d="M12 2.5l2.9 6 6.6.8-4.9 4.5 1.3 6.5L12 17l-5.9 3.3 1.3-6.5L2.5 9.3l6.6-.8z" fill="currentColor"/></svg>',
  plume: ic('<path d="M20 4c-6 0-12 4-14 12l-2 4"/><path d="M20 4c0 7-4 12-12 12"/><path d="M9 13l5-5"/>'),
  pause: ic('<path d="M8 5v14M16 5v14"/>'),
  retour: ic('<path d="M15 5l-7 7 7 7"/>'),
  son: ic('<path d="M4 10v4h4l5 4V6L8 10z"/><path d="M16.5 8.5a5 5 0 010 7M19 6a9 9 0 010 12"/>'),
  musique: ic('<path d="M9 18V6l11-2v12"/><circle cx="6.5" cy="18" r="2.5"/><circle cx="17.5" cy="16" r="2.5"/>'),
  flamme: '<svg viewBox="0 0 24 24" class="icone" aria-hidden="true"><path d="M12 2c1 4 6 6 6 12a6 6 0 01-12 0c0-3 2-5 3-6 0 2 1 3 2 3 0-3-1-6 1-9z" fill="currentColor"/></svg>',
  cadenas: ic('<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 018 0v3"/>'),
  partager: ic('<circle cx="18" cy="5" r="2.5"/><circle cx="6" cy="12" r="2.5"/><circle cx="18" cy="19" r="2.5"/><path d="M8.2 10.8l7.6-4.6M8.2 13.2l7.6 4.6"/>'),
  melange: ic('<path d="M3 7h4c4 0 6 10 10 10h4"/><path d="M3 17h4c1.5 0 2.7-1.4 3.7-3M14 8.6C15 7.6 16 7 17 7h4"/><path d="M18 4l3 3-3 3M18 14l3 3-3 3"/>'),
  indice: ic('<path d="M9 18h6M10 21h4"/><path d="M12 3a6 6 0 00-3.5 10.9c.6.5 1 1.2 1 2.1h5c0-.9.4-1.6 1-2.1A6 6 0 0012 3z"/>'),
  joker: ic('<path d="M12 3l2.2 5.5L20 9l-4.5 3.8L17 19l-5-3.2L7 19l1.5-6.2L4 9l5.8-.5z"/><circle cx="12" cy="11.5" r="1.4" fill="currentColor"/>'),
  livre: ic('<path d="M4 5a2 2 0 012-2h13v16H6a2 2 0 00-2 2z"/><path d="M4 19V5"/><path d="M9 7h6"/>'),
  reglages: ic('<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 00.3 1.8l.1.1a2 2 0 11-2.8 2.8l-.1-.1a1.7 1.7 0 00-1.8-.3 1.7 1.7 0 00-1 1.5V21a2 2 0 11-4 0v-.1a1.7 1.7 0 00-1.1-1.5 1.7 1.7 0 00-1.8.3l-.1.1a2 2 0 11-2.8-2.8l.1-.1a1.7 1.7 0 00.3-1.8 1.7 1.7 0 00-1.5-1H3a2 2 0 110-4h.1a1.7 1.7 0 001.5-1.1 1.7 1.7 0 00-.3-1.8l-.1-.1a2 2 0 112.8-2.8l.1.1a1.7 1.7 0 001.8.3H9a1.7 1.7 0 001-1.5V3a2 2 0 114 0v.1a1.7 1.7 0 001 1.5 1.7 1.7 0 001.8-.3l.1-.1a2 2 0 112.8 2.8l-.1.1a1.7 1.7 0 00-.3 1.8V9a1.7 1.7 0 001.5 1H21a2 2 0 110 4h-.1a1.7 1.7 0 00-1.5 1z"/>'),
  calendrier: ic('<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>'),
  infini: ic('<path d="M7 9c-3 0-4 1.5-4 3s1 3 4 3c4 0 6-6 10-6 3 0 4 1.5 4 3s-1 3-4 3c-4 0-6-6-10-6z"/>'),
  croix: ic('<path d="M6 6l12 12M18 6L6 18"/>'),
  coche: ic('<path d="M5 12.5l4.5 4.5L19 7"/>'),
  rejouer: ic('<path d="M4 4v6h6"/><path d="M5.5 15a7.5 7.5 0 101.8-7.8L4 10"/>'),
  carte: ic('<path d="M9 4L3 6v14l6-2 6 2 6-2V4l-6 2z"/><path d="M9 4v14M15 6v14"/>'),
  suivant: ic('<path d="M5 12h14M13 6l6 6-6 6"/>'),
  medaille: ic('<circle cx="12" cy="15" r="6"/><path d="M8.5 3h7L13 9.4M11 9.4L8.5 3"/><path d="M12 12.5l.9 1.8 2 .3-1.4 1.4.3 2-1.8-1-1.8 1 .3-2-1.4-1.4 2-.3z" fill="currentColor"/>'),
} as const;

/** Icônes des objectifs (pleines, colorées). */
export function iconeObjectif(type: string): string {
  switch (type) {
    case 'score':
      return '<svg viewBox="0 0 24 24" class="icone"><path d="M12 2.5l2.9 6 6.6.8-4.9 4.5 1.3 6.5L12 17l-5.9 3.3 1.3-6.5L2.5 9.3l6.6-.8z" fill="#e8b44c"/></svg>';
    case 'or':
      return '<svg viewBox="0 0 24 24" class="icone"><circle cx="12" cy="12" r="9" fill="#e8b44c"/><circle cx="12" cy="12" r="6" fill="none" stroke="#8a5a12" stroke-width="1.5"/><path d="M12 8.5l1 2.2 2.4.2-1.8 1.6.6 2.4L12 13.6l-2.2 1.3.6-2.4-1.8-1.6 2.4-.2z" fill="#8a5a12"/></svg>';
    case 'encre':
      return '<svg viewBox="0 0 24 24" class="icone"><path d="M12 3c3 4.5 6 7.5 6 11a6 6 0 01-12 0c0-3.5 3-6.5 6-11z" fill="#2f4f9e"/><ellipse cx="9.8" cy="13" rx="1.6" ry="2.4" fill="#fff" opacity="0.4"/></svg>';
    case 'plomb':
      return '<svg viewBox="0 0 24 24" class="icone"><path d="M7 9h10l3 11H4z" fill="#6f7a90"/><circle cx="12" cy="6" r="3" fill="none" stroke="#6f7a90" stroke-width="2"/><path d="M9 14h6" stroke="#3c4252" stroke-width="1.6"/></svg>';
    case 'cire':
      return '<svg viewBox="0 0 24 24" class="icone"><path d="M12 2.5l2.2 1.6 2.7-.2 1 2.5 2.4 1.3-.5 2.7 1.3 2.4-1.9 2 .1 2.7-2.6.7-1.4 2.3-2.6-.8-2.5 1.1-1.6-2.2-2.7-.5-.2-2.7L3.4 13l1.1-2.5-.7-2.6 2.3-1.4.7-2.6 2.7.2z" fill="#d8452f"/><circle cx="12" cy="12" r="4.5" fill="none" stroke="#7c1d12" stroke-width="1.4"/></svg>';
    case 'long':
      return '<svg viewBox="0 0 24 24" class="icone"><rect x="2" y="8" width="20" height="8" rx="2" fill="#7fc8a9"/><path d="M6 12h12M15 9.5L18 12l-3 2.5" stroke="#0d3326" stroke-width="1.6" fill="none" stroke-linecap="round"/></svg>';
    case 'rime':
      return '<svg viewBox="0 0 24 24" class="icone"><path d="M4 9a8 8 0 0116 0" stroke="#a98bf0" stroke-width="2.2" fill="none" stroke-linecap="round"/><path d="M7 12a5 5 0 0110 0" stroke="#a98bf0" stroke-width="2.2" fill="none" stroke-linecap="round" opacity="0.7"/><circle cx="12" cy="17" r="2.5" fill="#a98bf0"/></svg>';
    default:
      return '';
  }
}
