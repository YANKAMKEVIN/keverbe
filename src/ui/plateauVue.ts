import { centre, etendue, sontVoisines } from '../core/hex';
import { VALEURS } from '../core/lettres';
import type { Deplacement, Effet, Plateau, Tuile } from '../core/plateau';
import { estSelectionnable } from '../core/plateau';
import { creerRng } from '../core/rng';
import { s } from './dom';

/** Unité de dessin : rayon d'un hexagone en coordonnées SVG. */
const R = 50;
const HAUT = Math.sqrt(3) * R;

export type StatutSelection = 'neutre' | 'valide' | 'deja' | 'inconnu';

export interface OptionsVue {
  /** Multiplicateur de durée des animations (1 = normal). */
  vitesse: number;
  onChange(chemin: readonly number[]): void;
  onSoumettre(chemin: readonly number[]): void;
  onSelectionTuile(rang: number): void;
  /** Mode joker : un appui sur une tuile la désigne au lieu de la sélectionner. */
  onDesigner?: (idx: number) => void;
}

function points(cx: number, cy: number, r: number): string {
  return Array.from({ length: 6 }, (_, k) => {
    const a = (Math.PI / 3) * k;
    return `${(cx + r * Math.cos(a)).toFixed(2)},${(cy + r * Math.sin(a)).toFixed(2)}`;
  }).join(' ');
}

