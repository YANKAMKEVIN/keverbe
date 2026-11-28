import { centre, etendue } from '../core/hex';
import type { Deplacement, Effet, Plateau, Tuile } from '../core/plateau';
import { SelectionChemin } from '../core/selection';
import { s } from './dom';
import { DEFS_PLATEAU, HAUT, R, dessinerTuile, points, tache } from './plateauDessin';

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

export class VuePlateau {
  readonly svg: SVGSVGElement;
  private readonly plateau: Plateau;
  private readonly opts: OptionsVue;
  private readonly gTuiles: SVGGElement;
  private readonly gEncre: SVGGElement;
  private readonly gTrait: SVGGElement;
  private readonly elements = new Map<number, SVGGElement>();
  private readonly sel: SelectionChemin;
  private glisse = false;
  private pointeurActif: number | null = null;
  private depart: number | null = null;
  private bougeDepuisDepart = false;
  verrou = false;
  modeDesignation = false;

  constructor(conteneur: HTMLElement, plateau: Plateau, opts: OptionsVue) {
    this.plateau = plateau;
    this.opts = opts;
    this.sel = new SelectionChemin(plateau);
    const e = etendue(plateau);
    const marge = 8;
    this.svg = s('svg', {
      viewBox: `${-marge} ${-marge} ${e.largeur * R + 2 * marge} ${e.hauteur * R + 2 * marge + 6}`,
      class: 'plateau',
      role: 'grid',
      'aria-label': 'Plateau de lettres',
    });
    this.svg.innerHTML = DEFS_PLATEAU;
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
    dessinerTuile(interieur, t);
    const p = this.pos(i);
    this.placer(g, p.x, p.y);
    this.elements.set(t.id, g);
    g.dataset.idx = String(i);
    return g;
  }

  /** Redessine une tuile (cire fissurée, bonus créé, joker). */
  rafraichir(id: number): void {
    const g = this.elements.get(id);
    const t = this.plateau.tuiles.find((x) => x?.id === id);
    if (!g || !t) return;
    dessinerTuile(g.firstChild as SVGGElement, t);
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
    return this.sel.chemin;
  }

  private get chemin(): readonly number[] {
    return this.sel.chemin;
  }

  definirSelection(chemin: readonly number[], statut: StatutSelection = 'neutre'): void {
    this.sel.definir(chemin);
    this.dessinerSelection(statut);
  }

  dessinerSelection(statut: StatutSelection): void {
    const choisis = new Set(this.chemin);
    for (const g of this.elements.values()) {
      // data-idx suit la case de chaque tuile (mis à jour à chaque déplacement).
      const sel = choisis.has(Number(g.dataset.idx));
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
    this.sel.vider();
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
    const r = this.sel.ajouter(i);
    if (r === 'ajoutee') this.opts.onSelectionTuile(this.chemin.length - 1);
    if (r) this.opts.onChange(this.chemin);
    return r !== null;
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
      const avant = this.chemin.length;
      // Mode « appuis successifs » : une sélection en cours se prolonge ou se valide.
      const r = this.sel.appui(i, this.glisse);
      if (r === 'soumettre') {
        this.depart = null;
        this.opts.onSoumettre(this.chemin);
        return;
      }
      if (r === 'ajoutee') this.opts.onSelectionTuile(this.chemin.length - 1);
      else if (r === 'nouvelle' && this.chemin.length > 0) this.opts.onSelectionTuile(0);
      // Toujours notifier (même un chemin vidé sur une case injouable, pour effacer l'aperçu).
      if (r !== 'nouvelle' || this.chemin.length > 0 || avant > 0) this.opts.onChange(this.chemin);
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
