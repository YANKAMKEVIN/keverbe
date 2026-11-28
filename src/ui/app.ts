import { Dictionnaire } from '../core/dictionnaire';
import { verifierSucces, type Succes } from '../core/progression';
import { type Chargement, type Sauvegarde, charger, ecrire } from '../core/sauvegarde';
import { Audio } from './audio';
import { vider } from './dom';
import { Effets } from './fx';

export interface Dicos {
  mots: Dictionnaire;
  courants: Dictionnaire;
}

export interface Ecran {
  element: HTMLElement;
  /** Appelé quand on quitte l'écran (minuteries, écouteurs clavier…). */
  quitter?: () => void;
  /** Teinte de fond de l'écran. */
  fond?: string;
}

/** Stockage local tolérant (navigation privée, quotas). */
const stockage = {
  getItem: (k: string) => window.localStorage.getItem(k),
  setItem: (k: string, v: string) => window.localStorage.setItem(k, v),
  removeItem: (k: string) => window.localStorage.removeItem(k),
};

export class App {
  readonly racine: HTMLElement;
  readonly audio = new Audio();
  readonly fx: Effets;
  readonly params = new URLSearchParams(window.location.search);
  /** Mode robot (tests de bout en bout) : animations accélérées, crochets exposés. */
  readonly modeRobot = this.params.has('robot');
  sauvegarde: Sauvegarde;
  diagnostic: Chargement['diagnostic'];
  private ecriturePermise: boolean;
  private ecran: Ecran | null = null;
  private minuterieEcriture: number | null = null;
  dicos: Dicos | null = null;
  /** Durée de préparation du dictionnaire (ms), mesurée pour le suivi des performances. */
  tempsDico = 0;
  private attenteDicos: Promise<Dicos> | null = null;
  /** Fonction de rappel pour notifier les succès débloqués. */
  surSucces: (s: Succes[]) => void = () => {};

  constructor(racine: HTMLElement, canvas: HTMLCanvasElement) {
    this.racine = racine;
    this.fx = new Effets(canvas);
    const c = charger(stockage);
    this.sauvegarde = c.sauvegarde;
    this.diagnostic = c.diagnostic;
    this.ecriturePermise = c.ecriturePermise;
    this.appliquerReglages();
    document.addEventListener('visibilitychange', () => {
      const cache = document.visibilityState === 'hidden';
      if (cache) this.ecrireMaintenant();
      this.audio.mettreEnVeille(cache);
    });
    window.addEventListener('pagehide', () => this.ecrireMaintenant());
    const deverrouiller = (): void => this.audio.deverrouiller();
    window.addEventListener('pointerdown', deverrouiller, { capture: true });
    window.addEventListener('keydown', deverrouiller, { capture: true });
  }

  get vitesse(): number {
    if (this.modeRobot) return 0.15;
    return this.sauvegarde.reglages.animationsReduites ? 0.6 : 1;
  }

  appliquerReglages(): void {
    const r = this.sauvegarde.reglages;
    this.audio.son = r.son;
    this.audio.reglerMusique(r.musique && !this.modeRobot);
    this.fx.reduit = r.animationsReduites;
    document.documentElement.classList.toggle('reduit', r.animationsReduites);
  }

  vibrer(ms = 8): void {
    if (this.sauvegarde.reglages.vibrations && 'vibrate' in navigator) navigator.vibrate(ms);
  }

  /** Charge le dictionnaire (morceau séparé, chargé pendant l'écran titre). */
  chargerDicos(): Promise<Dicos> {
    this.attenteDicos ??= Promise.all([import('../data/mots.txt?raw'), import('../data/courants.txt?raw')]).then(([m, c]) => {
      const t0 = performance.now();
      this.dicos = { mots: Dictionnaire.depuisCode(m.default), courants: Dictionnaire.depuisCode(c.default) };
      this.tempsDico = performance.now() - t0;
      return this.dicos;
    });
    return this.attenteDicos;
  }

  /** Enregistre (différé) et vérifie les succès. */
  sauver(): void {
    const nouveaux = verifierSucces(this.sauvegarde);
    if (nouveaux.length) this.surSucces(nouveaux);
    if (this.minuterieEcriture !== null) window.clearTimeout(this.minuterieEcriture);
    this.minuterieEcriture = window.setTimeout(() => this.ecrireMaintenant(), 250);
  }

  ecrireMaintenant(): void {
    if (this.minuterieEcriture !== null) window.clearTimeout(this.minuterieEcriture);
    this.minuterieEcriture = null;
    if (!this.ecriturePermise) return;
    ecrire(stockage, this.sauvegarde);
  }

  remplacerSauvegarde(s: Sauvegarde): void {
    this.sauvegarde = s;
    this.ecriturePermise = true;
    this.appliquerReglages();
    this.ecrireMaintenant();
  }

  afficher(ecran: Ecran): void {
    this.ecran?.quitter?.();
    this.ecran = ecran;
    const ancien = this.racine.firstElementChild as HTMLElement | null;
    document.body.style.setProperty('--fond', ecran.fond ?? '#101a33');
    if (ancien && !this.sauvegarde.reglages.animationsReduites && !this.modeRobot) {
      ancien.classList.add('ecran-sortie');
      ecran.element.classList.add('ecran-entree');
      this.racine.append(ecran.element);
      window.setTimeout(() => ancien.remove(), 260);
    } else {
      vider(this.racine);
      this.racine.append(ecran.element);
    }
    window.scrollTo(0, 0);
  }
}
