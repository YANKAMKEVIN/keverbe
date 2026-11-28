import { Dictionnaire, type TableauxDico } from './dictionnaire';
import type { NiveauDef } from './niveau';
import { scoreVirgule } from './virgule';

/**
 * Protocole entre le fil principal et le Web Worker du dictionnaire.
 * Logique pure (sans Worker ni DOM) : le worker n'en est qu'une fine enveloppe,
 * ce qui permet de la tester sous Node.
 */

/** Messages envoyés au worker. */
export type Requete =
  | { readonly type: 'virgule'; readonly id: number; readonly def: NiveauDef }
  | { readonly type: 'contient'; readonly id: number; readonly mots: readonly string[]; readonly courants?: boolean };

/** Messages renvoyés par le worker. */
export type Reponse =
  | { readonly type: 'pret'; readonly mots: TableauxDico; readonly courants: TableauxDico; readonly ms: number }
  | { readonly type: 'virgule'; readonly id: number; readonly score: number }
  | { readonly type: 'contient'; readonly id: number; readonly resultats: readonly boolean[] }
  | { readonly type: 'erreur'; readonly id: number | null; readonly message: string };

export interface DicosBruts {
  readonly mots: Dictionnaire;
  readonly courants: Dictionnaire;
}

/** Construit les deux dictionnaires depuis leur texte codé par préfixe. */
export function construireDicos(codeMots: string, codeCourants: string): DicosBruts {
  return { mots: Dictionnaire.depuisCode(codeMots), courants: Dictionnaire.depuisCode(codeCourants) };
}

/** Message « prêt » et la liste des tampons à transférer (copies : le worker garde les siens). */
export function messagePret(d: DicosBruts, ms: number): { message: Reponse; transfert: ArrayBuffer[] } {
  const mots = d.mots.exporter();
  const courants = d.courants.exporter();
  const transfert = [mots, courants].flatMap((t) => [t.premierEnfant.buffer, t.frereSuivant.buffer, t.lettre.buffer, t.terminal.buffer] as ArrayBuffer[]);
  return { message: { type: 'pret', mots, courants, ms }, transfert };
}

/** Répond à une requête (dans le worker, ou sur le fil principal en secours). */
export function traiter(d: DicosBruts, r: Requete): Reponse {
  try {
    switch (r.type) {
      case 'virgule':
        return { type: 'virgule', id: r.id, score: scoreVirgule(r.def, d.mots, d.courants) };
      case 'contient': {
        const dico = r.courants ? d.courants : d.mots;
        return { type: 'contient', id: r.id, resultats: r.mots.map((m) => dico.contient(m)) };
      }
    }
  } catch (e) {
    return { type: 'erreur', id: r.id, message: String(e) };
  }
}

/** Dictionnaires du fil principal à partir du message « prêt ». */
export function recevoirPret(m: Extract<Reponse, { type: 'pret' }>): DicosBruts {
  return { mots: Dictionnaire.depuisTableaux(m.mots), courants: Dictionnaire.depuisTableaux(m.courants) };
}
