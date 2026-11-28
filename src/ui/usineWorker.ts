/** Crée le Web Worker du dictionnaire (remplacé par usineWorker.single.ts dans la version fichier unique). */
export function creerWorkerDico(): Worker | null {
  return new Worker(new URL('../worker/dico.worker.ts', import.meta.url), { type: 'module', name: 'dictionnaire' });
}
