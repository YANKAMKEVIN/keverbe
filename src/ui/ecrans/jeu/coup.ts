import type { ResultatCoup } from '../../../core/partie';
import { toast } from '../../commun';
import { formatNombre } from '../../dom';
import { type ContexteJeu, occuper } from './contexte';

const MESSAGES_REFUS: Record<string, string> = {
  court: 'Trois lettres au moins',
  inconnu: "Ce mot n'est pas dans le dictionnaire",
  deja: 'Déjà trouvé dans cette partie',
  chemin: 'Lettres non reliées',
};

/** Message d'éloge selon la longueur du mot (null : pas de bannière). */
export function eloge(longueur: number): string | null {
  if (longueur >= 9) return 'Monumental !';
  if (longueur >= 8) return 'Magistral !';
  if (longueur >= 7) return 'Superbe !';
  if (longueur >= 6) return 'Très beau !';
  return null;
}

/**
 * Joue le chemin sélectionné : refus expliqué, ou mot validé avec effets,
 * animation du plateau puis fin de partie éventuelle (`terminer`).
 */
export async function soumettre(ctx: ContexteJeu, chemin: readonly number[], terminer: () => Promise<void>, surCoupJoue: () => void): Promise<void> {
  const { app, partie, vue, hud, etat, chapitre } = ctx;
  if (etat.occupe || etat.fini) return;
  const c = [...chemin];
  const ev = partie.evaluer(c);
  if (ev.statut !== 'valide') {
    if (c.length >= 2 || ev.statut !== 'court') {
      vue.secouer(c);
      app.audio.refus();
      app.vibrer(30);
      if (ev.mot.length >= 3 || ev.statut === 'deja') toast(MESSAGES_REFUS[ev.statut] ?? 'Mot refusé', 'refus');
    }
    vue.effacerSelection();
    hud.majApercu(vue, []);
    return;
  }
  occuper(ctx, true);
  const positions = c.map((i) => vue.positionEcran(i));
  const orAvant = c.filter((i) => partie.plateau.tuiles[i]?.or).length;
  const r = partie.jouer(c) as Extract<ResultatCoup, { ok: true }>;
  surCoupJoue();
  vue.effacerSelection();
  hud.apercuTexte(r.mot, `+${formatNombre(r.points.total)}`, 'joue');
  app.audio.valide(r.mot.length);
  app.vibrer(15);
  const der = positions[positions.length - 1]!;
  hud.flotter(`+${formatNombre(r.points.total)}`, der.x, der.y, r.points.rime ? 'rime' : '');
  for (const p of positions) app.fx.eclat(p.x, p.y, ['#f3ead6', chapitre.accent, '#e8b44c'], 5, 0.6);
  if (orAvant > 0) {
    app.audio.or();
    app.fx.eclat(der.x, der.y, ['#ffe39a', '#e8b44c', '#fff6d0'], 10 * orAvant, 1);
  }
  if (r.points.rime) {
    app.audio.rime(r.points.serieRimes);
    hud.banniere(r.points.serieRimes > 1 ? `Rime ×${r.points.serieRimes} !` : 'Rime !', 'rime');
  } else {
    const e = eloge(r.mot.length);
    if (e) hud.banniere(e, 'eloge');
  }
  if (r.effet.specialCree) app.audio.special();
  if (r.effet.cire.some((x) => x.cire === 0)) app.audio.cire();
  await vue.animer(r.effet);
  if (r.effet.plombsLivres.length) {
    app.audio.plomb();
    for (const p of r.effet.plombsLivres) {
      const pos = vue.positionEcran(p.idx);
      app.fx.eclat(pos.x, pos.y, ['#8d97ab', '#c4cbd9'], 12, 0.8);
    }
  }
  if (r.melangeAuto) {
    hud.banniere('Plus aucun mot : on mélange !', 'info');
    await vue.animerDeplacements(r.melangeAuto);
  }
  hud.majHud(true);
  hud.majApercu(vue, []);
  occuper(ctx, false);
  if (partie.etat !== 'en-cours') await terminer();
}
