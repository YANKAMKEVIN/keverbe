import { readFileSync } from 'node:fs';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { jouerJusquAuBout } from '../../src/core/bot';
import { niveau } from '../../src/core/campagne';
import { Dictionnaire } from '../../src/core/dictionnaire';
import { Partie } from '../../src/core/partie';
import { PROFIL_HUMAIN } from '../../src/core/profils';
import { defiDuJour } from '../../src/core/quotidien';
import { type DicosBruts, type Reponse, type Requete, construireDicos, messagePret, recevoirPret, traiter } from '../../src/core/serviceDico';
import { scoreVirgule } from '../../src/core/virgule';

const code = (f: string): string => readFileSync(new URL(`../../src/data/${f}`, import.meta.url), 'ascii');
const CODE_MOTS = code('mots.txt');
const CODE_COURANTS = code('courants.txt');

let direct: DicosBruts;
let recu: DicosBruts;
let listeMots: string[];

/** Simule postMessage : clonage structuré avec transfert des tampons, comme entre worker et page. */
function parLeTuyau<T>(message: T, transfert: ArrayBuffer[] = []): T {
  return structuredClone(message, { transfer: transfert });
}

beforeAll(() => {
  direct = construireDicos(CODE_MOTS, CODE_COURANTS);
  const dansWorker = construireDicos(CODE_MOTS, CODE_COURANTS);
  const { message, transfert } = messagePret(dansWorker, 12);
  const m = parLeTuyau(message, transfert);
  if (m.type !== 'pret') throw new Error('message pret attendu');
  recu = recevoirPret(m);
  listeMots = Dictionnaire.decoder(CODE_MOTS);
});

/** Ancien calcul (avant le worker) : copie exacte de jouerScoreVirgule, sur le fil principal. */
function ancienScoreVirgule(def: ReturnType<typeof niveau>, d: DicosBruts): number {
  const p = new Partie(def, d.mots);
  jouerJusquAuBout(p, PROFIL_HUMAIN(d.courants), d.mots);
  return p.score;
}

describe('Dictionnaire transmis par le worker : réponses identiques au fil principal', () => {
  it('même taille et même nombre de nœuds', () => {
    expect(recu.mots.taille).toBe(direct.mots.taille);
    expect(recu.mots.noeuds).toBe(direct.mots.noeuds);
    expect(recu.courants.taille).toBe(direct.courants.taille);
    expect(recu.courants.noeuds).toBe(direct.courants.noeuds);
  });

  it('reconnaît exactement les mêmes mots (les 182 000 formes, dans les deux dictionnaires)', () => {
    expect(listeMots.length).toBeGreaterThan(150_000);
    let ecarts = 0;
    for (const m of listeMots) {
      if (!recu.mots.contient(m)) ecarts++;
      if (recu.courants.contient(m) !== direct.courants.contient(m)) ecarts++;
    }
    expect(ecarts).toBe(0);
  });

  it('mêmes préfixes, mêmes refus (préfixes de chaque mot, mots inventés, chaînes vides)', () => {
    let ecarts = 0;
    for (let k = 0; k < listeMots.length; k += 7) {
      const m = listeMots[k]!;
      for (let n = 1; n <= m.length; n++) if (recu.mots.estPrefixe(m.slice(0, n)) !== direct.mots.estPrefixe(m.slice(0, n))) ecarts++;
      const invente = `${m}ZQ`;
      if (recu.mots.contient(invente) !== direct.mots.contient(invente)) ecarts++;
    }
    expect(ecarts).toBe(0);
    for (const x of ['', 'Z', 'QQQ', 'MAISONNNN', 'AAAAAAAAAAAA']) expect(recu.mots.contient(x)).toBe(direct.mots.contient(x));
  });

  it('parcours nœud par nœud identique (le solveur et le robot s\'en servent)', () => {
    const pile = [0];
    let vus = 0;
    let ecarts = 0;
    while (pile.length && vus < 50_000) {
      const n = pile.pop()!;
      vus++;
      if (recu.mots.estTerminal(n) !== direct.mots.estTerminal(n)) ecarts++;
      if (recu.mots.aDesEnfants(n) !== direct.mots.aDesEnfants(n)) ecarts++;
      for (let c = 0; c < 26; c++) {
        const e = direct.mots.enfant(n, c);
        if (recu.mots.enfant(n, c) !== e) ecarts++;
        if (e !== -1) pile.push(e);
      }
    }
    expect(vus).toBe(50_000);
    expect(ecarts).toBe(0);
  });

  it('le transfert ne prive pas le worker de ses tableaux (il continue de répondre)', () => {
    const d = construireDicos(CODE_MOTS, CODE_COURANTS);
    const { message, transfert } = messagePret(d, 0);
    parLeTuyau(message, transfert);
    expect(transfert.every((b) => b.byteLength === 0)).toBe(true);
    expect(d.mots.contient('MAISON')).toBe(true);
    expect(d.mots.taille).toBe(direct.mots.taille);
  });

  it('refuse des tableaux incohérents', () => {
    const t = direct.mots.exporter();
    expect(() => Dictionnaire.depuisTableaux({ ...t, noeuds: t.noeuds + 1 })).toThrow();
    expect(() => Dictionnaire.depuisTableaux({ ...t, taille: -1 })).toThrow();
    expect(() => Dictionnaire.depuisTableaux({ ...t, lettre: new Uint8Array(2) })).toThrow();
  });
});

