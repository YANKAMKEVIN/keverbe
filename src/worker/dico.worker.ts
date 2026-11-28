/**
 * Web Worker du dictionnaire : décode et construit les deux tries hors du fil principal,
 * transmet leurs tableaux (transfert sans copie côté page), puis répond aux requêtes
 * lourdes (score de Madame Virgule, vérifications de mots).
 */
import codeCourants from '../data/courants.txt?raw';
import codeMots from '../data/mots.txt?raw';
import { type Requete, construireDicos, messagePret, traiter } from '../core/serviceDico';

interface Portee {
  postMessage(message: unknown, transfert?: Transferable[]): void;
  onmessage: ((e: MessageEvent<Requete>) => void) | null;
}
const portee = self as unknown as Portee;

try {
  const t0 = performance.now();
  const dicos = construireDicos(codeMots, codeCourants);
  const { message, transfert } = messagePret(dicos, performance.now() - t0);
  portee.onmessage = (e) => portee.postMessage(traiter(dicos, e.data));
  portee.postMessage(message, transfert);
} catch (e) {
  portee.postMessage({ type: 'erreur', id: null, message: String(e) });
}
