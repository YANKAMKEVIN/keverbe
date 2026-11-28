/** Particules légères sur un canvas plein écran ; la boucle ne tourne que s'il y a des particules. */
interface Particule {
  x: number; y: number; vx: number; vy: number; vie: number; duree: number; taille: number; couleur: string; forme: 'rond' | 'eclat' | 'etoile'; rot: number; vr: number;
}

export class Effets {
  private readonly ctx: CanvasRenderingContext2D;
  private readonly particules: Particule[] = [];
  private enCours = false;
  private dernier = 0;
  reduit = false;

  constructor(canvas: HTMLCanvasElement) {
    this.ctx = canvas.getContext('2d')!;
    const resize = (): void => {
      const r = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.floor(window.innerWidth * r);
      canvas.height = Math.floor(window.innerHeight * r);
      this.ctx.setTransform(r, 0, 0, r, 0, 0);
    };
    resize();
    window.addEventListener('resize', resize);
  }

  eclat(x: number, y: number, couleurs: readonly string[], n = 14, force = 1): void {
    if (this.reduit) n = Math.ceil(n / 3);
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2;
      const v = (60 + Math.random() * 180) * force;
      this.particules.push({
        x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 80 * force, vie: 0, duree: 0.6 + Math.random() * 0.6,
        taille: 2 + Math.random() * 4, couleur: couleurs[i % couleurs.length]!, forme: i % 3 === 0 ? 'eclat' : 'rond',
        rot: Math.random() * 6, vr: (Math.random() - 0.5) * 12,
      });
    }
    this.lancer();
  }

  confettis(couleurs: readonly string[], n = 90): void {
    const w = window.innerWidth;
    for (let i = 0; i < (this.reduit ? 25 : n); i++) {
      this.particules.push({
        x: Math.random() * w, y: -20 - Math.random() * 200, vx: (Math.random() - 0.5) * 80, vy: 60 + Math.random() * 120, vie: 0,
        duree: 2.5 + Math.random() * 1.5, taille: 4 + Math.random() * 5, couleur: couleurs[i % couleurs.length]!,
        forme: i % 4 === 0 ? 'etoile' : 'eclat', rot: Math.random() * 6, vr: (Math.random() - 0.5) * 8,
      });
    }
    this.lancer();
  }

  private readonly suivante = (t: number): void => this.boucle(t);

  /** Particules actives (suivi des performances, tests). */
  get actives(): number {
    return this.particules.length;
  }

  private lancer(): void {
    if (this.enCours) return;
    this.enCours = true;
    this.dernier = performance.now();
    requestAnimationFrame(this.suivante);
  }

  private boucle(t: number): void {
    const dt = Math.min(0.05, (t - this.dernier) / 1000);
    this.dernier = t;
    const ctx = this.ctx;
    ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);
    // Compactage en place : aucune allocation de tableau par image.
    let vivantes = 0;
    for (const p of this.particules) {
      p.vie += dt;
      if (p.vie < p.duree) this.particules[vivantes++] = p;
    }
    this.particules.length = vivantes;
    for (const p of this.particules) {
      p.vy += 420 * dt * (p.forme === 'rond' ? 1 : 0.35);
      p.vx *= 0.985;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.rot += p.vr * dt;
      const a = 1 - p.vie / p.duree;
      ctx.globalAlpha = Math.max(0, a);
      ctx.fillStyle = p.couleur;
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot);
      if (p.forme === 'rond') {
        ctx.beginPath();
        ctx.arc(0, 0, p.taille * (0.5 + a * 0.5), 0, Math.PI * 2);
        ctx.fill();
      } else if (p.forme === 'eclat') {
        ctx.fillRect(-p.taille / 2, -p.taille / 4, p.taille, p.taille / 2);
      } else {
        ctx.beginPath();
        for (let k = 0; k < 8; k++) {
          const r = k % 2 === 0 ? p.taille : p.taille * 0.4;
          ctx.lineTo(Math.cos((k * Math.PI) / 4) * r, Math.sin((k * Math.PI) / 4) * r);
        }
        ctx.fill();
      }
      ctx.restore();
    }
    ctx.globalAlpha = 1;
    if (this.particules.length > 0) requestAnimationFrame(this.suivante);
    else this.enCours = false;
  }
}
