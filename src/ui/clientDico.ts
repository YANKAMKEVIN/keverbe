import type { NiveauDef } from '../core/niveau';
import { type DicosBruts, type Reponse, type Requete, construireDicos, recevoirPret, traiter } from '../core/serviceDico';
import { creerWorkerDico } from './usineWorker';

/** Au-delà, on renonce au worker et on prépare le dictionnaire sur le fil principal. */
const DELAI_WORKER_MS = 15_000;

type SansId<T> = T extends unknown ? Omit<T, 'id'> : never;

export interface ClientDico {
  /** Dictionnaires utilisables sur le fil principal (construits par le worker, ou en secours). */
  readonly dicos: Promise<DicosBruts>;
  /** Vrai quand le dictionnaire a été construit par le worker. */
  dansWorker(): boolean;
  /** Durée de construction du dictionnaire (ms), là où elle a eu lieu. */
  tempsConstruction(): number;
  /** Score de Madame Virgule, calculé hors du fil principal quand c'est possible. */
  scoreVirgule(def: NiveauDef): Promise<number>;
  /** Vérifie une liste de mots (tests de cohérence worker / fil principal). */
  contient(mots: readonly string[], courants?: boolean): Promise<boolean[]>;
}

/** Préparation sur le fil principal (secours) : même code que dans le worker. */
async function filPrincipal(): Promise<{ dicos: DicosBruts; ms: number }> {
  const [m, c] = await Promise.all([import('../data/mots.txt?raw'), import('../data/courants.txt?raw')]);
  const t0 = performance.now();
  const dicos = construireDicos(m.default, c.default);
  return { dicos, ms: performance.now() - t0 };
}

/**
 * Démarre la préparation du dictionnaire dans un Web Worker, avec repli sur le fil
 * principal si le worker est indisponible (navigateur, version fichier unique),
 * plante ou ne répond pas. Les requêtes en cours lors d'un repli sont rejouées sur place.
 */
export function demarrerClientDico(options: { worker: boolean }): ClientDico {
  let worker: Worker | null = null;
  let local: DicosBruts | null = null;
  let viaWorker = false;
  let ms = 0;
  let prochainId = 1;
  const enAttente = new Map<number, { req: Requete; fin: (r: Reponse) => void }>();

  const surPlace = async (req: Requete): Promise<Reponse> => traiter(local ?? (await dicos), req);

  let resoudre!: (d: DicosBruts) => void;
  let rejeter!: (e: unknown) => void;
  let regle = false;
  const dicos = new Promise<DicosBruts>((res, rej) => {
    resoudre = res;
    rejeter = rej;
  });
  const fixer = (d: DicosBruts, duree: number, deWorker: boolean): void => {
    if (regle) return;
    regle = true;
    local = d;
    ms = duree;
    viaWorker = deWorker;
    resoudre(d);
  };
  const secours = (): void => {
    if (regle) return;
    filPrincipal().then((r) => fixer(r.dicos, r.ms, false), (e) => {
      regle = true;
      rejeter(e);
    });
  };
  /** Abandonne le worker : préparation sur place, requêtes en cours rejouées. */
  const abandonner = (): void => {
    worker?.terminate();
    worker = null;
    secours();
    const restantes = [...enAttente.values()];
    enAttente.clear();
    for (const a of restantes) void surPlace(a.req).then(a.fin);
  };

  try {
    worker = options.worker && typeof Worker !== 'undefined' ? creerWorkerDico() : null;
  } catch {
    worker = null;
  }
  if (!worker) secours();
  else {
    const minuterie = setTimeout(() => {
      if (!regle) abandonner();
    }, DELAI_WORKER_MS);
    worker.onmessage = (e: MessageEvent<Reponse>) => {
      const m = e.data;
      if (m.type === 'pret') {
        clearTimeout(minuterie);
        try {
          fixer(recevoirPret(m), m.ms, true);
        } catch {
          abandonner();
        }
        return;
      }
      if (m.id === null) {
        clearTimeout(minuterie);
        abandonner();
        return;
      }
      const a = enAttente.get(m.id);
      if (!a) return;
      enAttente.delete(m.id);
      // Une erreur côté worker est rejouée sur le fil principal.
      if (m.type === 'erreur') void surPlace(a.req).then(a.fin);
      else a.fin(m);
    };
    worker.onerror = (ev) => {
      ev.preventDefault();
      clearTimeout(minuterie);
      abandonner();
    };
  }

  const demander = async (sansId: SansId<Requete>): Promise<Reponse> => {
    const req = { ...sansId, id: prochainId++ } as Requete;
    await dicos;
    const w = worker;
    if (!w) return surPlace(req);
    return new Promise<Reponse>((fin) => {
      enAttente.set(req.id, { req, fin });
      try {
        w.postMessage(req);
      } catch {
        enAttente.delete(req.id);
        void surPlace(req).then(fin);
      }
    });
  };

  const echec = (r: Reponse): never => {
    throw new Error(r.type === 'erreur' ? r.message : `Réponse inattendue : ${r.type}`);
  };

  return {
    dicos,
    dansWorker: () => viaWorker,
    tempsConstruction: () => ms,
    async scoreVirgule(def) {
      const r = await demander({ type: 'virgule', def });
      return r.type === 'virgule' ? r.score : echec(r);
    },
    async contient(mots, courants = false) {
      const r = await demander({ type: 'contient', mots, courants });
      return r.type === 'contient' ? [...r.resultats] : echec(r);
    },
  };
}