describe('Requêtes traitées par le worker', () => {
  const defs = [
    ...['2026-01-01', '2026-02-29', '2026-07-14', '2026-11-28', '2027-03-28'].map(defiDuJour),
    niveau(1), niveau(37), niveau(120),
  ];

  it('score de Madame Virgule identique à l\'ancien calcul sur le fil principal', () => {
    for (const [k, def] of defs.entries()) {
      const r = traiter(recu, parLeTuyau({ type: 'virgule', id: k, def } as Requete));
      expect(r).toEqual({ type: 'virgule', id: k, score: ancienScoreVirgule(def, direct) });
      expect(scoreVirgule(def, direct.mots, direct.courants)).toBe(ancienScoreVirgule(def, direct));
    }
  });

  it('vérification de mots, dans le dictionnaire complet ou courant', () => {
    expect(traiter(recu, { type: 'contient', id: 1, mots: ['MAISON', 'XYZW', 'COEUR'] })).toEqual({ type: 'contient', id: 1, resultats: [true, false, true] });
    const r = traiter(recu, { type: 'contient', id: 2, mots: ['MAISON', 'ZYTHUMS'], courants: true }) as Extract<Reponse, { type: 'contient' }>;
    expect(r.resultats).toEqual([direct.courants.contient('MAISON'), direct.courants.contient('ZYTHUMS')]);
  });

  it('une requête qui plante renvoie une erreur au lieu de tuer le worker', () => {
    const r = traiter(recu, { type: 'virgule', id: 9, def: { id: 'cassé' } as never });
    expect(r.type).toBe('erreur');
    expect(r.id).toBe(9);
  });
});

/* ---------- Client : worker, repli sur le fil principal ---------- */

type ModeFaux = 'normal' | 'plante' | 'muet' | 'erreur-requete' | 'absent';
const faux = vi.hoisted(() => ({ mode: 'normal' as string, crees: 0 }));

vi.mock('../../src/ui/usineWorker', () => ({
  creerWorkerDico: () => {
    faux.crees++;
    if (faux.mode === 'absent') throw new Error('Worker indisponible');
    return new FauxWorker(faux.mode as ModeFaux);
  },
}));

