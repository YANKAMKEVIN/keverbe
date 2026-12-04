import { choisirCoup } from '../../../core/bot';
import { attendre, h } from '../../dom';
import type { ContexteJeu } from './contexte';

const MAIN = '<svg viewBox="0 0 40 48"><path d="M14 4a4 4 0 018 0v16l9 2c3 .7 5 3.5 4.5 6.5L33 42H14L6 30a3.6 3.6 0 015.5-4.5L14 28z" fill="#efe8d8" stroke="#1a1a1a" stroke-width="2.2" stroke-linejoin="round"/></svg>';

/** Main animée qui montre un premier mot (premier niveau). */
export class Tutoriel {
  private main: HTMLElement | null = null;

  constructor(private readonly ctx: ContexteJeu) {}

  async montrer(): Promise<void> {
    const { partie, vue, dicos } = this.ctx;
    const coup = choisirCoup(partie, { vocabulaire: dicos.courants, longueurMax: 4 }, dicos.mots);
    if (!coup) return;
    await attendre(300);
    const pts = coup.chemin.map((i) => vue.positionEcran(i));
    const main = h('div.main-tuto', { html: MAIN });
    this.main = main;
    document.body.append(main);
    const images = pts.map((p, k) => ({ transform: `translate(${p.x - 14}px, ${p.y - 4}px)`, offset: 0.15 + (0.6 * k) / Math.max(1, pts.length - 1) }));
    main.animate(
      [{ transform: images[0]!.transform, opacity: 0, offset: 0 }, ...images.map((x) => ({ ...x, opacity: 1 })), { transform: images[images.length - 1]!.transform, opacity: 0, offset: 1 }],
      { duration: 2600, iterations: Infinity, easing: 'ease-in-out' },
    );
    vue.montrerIndice(coup.chemin);
    // Le mot montré reste éclairé, les autres lettres s'assombrissent jusqu'au premier toucher.
    const { racine } = this.ctx;
    racine.classList.add('tuto');
    racine.addEventListener('pointerdown', () => racine.classList.remove('tuto'), { once: true });
  }

  finir(): void {
    this.ctx.racine.classList.remove('tuto');
    this.main?.remove();
    this.main = null;
  }
}
