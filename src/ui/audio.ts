/**
 * Sons synthétisés (Web Audio) : aucun fichier à charger, rendu net sur mobile.
 * Ambiance : bois, cloches et papier, en gamme pentatonique de ré majeur.
 */
const GAMME = [293.66, 329.63, 369.99, 440, 493.88, 587.33, 659.25, 739.99, 880, 987.77, 1174.66, 1318.51];

export class Audio {
  private ctx: AudioContext | null = null;
  private maitre: GainNode | null = null;
  private busMusique: GainNode | null = null;
  private minuterieMusique: number | null = null;
  son = true;
  musique = true;

  /** Bruits blancs déjà calculés, par durée (un seul tampon par sorte de bruit). */
  private readonly bruits = new Map<number, AudioBuffer>();
  /** Vrai dès le premier geste de l'utilisateur (avant, le contexte préparé reste muet). */
  private deverrouille = false;
  private repriseEnCours = false;
  /** Appli en arrière-plan ou onglet caché (la WebView Android ne met pas toujours document.hidden à jour). */
  private enVeille = false;

  /**
   * Prépare le contexte audio hors de tout geste (écran titre au repos) : la création est
   * l'étape coûteuse (de l'ordre de 100 ms sur un téléphone moyen). Le contexte naît
   * « suspendu », comme l'exige la politique d'autoplay ; aucun son ne sort avant
   * `deverrouiller()`, appelé sur un vrai geste de l'utilisateur.
   */
  preparer(): boolean {
    if (this.ctx) return false;
    const C = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!C) return false;
    let ctx: AudioContext;
    try {
      ctx = new C();
    } catch {
      return false;
    }
    this.ctx = ctx;
    this.maitre = ctx.createGain();
    this.maitre.gain.value = 0.55;
    const comp = ctx.createDynamicsCompressor();
    this.maitre.connect(comp).connect(ctx.destination);
    this.busMusique = ctx.createGain();
    this.busMusique.gain.value = 0.22;
    this.busMusique.connect(this.maitre);
    // Les bruits du jeu (clic, papier, cire, plomb) sont calculés ici une fois pour toutes.
    for (const d of [0.04, 0.12, 0.15, 0.2]) this.tamponBruit(d);
    return true;
  }

  /** À appeler sur un geste de l'utilisateur (politique d'autoplay) : ne fait que reprendre le contexte préparé. */
  deverrouiller(): void {
    if (!this.ctx) this.preparer();
    const ctx = this.ctx;
    if (!ctx) return;
    this.deverrouille = true;
    if (ctx.state === 'running') {
      if (this.musique && !this.enVeille) this.demarrerMusique();
      return;
    }
    if (this.repriseEnCours) return;
    this.repriseEnCours = true;
    ctx.resume().then(
      () => {
        this.repriseEnCours = false;
        // Passé en arrière-plan pendant la reprise : la musique attend le retour.
        if (this.musique && ctx.state === 'running' && !this.enVeille && !document.hidden) this.demarrerMusique();
      },
      () => {
        this.repriseEnCours = false;
      },
    );
  }

  /** État du contexte audio (tests et suivi) : absent, suspendu ou en marche. */
  get etat(): AudioContextState | 'absent' {
    return this.ctx?.state ?? 'absent';
  }

  private note(freq: number, debut: number, duree: number, type: OscillatorType, volume: number, sortie?: AudioNode): void {
    const ctx = this.ctx;
    if (!ctx || !this.maitre) return;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = type;
    o.frequency.value = freq;
    g.gain.setValueAtTime(0, debut);
    g.gain.linearRampToValueAtTime(volume, debut + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, debut + duree);
    o.connect(g).connect(sortie ?? this.maitre);
    o.start(debut);
    o.stop(debut + duree + 0.05);
  }

  /** Bois tendre : fondamentale + harmonique brève. */
  private bois(freq: number, t: number, vol = 0.32): void {
    this.note(freq, t, 0.35, 'sine', vol);
    this.note(freq * 4.01, t, 0.06, 'sine', vol * 0.25);
  }

  private cloche(freq: number, t: number, vol = 0.18): void {
    this.note(freq, t, 1.2, 'sine', vol);
    this.note(freq * 2.76, t, 0.6, 'sine', vol * 0.35);
    this.note(freq * 5.4, t, 0.25, 'sine', vol * 0.15);
  }

  /** Bruit blanc qui s'éteint (enveloppe quadratique), calculé une seule fois par durée. */
  private tamponBruit(duree: number): AudioBuffer | null {
    const ctx = this.ctx;
    if (!ctx) return null;
    let buf = this.bruits.get(duree);
    if (!buf) {
      const n = Math.floor(ctx.sampleRate * duree);
      buf = ctx.createBuffer(1, n, ctx.sampleRate);
      const d = buf.getChannelData(0);
      for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n) ** 2;
      this.bruits.set(duree, buf);
    }
    return buf;
  }

  private bruit(t: number, duree: number, vol: number, frequence: number): void {
    const ctx = this.ctx;
    const buf = this.tamponBruit(duree);
    if (!ctx || !this.maitre || !buf) return;
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const f = ctx.createBiquadFilter();
    f.type = 'bandpass';
    f.frequency.value = frequence;
    const g = ctx.createGain();
    g.gain.value = vol;
    src.connect(f).connect(g).connect(this.maitre);
    src.start(t);
  }

  private get t(): number {
    return this.ctx?.currentTime ?? 0;
  }

  private actif(): boolean {
    // Contexte en marche, ou en train de reprendre sur le geste en cours (le son part dès la reprise).
    // Jamais avant le premier geste : un contexte seulement préparé reste muet.
    return this.son && this.ctx !== null && this.deverrouille && (this.ctx.state === 'running' || this.repriseEnCours);
  }

  selection(rang: number): void {
    if (!this.actif()) return;
    this.bois(GAMME[Math.min(rang, GAMME.length - 1)]!, this.t, 0.26);
  }

  valide(longueur: number): void {
    if (!this.actif()) return;
    const t = this.t;
    const notes = [0, 2, 4, 5, 7, 9].slice(0, Math.min(6, longueur - 1));
    notes.forEach((k, i) => this.bois(GAMME[k]! * 2, t + i * 0.05, 0.2));
    this.bruit(t, 0.12, 0.25, 2400);
  }

  refus(): void {
    if (!this.actif()) return;
    const t = this.t;
    this.note(146.83, t, 0.25, 'triangle', 0.3);
    this.note(138.59, t + 0.07, 0.25, 'triangle', 0.25);
  }

  or(): void {
    if (!this.actif()) return;
    this.cloche(1760, this.t, 0.12);
  }

  rime(serie: number): void {
    if (!this.actif()) return;
    const t = this.t;
    [0, 4, 7].forEach((k, i) => this.cloche(GAMME[k]! * (1 + serie * 0.12), t + i * 0.07, 0.1));
  }

  plomb(): void {
    if (!this.actif()) return;
    this.note(73.42, this.t, 0.5, 'sine', 0.5);
    this.bruit(this.t, 0.2, 0.3, 300);
  }

  cire(): void {
    if (!this.actif()) return;
    this.bruit(this.t, 0.15, 0.5, 1200);
  }

  special(): void {
    if (!this.actif()) return;
    const t = this.t;
    for (let i = 0; i < 6; i++) this.cloche(GAMME[i * 2 % GAMME.length]! * 2, t + i * 0.04, 0.07);
  }

  victoire(): void {
    if (!this.actif()) return;
    const t = this.t;
    [0, 2, 4, 5, 7, 9, 10].forEach((k, i) => this.bois(GAMME[k]!, t + i * 0.09, 0.3));
    [5, 7, 9].forEach((k) => this.cloche(GAMME[k]!, t + 0.75, 0.12));
  }

  defaite(): void {
    if (!this.actif()) return;
    const t = this.t;
    [7, 4, 2, 0].forEach((k, i) => this.bois(GAMME[k]! / 2, t + i * 0.16, 0.28));
  }

  etoile(rang: number): void {
    if (!this.actif()) return;
    this.cloche(GAMME[4 + rang * 2]! * 2, this.t, 0.14);
  }

  clic(): void {
    if (!this.actif()) return;
    this.bruit(this.t, 0.04, 0.35, 3200);
  }

  /**
   * Onglet caché : la musique s'arrête et le contexte audio est suspendu
   * (aucun calcul ni minuterie en arrière-plan, batterie préservée).
   */
  mettreEnVeille(veille: boolean): void {
    this.enVeille = veille;
    const ctx = this.ctx;
    if (!ctx || !this.deverrouille) return;
    if (veille) {
      this.arreterMusique();
      ctx.suspend().catch(() => {});
    } else {
      ctx.resume().catch(() => {});
      if (this.musique) this.demarrerMusique();
    }
  }

  /** Vrai tant que la minuterie de musique tourne (tests et suivi). */
  get musiqueEnCours(): boolean {
    return this.minuterieMusique !== null;
  }

  /* ---------- Musique générative ---------- */

  reglerMusique(active: boolean): void {
    this.musique = active;
    if (active && this.deverrouille && !this.enVeille) this.demarrerMusique();
    else this.arreterMusique();
  }

  private demarrerMusique(): void {
    if (!this.ctx || this.minuterieMusique !== null) return;
    const accords = [[0, 2, 4], [3, 5, 7], [1, 3, 5], [2, 4, 6]];
    let mesure = 0;
    const tempo = 0.62;
    const jouerMesure = (): void => {
      const ctx = this.ctx;
      if (!ctx || !this.busMusique || !this.musique) return;
      if (ctx.state !== 'running') return;
      const t = ctx.currentTime + 0.05;
      const acc = accords[Math.floor(mesure / 2) % accords.length]!;
      // Nappe douce.
      for (const k of acc) this.note(GAMME[k]! / 2, t, tempo * 4.2, 'sine', 0.09, this.busMusique);
      // Pincements aléatoires mais doux.
      for (let b = 0; b < 4; b++) {
        if (Math.random() < 0.55) {
          const k = acc[Math.floor(Math.random() * acc.length)]! + (Math.random() < 0.5 ? 5 : 0);
          this.note(GAMME[Math.min(k, GAMME.length - 1)]!, t + b * tempo, 0.9, 'triangle', 0.07, this.busMusique);
        }
      }
      mesure++;
    };
    jouerMesure();
    this.minuterieMusique = window.setInterval(jouerMesure, tempo * 4 * 1000);
  }

  private arreterMusique(): void {
    if (this.minuterieMusique !== null) window.clearInterval(this.minuterieMusique);
    this.minuterieMusique = null;
  }
}
