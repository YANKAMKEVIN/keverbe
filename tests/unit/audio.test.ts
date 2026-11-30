import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

/**
 * Faux Web Audio : compte les contextes créés, les sources démarrées, les tampons calculés,
 * et simule la politique d'autoplay (un contexte né hors geste est « suspendu »).
 */
class FauxNoeud {
  connect<T>(n: T): T {
    return n;
  }
  gain = { value: 1, setValueAtTime() {}, linearRampToValueAtTime() {}, exponentialRampToValueAtTime() {} };
  frequency = { value: 0 };
  type = '';
  buffer: unknown = null;
}

let geste = false;
let contextes: FauxContexte[] = [];

class FauxContexte {
  state: 'suspended' | 'running' | 'closed' = geste ? 'running' : 'suspended';
  currentTime = 0;
  sampleRate = 8000;
  destination = new FauxNoeud();
  sources = 0;
  tampons = 0;
  reprises = 0;
  constructor() {
    contextes.push(this);
  }
  private source(): FauxNoeud & { start(): void; stop(): void } {
    return Object.assign(new FauxNoeud(), { start: () => void this.sources++, stop() {} });
  }
  createGain(): FauxNoeud {
    return new FauxNoeud();
  }
  createDynamicsCompressor(): FauxNoeud {
    return new FauxNoeud();
  }
  createBiquadFilter(): FauxNoeud {
    return new FauxNoeud();
  }
  createOscillator(): FauxNoeud {
    return this.source();
  }
  createBufferSource(): FauxNoeud {
    return this.source();
  }
  createBuffer(_c: number, n: number): { getChannelData(): Float32Array } {
    this.tampons++;
    const d = new Float32Array(n);
    return { getChannelData: () => d };
  }
  resume(): Promise<void> {
    this.reprises++;
    if (!geste) return Promise.reject(new Error('NotAllowedError'));
    this.state = 'running';
    return Promise.resolve();
  }
  suspend(): Promise<void> {
    this.state = 'suspended';
    return Promise.resolve();
  }
}

const { Audio } = await import('../../src/ui/audio');

beforeEach(() => {
  geste = false;
  contextes = [];
  vi.stubGlobal('window', { AudioContext: FauxContexte, setInterval: () => 1, clearInterval() {} });
  vi.stubGlobal('document', { hidden: false });
});
afterEach(() => vi.unstubAllGlobals());

const attendre = (): Promise<void> => new Promise((r) => setTimeout(r, 0));

describe('Son : préparation avant le premier geste', () => {
  it('préparer crée le contexte (suspendu) et calcule les bruits une seule fois, sans rien jouer', () => {
    const a = new Audio();
    expect(a.etat).toBe('absent');
    expect(a.preparer()).toBe(true);
    expect(a.etat).toBe('suspended');
    const c = contextes[0]!;
    expect(c.tampons).toBe(4);
    expect(c.reprises).toBe(0);
    expect(c.sources).toBe(0);
    expect(a.musiqueEnCours).toBe(false);
    expect(a.preparer()).toBe(false);
    expect(contextes).toHaveLength(1);
  });

  it('aucun son ne sort avant le geste, même si le jeu en demande', () => {
    const a = new Audio();
    a.preparer();
    a.clic();
    a.valide(6);
    a.victoire();
    expect(contextes[0]!.sources).toBe(0);
  });

  it('le geste ne fait que reprendre le contexte préparé (pas de nouvelle création)', async () => {
    const a = new Audio();
    a.preparer();
    geste = true;
    a.deverrouiller();
    a.clic(); // demandé pendant la reprise : il part dès qu'elle aboutit
    expect(contextes).toHaveLength(1);
    expect(contextes[0]!.reprises).toBe(1);
    expect(contextes[0]!.sources).toBe(1);
    await attendre();
    expect(a.etat).toBe('running');
    expect(a.musiqueEnCours).toBe(true);
  });

  it('plusieurs évènements du même geste ne relancent pas la reprise en double', () => {
    const a = new Audio();
    a.preparer();
    geste = true;
    a.deverrouiller();
    a.deverrouiller();
    a.deverrouiller();
    expect(contextes[0]!.reprises).toBe(1);
  });

  it('un évènement qui ne vaut pas geste (doigt posé, Chrome) laisse retenter au relâcher', async () => {
    const a = new Audio();
    a.preparer();
    a.deverrouiller(); // pointerdown au doigt : refusé
    await attendre();
    expect(a.etat).toBe('suspended');
    expect(a.musiqueEnCours).toBe(false);
    geste = true;
    a.deverrouiller(); // pointerup / touchend : accepté
    await attendre();
    expect(a.etat).toBe('running');
    expect(a.musiqueEnCours).toBe(true);
  });

  it('sans préparation (joueur très rapide), le geste crée le contexte comme avant', async () => {
    geste = true;
    const a = new Audio();
    a.deverrouiller();
    expect(contextes).toHaveLength(1);
    await attendre();
    a.selection(2);
    expect(contextes[0]!.sources).toBeGreaterThan(0);
  });

  it('les bruits ne sont plus recalculés à chaque son', async () => {
    geste = true;
    const a = new Audio();
    a.deverrouiller();
    await attendre();
    const c = contextes[0]!;
    const avant = c.tampons;
    for (let k = 0; k < 20; k++) {
      a.clic();
      a.valide(5);
      a.cire();
      a.plomb();
    }
    expect(c.tampons).toBe(avant);
  });

  it('son coupé : rien ne joue, même après le geste', async () => {
    geste = true;
    const a = new Audio();
    a.son = false;
    a.musique = false;
    a.deverrouiller();
    await attendre();
    a.clic();
    expect(contextes[0]!.sources).toBe(0);
    expect(a.musiqueEnCours).toBe(false);
  });

  it('onglet caché avant tout geste : le contexte préparé n’est ni repris ni mis en musique', () => {
    const a = new Audio();
    a.preparer();
    a.mettreEnVeille(true);
    a.mettreEnVeille(false);
    expect(contextes[0]!.reprises).toBe(0);
    expect(a.musiqueEnCours).toBe(false);
  });

  it('appli passée en arrière-plan pendant la reprise du geste : la musique attend le retour', async () => {
    // La WebView Android prévient l'appli sans toujours mettre document.hidden à jour.
    const a = new Audio();
    a.preparer();
    geste = true;
    a.deverrouiller(); // reprise en cours…
    a.mettreEnVeille(true); // … et l'appli passe derrière avant qu'elle aboutisse
    await attendre();
    expect(a.musiqueEnCours).toBe(false);
    a.reglerMusique(true); // même réactivée depuis les réglages, elle attend
    expect(a.musiqueEnCours).toBe(false);
    a.mettreEnVeille(false);
    expect(a.musiqueEnCours).toBe(true);
  });

  it('activer la musique dans les réglages avant le geste ne lance rien', () => {
    const a = new Audio();
    a.preparer();
    a.reglerMusique(true);
    expect(a.musiqueEnCours).toBe(false);
  });

  it('navigateur sans Web Audio : préparer et déverrouiller ne plantent pas', () => {
    vi.stubGlobal('window', { setInterval: () => 1, clearInterval() {} });
    const a = new Audio();
    expect(a.preparer()).toBe(false);
    a.deverrouiller();
    a.clic();
    expect(a.etat).toBe('absent');
  });
});
