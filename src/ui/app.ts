import type { Dictionnaire } from '../core/dictionnaire';
import type { NiveauDef } from '../core/niveau';
import { verifierSucces, type Succes } from '../core/progression';
import { type Chargement, type Sauvegarde, charger, ecrire } from '../core/sauvegarde';
import { Audio } from './audio';
import { type ClientDico, demarrerClientDico } from './clientDico';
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
  /** Vrai quand le dictionnaire a été préparé dans un Web Worker (hors du fil principal). */
  dicoDansWorker = false;
  private client: ClientDico | null = null;
  private attenteDicos: Promise<Dicos> | null = null;
  private readonly cacheVirgule = new Map<string, Promise<number>>();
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
    // Chaque navigateur accorde le droit de jouer du son sur un geste différent (au doigt,
    // Chrome attend le relâcher) : on tente la reprise sur tous, elle ne coûte presque rien.
    const deverrouiller = (): void => this.audio.deverrouiller();
    for (const type of ['pointerdown', 'pointerup', 'touchend', 'keydown', 'click']) {
      window.addEventListener(type, deverrouiller, { capture: true, passive: true });
    }
  }

  /**
   * Prépare le son pendant que l'écran titre est au repos, une fois le dictionnaire prêt :
   * la création du contexte audio (l'étape lente) ne retarde plus le premier appui.
   */
  preparerSon(): void {
    const lancer = (): void => {
      const r = this.sauvegarde.reglages;
      if (document.hidden || !(r.son || r.musique)) return;
      this.audio.preparer();
    };
    const w = window as Window & { requestIdleCallback?: (f: () => void, o?: { timeout: number }) => number };
    if (w.requestIdleCallback) w.requestIdleCallback(lancer, { timeout: 2000 });
    else window.setTimeout(lancer, 200);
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

  /**
   * Prépare le dictionnaire pendant l'écran titre, dans un Web Worker
   * (repli sur le fil principal s'il est indisponible ; `?sansworker` force le repli).
   */
  chargerDicos(): Promise<Dicos> {
    this.client ??= demarrerClientDico({ worker: !this.params.has('sansworker') });
    const client = this.client;
    this.attenteDicos ??= client.dicos.then((d) => {
      this.dicos = { mots: d.mots, courants: d.courants };
      this.tempsDico = client.tempsConstruction();
      this.dicoDansWorker = client.dansWorker();
      return this.dicos;
    });
    return this.attenteDicos;
  }

  /** Score de Madame Virgule sur un niveau (calculé hors du fil principal si possible, mis en cache). */
  scoreVirgule(def: NiveauDef): Promise<number> {
    let p = this.cacheVirgule.get(def.id);
    if (!p) {
      void this.chargerDicos();
      p = this.client!.scoreVirgule(def);
      p.catch(() => this.cacheVirgule.delete(def.id));
      this.cacheVirgule.set(def.id, p);
    }
    return p;
  }

  /** Vérifie des mots via le service du dictionnaire (tests de cohérence). */
  verifierMots(mots: readonly string[], courants = false): Promise<boolean[]> {
    void this.chargerDicos();
    return this.client!.contient(mots, courants);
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
    const actif = document.activeElement;
    const focusPerdu = !actif || actif === document.body || (ancien?.contains(actif) ?? false);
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
    // Au clavier, le focus suit l'écran : Tab repart du haut du nouvel écran au lieu du vide.
    if (focusPerdu) {
      ecran.element.setAttribute('tabindex', '-1');
      ecran.element.focus({ preventScroll: true });
    }
  }
}
