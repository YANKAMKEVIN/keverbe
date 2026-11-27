# KEVERBE — l'Atelier des mots

Jeu de lettres français original, pensé pour le téléphone. Relie des lettres voisines sur une
grille d'hexagones pour former des mots ; les lettres utilisées disparaissent, les autres tombent,
de nouvelles arrivent. Madame Virgule, gardienne de l'atelier d'imprimerie Keverbe, t'accompagne
pour remettre en marche les huit ateliers dévastés par une tempête d'encre.

## Jouer

```bash
npm install
npm run dev        # http://localhost:5173
npm run build      # site statique dans dist/ (GitHub Pages)
npm run build:single  # un seul fichier HTML autonome dans dist-single/
```

Glisse le doigt sur les lettres (ou touche-les une à une, puis touche la dernière pour valider).
Sur ordinateur, on peut aussi taper le mot au clavier puis Entrée.

## Contenu

- **Campagne** : 8 ateliers × 15 niveaux = 120 niveaux, chacun avec sa mécanique.
  | Atelier | Mécanique |
  |---|---|
  | La Casse | score, mots longs |
  | La Papeterie | sceaux d'or (lettre ×2 à collecter) |
  | La Fonderie | plombs : touche-les pour les faire couler jusqu'en bas |
  | Le Jardin d'encre | taches d'encre (une ou deux couches) à effacer |
  | La Bibliothèque scellée | cachets de cire à faire craquer en jouant à côté |
  | L'Observatoire des rimes | rimes enchaînées (multiplicateur ×1,5 → ×3) |
  | Le Marché des mots | tout se mélange |
  | La Grande Presse | finale à trois objectifs |
- **Bonus de plateau** : un mot de 6 lettres crée une étoile (emporte ses voisines), un mot de 8 lettres une presse (vide la colonne).
- **Défi du jour** : même plateau pour tout le monde, 12 mots, médailles face au score de Madame Virgule, série de jours, partage du résultat.
- **Partie libre** : sans limite de coups.
- **Lexique** : statistiques, 13 succès, derniers mots trouvés.
- **Plumes** (monnaie du jeu) : mélanger, indice, joker, +5 mots après une défaite.
- **Dictionnaire** : 182 000 formes (3 à 10 lettres, accents retirés comme au Scrabble), grossièretés exclues.

## Qualité

| Exigence | Mise en œuvre |
|---|---|
| Code typé et modulaire | TypeScript strict (`noUncheckedIndexedAccess`), moteur pur dans `src/core/` (aucun DOM), interface dans `src/ui/` |
| Tests nombreux | `npm run unit` : 58 tests (dictionnaire, grille, plateau, solveur, score, partie, campagne, sauvegarde, progression) |
| Parcours complet automatisé | `tests/unit/parcours.test.ts` : un robot au vocabulaire courant joue les 120 niveaux avec déblocages et sauvegarde/rechargement à chaque niveau. `npm run e2e` : un robot joue au doigt dans Chromium format téléphone (campagne, défi, partie libre, sauvegarde corrompue, fin) ; `PARCOURS=complet npm run e2e` joue les 120 niveaux dans l'interface |
| CI bloquante | `.github/workflows/ci.yml` : types, tests, build, parcours navigateur, puis déploiement GitHub Pages |
| Sauvegarde versionnée et robuste | `src/core/sauvegarde.ts` : enveloppe versionnée + somme de contrôle, copie de secours, chaîne de migrations, normalisation champ par champ, refus d'écraser une version future, code de transfert |
| Perf mobile | dictionnaire en trie à tableaux typés (≈ 0,3 s de préparation sur un processeur bridé ×4, vérifié en e2e), chargé en arrière-plan ; plateau SVG animé en CSS ; particules sur canvas actives seulement quand il y en a ; service worker hors ligne ; option « animations réduites » |
| Difficulté maîtrisée | `npm run calibrate` : chaque niveau est joué par le robot, qui fixe le nombre de mots accordés et les seuils d'étoiles (`src/data/calibrage.json`) |

## Arborescence

```
src/core/      moteur : dictionnaire, hex, plateau, solveur, score, partie, campagne, quotidien, sauvegarde, progression, bot
src/ui/        interface : écrans, plateau SVG, audio synthétisé, effets, art vectoriel (Madame Virgule, logo, motifs)
src/data/      dictionnaire codé par préfixe, mots courants, calibrage
tools/         build_dict.py (dictionnaire), calibrate.ts (calibrage), icones.mjs
tests/unit/    tests Vitest
tests/e2e/     parcours robot Playwright
```

## Crédits

Dictionnaire : `an-array-of-french-words` (MIT) et fréquences `wordfreq`. Polices Fraunces et Outfit (OFL).
Personnage, logo, motifs et sons : créations originales (SVG et Web Audio).