/** Worker simulé dans le même processus : même code que src/worker/dico.worker.ts. */
class FauxWorker {
  onmessage: ((e: { data: Reponse }) => void) | null = null;
  onerror: ((e: { preventDefault(): void }) => void) | null = null;
  termine = false;
  private dicos: DicosBruts | null = null;
  constructor(private readonly mode: ModeFaux) {
    setTimeout(() => {
      if (mode === 'muet') return;
      if (mode === 'plante') {
        this.onerror?.({ preventDefault() {} });
        return;
      }
      this.dicos = construireDicos(CODE_MOTS, CODE_COURANTS);
      const { message, transfert } = messagePret(this.dicos, 3);
      this.onmessage?.({ data: parLeTuyau(message, transfert) });
    }, 0);
  }
  postMessage(r: Requete): void {
    setTimeout(() => {
      if (this.termine || !this.dicos) return;
      const rep: Reponse = this.mode === 'erreur-requete' ? { type: 'erreur', id: r.id, message: 'boum' } : traiter(this.dicos, parLeTuyau(r));
      this.onmessage?.({ data: rep });
    }, 0);
  }
  terminate(): void {
    this.termine = true;
  }
}

describe('Client du dictionnaire', () => {
  afterEach(() => {
    vi.useRealTimers();
    faux.mode = 'normal';
    faux.crees = 0;
    vi.unstubAllGlobals();
  });
  const charger = async () => (await import('../../src/ui/clientDico')).demarrerClientDico;
  const defi = defiDuJour('2026-11-28');
  const attendu = (): number => ancienScoreVirgule(defi, direct);

  it('avec worker : dictionnaire construit hors du fil principal, mêmes réponses', async () => {
    vi.stubGlobal('Worker', FauxWorker);
    const c = (await charger())({ worker: true });
    const d = await c.dicos;
    expect(c.dansWorker()).toBe(true);
    expect(d.mots.taille).toBe(direct.mots.taille);
    expect(await c.scoreVirgule(defi)).toBe(attendu());
    expect(await c.contient(['MAISON', 'QWX'])).toEqual([true, false]);
  });

  it('sans Worker dans le navigateur : repli sur le fil principal', async () => {
    vi.stubGlobal('Worker', undefined);
    const c = (await charger())({ worker: true });
    await c.dicos;
    expect(faux.crees).toBe(0);
    expect(c.dansWorker()).toBe(false);
    expect(await c.scoreVirgule(defi)).toBe(attendu());
  });

  it('worker refusé à la création : repli', async () => {
    vi.stubGlobal('Worker', FauxWorker);
    faux.mode = 'absent';
    const c = (await charger())({ worker: true });
    await c.dicos;
    expect(c.dansWorker()).toBe(false);
    expect(await c.contient(['MAISON'])).toEqual([true]);
  });

  it('worker qui plante au chargement : repli, et une requête posée entre-temps aboutit', async () => {
    vi.stubGlobal('Worker', FauxWorker);
    faux.mode = 'plante';
    const c = (await charger())({ worker: true });
    const score = c.scoreVirgule(defi);
    await c.dicos;
    expect(c.dansWorker()).toBe(false);
    expect(await score).toBe(attendu());
  });

  it('worker muet : abandon après le délai, repli sur le fil principal', async () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    vi.stubGlobal('Worker', FauxWorker);
    faux.mode = 'muet';
    const c = (await charger())({ worker: true });
    await vi.advanceTimersByTimeAsync(15_001);
    vi.useRealTimers();
    await c.dicos;
    expect(c.dansWorker()).toBe(false);
  });

  it('erreur du worker sur une requête : elle est rejouée sur le fil principal', async () => {
    vi.stubGlobal('Worker', FauxWorker);
    faux.mode = 'erreur-requete';
    const c = (await charger())({ worker: true });
    await c.dicos;
    expect(c.dansWorker()).toBe(true);
    expect(await c.scoreVirgule(defi)).toBe(attendu());
  });

  it('worker désactivé (option) : aucun worker créé', async () => {
    vi.stubGlobal('Worker', FauxWorker);
    const c = (await charger())({ worker: false });
    await c.dicos;
    expect(faux.crees).toBe(0);
    expect(c.dansWorker()).toBe(false);
  });
});
