import type { Medaille } from './quotidien';

export function nomMedaille(m: Medaille): string {
  if (m === 'or') return "Médaille d'or";
  if (m === 'argent') return "Médaille d'argent";
  if (m === 'bronze') return 'Médaille de bronze';
  return 'Pas de médaille cette fois';
}

const PICTO: Record<Exclude<Medaille, null> | 'aucune', string> = { or: '🥇', argent: '🥈', bronze: '🥉', aucune: '✒️' };

export interface ResumeDefi {
  date: Date;
  medaille: Medaille;
  score: number;
  mots: number;
  meilleurMot: string | null;
  serie: number;
}

const nombre = (n: number): string => Math.round(n).toLocaleString('fr-FR').replace(/ | /g, ' ');

/** Texte partagé à la fin du défi du jour (sans aucune donnée personnelle). */
export function texteDePartage(r: ResumeDefi): string {
  const pluriel = (n: number, mot: string): string => `${n} ${mot}${n > 1 ? 's' : ''}`;
  return [
    `KEVERBE · Défi du ${r.date.toLocaleDateString('fr-FR')}`,
    `${PICTO[r.medaille ?? 'aucune']} ${nombre(r.score)} points en ${pluriel(r.mots, 'mot')}`,
    `Meilleur mot : ${r.meilleurMot ?? '—'}`,
    `Série : ${pluriel(r.serie, 'jour')} 🔥`,
  ].join('\n');
}
