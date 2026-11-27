import { exporterCode, importerCode, sauvegardeNeuve } from '../../core/sauvegarde';
import type { App, Ecran } from '../app';
import { bouton, boutonRond, confirmer, modale, toast } from '../commun';
import { h } from '../dom';
import { nav } from '../navigation';

export function ecranReglages(app: App): Ecran {
  const r = app.sauvegarde.reglages;
  const interrupteur = (cle: keyof typeof r, titre: string, detail: string): HTMLElement => {
    const input = h('input', { type: 'checkbox', role: 'switch' }) as HTMLInputElement;
    input.checked = r[cle];
    input.addEventListener('change', () => {
      r[cle] = input.checked;
      app.appliquerReglages();
      app.sauver();
      app.audio.clic();
    });
    return h('label.reglage', {}, h('div', {}, h('strong', {}, titre), h('small', {}, detail)), input, h('span.interrupteur'));
  };
  const racine = h('div.ecran.reglages', {},
    h('header.barre-haut', {}, boutonRond('retour', 'Retour', () => nav.titre()), h('span.barre-titre', {}, 'Réglages'), h('span')),
    h('section.groupe', {},
      interrupteur('son', 'Effets sonores', 'Lettres, mots et victoires'),
      interrupteur('musique', 'Musique', "L'ambiance douce de l'atelier"),
      interrupteur('vibrations', 'Vibrations', 'Sur téléphone, à chaque lettre'),
      interrupteur('animationsReduites', 'Animations réduites', 'Moins de mouvements et de particules'),
    ),
    h('section.groupe', {},
      h('h2.section-titre', {}, 'Sauvegarde'),
      h('p.aide', {}, 'Ta progression est enregistrée automatiquement sur cet appareil. Le code de transfert permet de la copier ailleurs.'),
      h('div.ligne-boutons', {},
        bouton('Copier mon code', async () => {
          const code = exporterCode(app.sauvegarde);
          try {
            await navigator.clipboard.writeText(code);
            toast('Code copié');
          } catch {
            modale(h('textarea.code', { readonly: true, rows: 5 }, code), { titre: 'Ton code' });
          }
        }, 'secondaire'),
        bouton('Importer un code', () => {
          const zone = h('textarea.code', { rows: 5, placeholder: 'KVB1-…' }) as HTMLTextAreaElement;
          const corps = h('div', {}, zone);
          const fermer = modale(corps, { titre: 'Importer' });
          corps.append(h('div.actions', {}, bouton('Importer', () => {
            const s = importerCode(zone.value);
            if (!s) {
              toast('Code invalide', 'refus');
              return;
            }
            app.remplacerSauvegarde(s);
            fermer();
            toast('Progression importée');
            nav.titre();
          }, 'primaire')));
        }, 'secondaire'),
      ),
      bouton('Tout effacer', async () => {
        if (await confirmer('Tout effacer ?', 'Étoiles, plumes, lexique et séries seront perdus. Cette action est définitive.', 'Effacer')) {
          app.remplacerSauvegarde(sauvegardeNeuve());
          toast('Nouvelle partie');
          nav.titre();
        }
      }, 'lien danger-texte'),
    ),
    h('section.groupe.credits', {},
      h('h2.section-titre', {}, 'Crédits'),
      h('p', {}, 'KEVERBE, l\'Atelier des mots. Conception, code et illustrations vectorielles originales.'),
      h('p', {}, 'Dictionnaire : liste « an-array-of-french-words » (licence MIT), fréquences « wordfreq ». Accents retirés, comme au Scrabble.'),
      h('p', {}, 'Polices : Fraunces et Outfit (SIL Open Font License).'),
    ),
  );
  return { element: racine, fond: '#14203d' };
}
