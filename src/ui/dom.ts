type Enfant = Node | string | number | null | undefined | false;
type Attributs = Record<string, string | number | boolean | EventListener | undefined | null>;

/** Crée un élément HTML : h('button.primaire', { onclick }, 'Jouer'). */
export function h<K extends keyof HTMLElementTagNameMap>(selecteur: K | `${K}.${string}` | `${K}#${string}`, attrs: Attributs = {}, ...enfants: Enfant[]): HTMLElementTagNameMap[K] {
  const [tagEtId, ...classes] = selecteur.split('.');
  const [tag, id] = tagEtId!.split('#');
  const el = document.createElement(tag as K);
  if (id) el.id = id;
  if (classes.length) el.className = classes.join(' ');
  for (const [k, v] of Object.entries(attrs)) {
    if (v === undefined || v === null || v === false) continue;
    if (k.startsWith('on') && typeof v === 'function') el.addEventListener(k.slice(2), v as EventListener);
    else if (k === 'class') el.className += ` ${String(v)}`;
    else if (k === 'html') el.innerHTML = String(v);
    else el.setAttribute(k, v === true ? '' : String(v));
  }
  for (const e of enfants) if (e !== null && e !== undefined && e !== false) el.append(e instanceof Node ? e : String(e));
  return el;
}

const NS = 'http://www.w3.org/2000/svg';

export function s<K extends keyof SVGElementTagNameMap>(tag: K, attrs: Record<string, string | number> = {}, ...enfants: (SVGElement | string)[]): SVGElementTagNameMap[K] {
  const el = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, String(v));
  for (const e of enfants) el.append(e);
  return el;
}

export function svgDepuis(code: string): SVGSVGElement {
  const tpl = document.createElement('template');
  tpl.innerHTML = code.trim();
  return tpl.content.firstElementChild as SVGSVGElement;
}

export function vider(el: Element): void {
  while (el.firstChild) el.firstChild.remove();
}

export const attendre = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms));

export function formatNombre(n: number): string {
  return Math.round(n).toLocaleString('fr-FR').replace(/ | /g, ' ');
}

/** « 1 étoile », « 0 rime », « 12 mots » : le pluriel français ne commence qu'à 2. */
export function pluriel(n: number, mot: string): string {
  return `${formatNombre(n)} ${mot}${Math.abs(n) >= 2 ? 's' : ''}`;
}