function tache(idx: number, r: number): string {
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

export class VuePlateau {
  readonly svg: SVGSVGElement;
  private readonly plateau: Plateau;
  private readonly opts: OptionsVue;
  private readonly gTuiles: SVGGElement;
  private readonly gEncre: SVGGElement;
  private readonly gTrait: SVGGElement;
  private readonly elements = new Map<number, SVGGElement>();
  private chemin: number[] = [];
  private glisse = false;
  private pointeurActif: number | null = null;
  private depart: number | null = null;
  private bougeDepuisDepart = false;
  verrou = false;
  modeDesignation = false;

  constructor(conteneur: HTMLElement, plateau: Plateau, opts: OptionsVue) {
    this.plateau = plateau;
    this.opts = opts;
    const e = etendue(plateau);
    const marge = 8;
    this.svg = s('svg', {
      viewBox: `${-marge} ${-marge} ${e.largeur * R + 2 * marge} ${e.hauteur * R + 2 * marge + 6}`,
      class: 'plateau',
      role: 'grid',
      'aria-label': 'Plateau de lettres',
    });
    this.svg.innerHTML = `<defs>
      <linearGradient id="t-papier" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fffaf0"/><stop offset="1" stop-color="#eadcbc"/></linearGradient>
      <linearGradient id="t-choisi" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff3cf"/><stop offset="1" stop-color="#f1c869"/></linearGradient>
      <linearGradient id="t-valide" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#e9ffe9"/><stop offset="1" stop-color="#8fdba6"/></linearGradient>
      <linearGradient id="t-deja" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#eef0f7"/><stop offset="1" stop-color="#b4bdd6"/></linearGradient>
      <linearGradient id="t-or" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff0b8"/><stop offset="0.55" stop-color="#ebb64a"/><stop offset="1" stop-color="#c0821f"/></linearGradient>
      <linearGradient id="t-plomb" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#8d97ab"/><stop offset="1" stop-color="#4a5266"/></linearGradient>
      <radialGradient id="t-cire" cx="0.4" cy="0.35" r="0.7"><stop offset="0" stop-color="#f06a50"/><stop offset="1" stop-color="#a32a1b"/></radialGradient>
      <radialGradient id="t-lueur" cx="0.5" cy="0.5" r="0.5"><stop offset="0" stop-color="#fff6d0" stop-opacity="0.9"/><stop offset="1" stop-color="#fff6d0" stop-opacity="0"/></radialGradient>
    </defs>`;
    const gCases = s('g', { class: 'cases' });
    for (let i = 0; i < plateau.actives.length; i++) {
      if (!plateau.actives[i]) continue;
      const c = centre(plateau, i);
      gCases.append(s('polygon', { points: points(c.x * R, c.y * R + 3, R - 1), class: 'case' }));
    }
    this.gTuiles = s('g', { class: 'tuiles' });
    this.gEncre = s('g', { class: 'encres' });
    this.gTrait = s('g', { class: 'trait' });
    this.svg.append(gCases, this.gTuiles, this.gEncre, this.gTrait);
    conteneur.append(this.svg);
    for (let i = 0; i < plateau.tuiles.length; i++) {
      const t = plateau.tuiles[i];
      if (t) this.gTuiles.append(this.creerTuile(t, i));
    }
    this.majEncre();
    this.installerEntrees();
  }

  /* ---------------- Dessin ---------------- */

  private pos(i: number): { x: number; y: number } {
    const c = centre(this.plateau, i);
    return { x: c.x * R, y: c.y * R };
  }

  private placer(g: SVGGElement, x: number, y: number): void {
    g.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`;
  }

  private creerTuile(t: Tuile, i: number): SVGGElement {
    const g = s('g', { class: 'tuile', 'data-id': t.id });
    const interieur = s('g', { class: 'interieur' });
    g.append(interieur);
    this.dessinerTuile(interieur, t);
    const p = this.pos(i);
    this.placer(g, p.x, p.y);
    this.elements.set(t.id, g);
    g.dataset.idx = String(i);
    return g;
  }

  private dessinerTuile(interieur: SVGGElement, t: Tuile): void {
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
        s('polygon', { points: points(0, 0, r - 6), fill: 'none', stroke: '#c4cbd9', 'stroke-opacity': 0.25 }),
      );
      const poids = s('g', { class: 'poids' });
      poids.innerHTML = '<circle cx="0" cy="-13" r="7" fill="none" stroke="#2b3040" stroke-width="4"/><path d="M-16 -4 H16 L22 20 H-22 Z" fill="#2b3040"/><path d="M-9 8 H9" stroke="#8d97ab" stroke-width="2.5" stroke-linecap="round"/>';
      interieur.append(poids);
      return;
    }
    interieur.append(
      s('polygon', { points: points(0, 5, r), class: t.or ? 'ombre-or' : 'ombre' }),
      s('polygon', { points: points(0, 0, r), fill: t.or ? 'url(#t-or)' : 'url(#t-papier)', class: 'corps' }),
      s('polygon', { points: points(0, 0, r - 5), class: 'filet' }),
    );
    if (t.special) {
      interieur.append(s('circle', { cx: 0, cy: 0, r: r, fill: 'url(#t-lueur)', class: 'lueur' }));
      const marque = s('g', { class: `marque ${t.special}`, transform: 'translate(-24,-22)' });
      marque.innerHTML = t.special === 'etoile'
        ? '<path d="M0 -10 L2.6 -2.6 L10 0 L2.6 2.6 L0 10 L-2.6 2.6 L-10 0 L-2.6 -2.6 Z" fill="#e4573d"/>'
        : '<path d="M0 -11 L6 -4 H2 V4 H6 L0 11 L-6 4 H-2 V-4 H-6 Z" fill="#2f4f9e"/>';
      interieur.append(marque);
    }
    const lettre = s('text', {
      x: 0, y: t.face === 'QU' ? 12 : 15, 'text-anchor': 'middle', class: `lettre${t.face === 'QU' ? ' qu' : ''}`,
    }, t.face === 'QU' ? 'Qu' : t.face);
    interieur.append(lettre);
    interieur.append(s('text', { x: 24, y: 30, 'text-anchor': 'middle', class: 'valeur' }, String(VALEURS[t.face] * (t.or ? 2 : 1))));
    if (t.cire > 0) {
      const cire = s('g', { class: 'cire' });
      cire.innerHTML = `<polygon points="${points(0, 0, r)}" fill="#7c1d12" opacity="0.38"/>
        <polygon points="${SCEAU}" fill="url(#t-cire)" transform="translate(0,2)"/>
        <circle cx="0" cy="2" r="17" fill="none" stroke="#7c1d12" stroke-width="2" opacity="0.6"/>
        ${t.cire === 1 ? '<path d="M-20 -10 L-6 -2 L-10 8 L2 14 M8 -18 L4 -6 L14 2" stroke="#3b0a04" stroke-width="2.4" fill="none" stroke-linecap="round"/>' : ''}
        <text x="0" y="12" text-anchor="middle" class="lettre-cire">${t.face === 'QU' ? 'Qu' : t.face}</text>`;
      interieur.append(cire);
    }
  }

  /** Redessine une tuile (cire fissurée, bonus créé, joker). */
  rafraichir(id: number): void {
    const g = this.elements.get(id);
    const t = this.plateau.tuiles.find((x) => x?.id === id);
    if (!g || !t) return;
    this.dessinerTuile(g.firstChild as SVGGElement, t);
  }

  majEncre(): void {
    this.gEncre.innerHTML = '';
    for (let i = 0; i < this.plateau.encre.length; i++) {
      const couches = this.plateau.encre[i]!;
      if (couches <= 0) continue;
      const p = this.pos(i);
      this.gEncre.append(s('path', {
        d: tache(i, R * (couches > 1 ? 0.72 : 0.58)),
        transform: `translate(${p.x.toFixed(1)},${p.y.toFixed(1)})`,
        class: `tache couche-${Math.min(couches, 2)}`,
      }));
    }
  }

  /* ---------------- Sélection ---------------- */

  get selection(): readonly number[] {
    return this.chemin;
  }

  definirSelection(chemin: readonly number[], statut: StatutSelection = 'neutre'): void {
    this.chemin = [...chemin];
    this.dessinerSelection(statut);
  }

  dessinerSelection(statut: StatutSelection): void {
    const choisis = new Set(this.chemin);
    for (const [id, g] of this.elements) {
      const idx = this.plateau.tuiles.findIndex((t) => t?.id === id);
      const sel = choisis.has(idx);
      g.classList.toggle('choisie', sel);
      g.classList.toggle('statut-valide', sel && statut === 'valide');
      g.classList.toggle('statut-deja', sel && statut === 'deja');
    }
    this.gTrait.innerHTML = '';
    if (this.chemin.length >= 2) {
      const pts = this.chemin.map((i) => {
        const p = this.pos(i);
        return `${p.x.toFixed(1)},${p.y.toFixed(1)}`;
      });
      this.gTrait.append(s('polyline', { points: pts.join(' '), class: `ligne ${statut}` }));
    }
    for (const i of this.chemin.slice(-1)) {
      const p = this.pos(i);
      this.gTrait.append(s('circle', { cx: p.x, cy: p.y, r: 9, class: `tete ${statut}` }));
    }
  }

  effacerSelection(): void {
    this.chemin = [];
    this.dessinerSelection('neutre');
  }

  montrerIndice(chemin: readonly number[]): void {
    for (const [k, i] of chemin.entries()) {
      const id = this.plateau.tuiles[i]?.id;
      const g = id !== undefined ? this.elements.get(id) : undefined;
      if (!g) continue;
      g.style.setProperty('--rang', String(k));
      g.classList.remove('indice');
      void g.getBoundingClientRect();
      g.classList.add('indice');
    }
  }

  effacerIndice(): void {
    for (const g of this.elements.values()) g.classList.remove('indice');
  }

  secouer(chemin: readonly number[]): void {
    for (const i of chemin) {
      const id = this.plateau.tuiles[i]?.id;
      const g = id !== undefined ? this.elements.get(id) : undefined;
      if (!g) continue;
      g.classList.remove('secousse');
      void g.getBoundingClientRect();
      g.classList.add('secousse');
    }
  }

  /* ---------------- Animations ---------------- */

  private duree(ms: number): number {
    return ms * this.opts.vitesse;
  }

  /** Joue l'effet d'un mot : disparition, chute, apparitions, plombs livrés. */
  async animer(effet: Effet): Promise<void> {
    const v = this.opts.vitesse;
    // 1. Disparition des tuiles retirées (et des plombs livrés).
    const ordre = new Map(effet.retirees.map((r, k) => [r.id, k]));
    for (const r of effet.retirees) {
      const g = this.elements.get(r.id);
      if (!g) continue;
      g.style.setProperty('--delai', `${this.duree((ordre.get(r.id) ?? 0) * 35)}ms`);
      g.classList.add(r.raison === 'mot' ? 'disparait' : 'explose');
    }
    for (const c of effet.cire) this.rafraichir(c.id);
    if (effet.cire.length) for (const c of effet.cire) this.elements.get(c.id)?.classList.add('fissure');
    await new Promise((res) => setTimeout(res, this.duree(260 + effet.retirees.length * 35)));
    for (const r of effet.retirees) {
      this.elements.get(r.id)?.remove();
      this.elements.delete(r.id);
    }
    this.majEncre();
    // 2. Chute et apparitions vers les positions finales.
    let maxDelai = 0;
    const finales = new Map<number, number>();
    this.plateau.tuiles.forEach((t, i) => {
      if (t) finales.set(t.id, i);
    });
    const departs = new Map<number, number>();
    for (const d of effet.deplacements) if (!departs.has(d.id)) departs.set(d.id, d.de);
    for (const a of effet.apparitions) {
      if (!finales.has(a.tuile.id) && !effet.plombsLivres.some((p) => p.id === a.tuile.id)) continue;
      const g = this.creerTuile(a.tuile, a.idx);
      const p = this.pos(a.idx);
      g.style.transition = 'none';
      this.placer(g, p.x, p.y - a.depuis * HAUT - HAUT * 0.6);
      g.classList.add('nouvelle');
      this.gTuiles.append(g);
    }
    void this.svg.getBoundingClientRect();
    for (const [id, g] of this.elements) {
      const fin = finales.get(id);
      const livre = effet.plombsLivres.find((p) => p.id === id);
      const cible = fin ?? livre?.idx;
      if (cible === undefined) continue;
      const de = departs.get(id);
      const pf = this.pos(cible);
      const distance = de !== undefined ? Math.abs(pf.y - this.pos(de).y) / HAUT : g.classList.contains('nouvelle') ? 2 : 0;
      const col = Math.floor(cible / this.plateau.lignes);
      const delai = this.duree(col * 18 + (g.classList.contains('nouvelle') ? 60 : 0));
      const duree = this.duree(170 + 55 * Math.min(distance, 8));
      maxDelai = Math.max(maxDelai, delai + duree);
      g.style.transition = `transform ${duree}ms cubic-bezier(.33,1.35,.55,1) ${delai}ms`;
      this.placer(g, pf.x, pf.y);
      g.dataset.idx = String(cible);
      g.classList.remove('nouvelle');
    }
    await new Promise((res) => setTimeout(res, maxDelai + 20 * v));
    // 3. Plombs livrés : ils s'enfoncent et disparaissent.
    if (effet.plombsLivres.length) {
      for (const p of effet.plombsLivres) this.elements.get(p.id)?.classList.add('livre');
      await new Promise((res) => setTimeout(res, this.duree(420)));
      for (const p of effet.plombsLivres) {
        this.elements.get(p.id)?.remove();
        this.elements.delete(p.id);
      }
    }
    if (effet.specialCree) {
      this.rafraichir(effet.specialCree.id);
      this.elements.get(effet.specialCree.id)?.classList.add('naissance');
    }
    this.resynchroniser();
  }

  async animerDeplacements(dep: readonly Deplacement[]): Promise<void> {
    let max = 0;
    for (const d of dep) {
      const g = this.elements.get(d.id);
      if (!g) continue;
      const p = this.pos(d.vers);
      const delai = this.duree(Math.random() * 120);
      const duree = this.duree(380);
      max = Math.max(max, delai + duree);
      g.style.transition = `transform ${duree}ms cubic-bezier(.5,0,.3,1.3) ${delai}ms`;
      this.placer(g, p.x, p.y);
      g.dataset.idx = String(d.vers);
    }
    await new Promise((res) => setTimeout(res, max + 20));
    this.resynchroniser();
  }

  /** Garantit que l'affichage correspond exactement à l'état (filet de sécurité). */
  resynchroniser(): void {
    const vus = new Set<number>();
    this.plateau.tuiles.forEach((t, i) => {
      if (!t) return;
      vus.add(t.id);
      let g = this.elements.get(t.id);
      if (!g) {
        g = this.creerTuile(t, i);
        this.gTuiles.append(g);
      }
      if (g.dataset.idx !== String(i)) {
        const p = this.pos(i);
        this.placer(g, p.x, p.y);
        g.dataset.idx = String(i);
      }
    });
    for (const [id, g] of this.elements) {
      if (!vus.has(id)) {
        g.remove();
        this.elements.delete(id);
      }
    }
  }

  /** Position écran (px) du centre d'une case : effets et robot de test. */
  positionEcran(i: number): { x: number; y: number } {
    const p = this.pos(i);
    const pt = this.svg.createSVGPoint();
    pt.x = p.x;
    pt.y = p.y;
    const m = this.svg.getScreenCTM();
    if (!m) return { x: 0, y: 0 };
    const r = pt.matrixTransform(m);
    return { x: r.x, y: r.y };
  }

  /* ---------------- Entrées tactiles et souris ---------------- */

  private caseSous(ev: PointerEvent, tolerance: number): number | null {
    const m = this.svg.getScreenCTM();
    if (!m) return null;
    const pt = this.svg.createSVGPoint();
    pt.x = ev.clientX;
    pt.y = ev.clientY;
    const p = pt.matrixTransform(m.inverse());
    let meilleur: number | null = null;
    let dMin = Infinity;
    for (let i = 0; i < this.plateau.tuiles.length; i++) {
      if (!this.plateau.tuiles[i]) continue;
      const c = this.pos(i);
      const d = Math.hypot(c.x - p.x, c.y - p.y);
      if (d < dMin) {
        dMin = d;
        meilleur = i;
      }
    }
    return dMin <= R * tolerance ? meilleur : null;
  }

  private ajouter(i: number): boolean {
    const t = this.plateau.tuiles[i] ?? null;
    if (!estSelectionnable(t)) return false;
    const n = this.chemin.length;
    if (n > 0 && this.chemin[n - 1] === i) return false;
    // Retour arrière : revenir sur l'avant-dernière lettre retire la dernière.
    if (n >= 2 && this.chemin[n - 2] === i) {
      this.chemin.pop();
      this.opts.onChange(this.chemin);
      return true;
    }
    if (this.chemin.includes(i)) return false;
    if (n > 0 && !sontVoisines(this.plateau, this.chemin[n - 1]!, i)) return false;
    this.chemin.push(i);
    this.opts.onSelectionTuile(this.chemin.length - 1);
    this.opts.onChange(this.chemin);
    return true;
  }

  private installerEntrees(): void {
    const svg = this.svg;
    svg.addEventListener('pointerdown', (ev) => {
      if (this.verrou || this.pointeurActif !== null) return;
      const i = this.caseSous(ev, 0.95);
      if (i === null) return;
      ev.preventDefault();
      if (this.modeDesignation) {
        this.opts.onDesigner?.(i);
        return;
      }
      this.pointeurActif = ev.pointerId;
      svg.setPointerCapture(ev.pointerId);
      this.bougeDepuisDepart = false;
      this.depart = i;
      const n = this.chemin.length;
      // Mode « appuis successifs » : une sélection en cours se prolonge ou se valide.
      if (n > 0 && !this.glisse) {
        if (this.chemin[n - 1] === i) {
          this.depart = null;
          this.opts.onSoumettre(this.chemin);
          return;
        }
        const k = this.chemin.indexOf(i);
        if (k >= 0) {
          this.chemin.length = k + 1;
          this.opts.onChange(this.chemin);
          return;
        }
        if (sontVoisines(this.plateau, this.chemin[n - 1]!, i) && this.ajouter(i)) return;
      }
      this.chemin = [];
      this.ajouter(i);
    });
    svg.addEventListener('pointermove', (ev) => {
      if (ev.pointerId !== this.pointeurActif || this.verrou || this.depart === null) return;
      // Tolérance réduite pour pouvoir passer en diagonale entre deux cases.
      const i = this.caseSous(ev, 0.72);
      if (i === null || i === this.chemin[this.chemin.length - 1]) return;
      this.bougeDepuisDepart = true;
      this.glisse = true;
      this.ajouter(i);
    });
    const fin = (ev: PointerEvent): void => {
      if (ev.pointerId !== this.pointeurActif) return;
      this.pointeurActif = null;
      if (this.glisse && this.bougeDepuisDepart) {
        this.glisse = false;
        if (ev.type === 'pointercancel') {
          this.effacerSelection();
          this.opts.onChange(this.chemin);
        } else if (this.chemin.length > 0) this.opts.onSoumettre(this.chemin);
      }
      this.glisse = false;
      this.depart = null;
    };
    svg.addEventListener('pointerup', fin);
    svg.addEventListener('pointercancel', fin);
  }
}
