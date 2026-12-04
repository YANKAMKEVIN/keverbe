import type { App } from './app';
import { ICONES, virgule } from './art';
import { tampon } from './atelier';
import { formatNombre, h } from './dom';
import { pieger } from './focus';

export function icone(nom: keyof typeof ICONES): HTMLElement {
  return h('span.ic', { html: ICONES[nom] });
}

export function bouton(texte: string, action: () => void, classe = '', ic?: keyof typeof ICONES, attrs: Record<string, string> = {}): HTMLButtonElement {
  const b = h('button', { class: `btn ${classe}`.trim(), type: 'button', ...attrs }, ic ? icone(ic) : null, texte ? h('span', {}, texte) : null);
  b.addEventListener('click', action);
  return b;
}

export function boutonRond(ic: keyof typeof ICONES, label: string, action: () => void, classe = ''): HTMLButtonElement {
  const b = h('button', { class: `btn-rond ${classe}`.trim(), type: 'button', 'aria-label': label, title: label }, icone(ic));
  b.addEventListener('click', action);
  return b;
}

export function compteurPlumes(app: App): HTMLElement {
  return h('div.plumes', { title: 'Plumes' }, icone('plume'), h('span.valeur', { 'data-plumes': '' }, formatNombre(app.sauvegarde.plumes)));
}

export function majPlumes(app: App): void {
  for (const el of document.querySelectorAll('[data-plumes]')) el.textContent = formatNombre(app.sauvegarde.plumes);
}

let toastActif: HTMLElement | null = null;

export function toast(texte: string, classe = ''): void {
  toastActif?.remove();
  const t = h('div', { class: `toast ${classe}`.trim(), role: 'status' }, texte);
  document.body.append(t);
  toastActif = t;
  window.setTimeout(() => t.classList.add('sort'), 1700);
  window.setTimeout(() => t.remove(), 2100);
}

export interface OptionsModale {
  titre?: string;
  classe?: string;
  fermable?: boolean;
  /** Mention frappée au tampon rouge dans le coin de la feuille (décor). */
  tampon?: string;
  surFermeture?: () => void;
}

let compteurModales = 0;

/** Fenêtre modale (focus piégé dedans, Échap ferme si elle est fermable) ; renvoie une fonction de fermeture. */
export function modale(contenu: HTMLElement, opts: OptionsModale = {}): () => void {
  const fond = h('div.voile', { role: 'dialog', 'aria-modal': 'true' });
  const boite = h('div', { class: `modale ${opts.classe ?? ''}`.trim() });
  if (opts.titre) {
    const id = `titre-modale-${++compteurModales}`;
    boite.append(h('h2.titre-modale', { id }, opts.titre));
    fond.setAttribute('aria-labelledby', id);
  }
  boite.append(contenu);
  if (opts.tampon) boite.append(tampon(opts.tampon));
  fond.append(boite);
  // Clic fantôme : une fenêtre ouverte au toucher (joker : la lettre désignée au doigt) reçoit le
  // « click » que le navigateur émet au relâcher du même doigt, qui pressait alors le bouton
  // placé dessous. Un clic de pointeur ne compte que s'il a commencé dans la fenêtre ; le clavier
  // (Entrée, Espace) et les clics programmés (detail = 0) passent toujours.
  let pointeurDedans = false;
  fond.addEventListener('pointerdown', () => {
    pointeurDedans = true;
  }, true);
  fond.addEventListener('click', (e) => {
    if (e.detail > 0 && !pointeurDedans) {
      e.preventDefault();
      e.stopPropagation();
    }
  }, true);
  let fermee = false;
  let liberer = (): void => {};
  const fermer = (): void => {
    if (fermee) return;
    fermee = true;
    liberer();
    fond.classList.add('sort');
    window.setTimeout(() => fond.remove(), 200);
    opts.surFermeture?.();
  };
  if (opts.fermable !== false) {
    const x = h('button.fermer', { type: 'button', 'aria-label': 'Fermer', html: ICONES.croix });
    x.addEventListener('click', fermer);
    boite.append(x);
    fond.addEventListener('click', (e) => {
      if (e.target === fond) fermer();
    });
  }
  document.body.append(fond);
  liberer = pieger(boite, opts.fermable !== false ? fermer : undefined);
  return fermer;
}

export function confirmer(titre: string, texte: string, oui: string): Promise<boolean> {
  return new Promise((resolve) => {
    let reponse = false;
    const corps = h('div.confirmation', {}, h('p', {}, texte));
    const fermer = modale(corps, { titre, surFermeture: () => resolve(reponse) });
    corps.append(h('div.actions', {},
      bouton('Annuler', () => fermer(), 'secondaire'),
      bouton(oui, () => {
        reponse = true;
        fermer();
      }, 'danger'),
    ));
  });
}

/** Dialogue de Madame Virgule, page par page. */
export function dialogue(app: App, pages: readonly string[], humeur: 'joie' | 'calme' | 'surprise' = 'calme'): Promise<void> {
  return new Promise((resolve) => {
    let k = 0;
    const texte = h('p.bulle-texte');
    // Vrai bouton : au clavier, Entrée ou Espace font avancer (le clic remonte jusqu'à la scène).
    const suite = h('button.bulle-suite', { type: 'button' }, 'Toucher pour continuer');
    const portrait = h('div.portrait', { html: virgule(humeur) });
    const nom = h('div.bulle-nom', {}, 'Madame Virgule');
    const bulle = h('div.bulle', {}, nom, texte, suite);
    const scene = h('div.dialogue', { role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Madame Virgule' }, h('div.dialogue-corps', {}, portrait, bulle));
    let liberer = (): void => {};
    let anim: number | null = null;
    const ecrire = (): void => {
      const p = pages[k] ?? '';
      if (anim !== null) window.clearInterval(anim);
      if (app.modeRobot || app.sauvegarde.reglages.animationsReduites) {
        texte.textContent = p;
        return;
      }
      let n = 0;
      texte.textContent = '';
      anim = window.setInterval(() => {
        n += 2;
        texte.textContent = p.slice(0, n);
        if (n >= p.length && anim !== null) {
          window.clearInterval(anim);
          anim = null;
        }
      }, 16);
    };
    const avancer = (): void => {
      app.audio.clic();
      if (anim !== null) {
        window.clearInterval(anim);
        anim = null;
        texte.textContent = pages[k] ?? '';
        return;
      }
      k++;
      if (k >= pages.length) {
        liberer();
        scene.classList.add('sort');
        window.setTimeout(() => scene.remove(), 220);
        resolve();
        return;
      }
      ecrire();
    };
    scene.addEventListener('click', avancer);
    document.body.append(scene);
    liberer = pieger(scene);
    ecrire();
  });
}

export function etoilesHtml(n: number, total = 3, classe = ''): HTMLElement {
  const box = h('div', { class: `etoiles ${classe}`.trim(), 'aria-label': `${n} étoile${n > 1 ? 's' : ''} sur ${total}` });
  for (let i = 0; i < total; i++) box.append(h('span', { class: `et${i < n ? ' pleine' : ''}`, html: ICONES.etoile }));
  return box;
}
