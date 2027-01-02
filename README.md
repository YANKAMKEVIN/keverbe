# KEVERBE — l'Atelier des mots

Jeu de lettres français original, pensé pour le téléphone. Relie des lettres voisines sur une
grille d'hexagones pour former des mots ; les lettres utilisées disparaissent, les autres tombent,
de nouvelles arrivent. Madame Virgule, gardienne de l'atelier d'imprimerie Keverbe, t'accompagne
pour remettre en marche les huit ateliers dévastés par une tempête d'encre.

## Identité : l'atelier d'imprimerie

L'interface est faite de ce dont le jeu parle. Palette : noir d'encre `#1A1A1A`, papier `#EFE8D8`, rouge du tampon `#C62828`, plomb `#5B5B5B`.

| Choix | Dans Keverbe |
|---|---|
| Matière | caractères de plomb sur le marbre noir, épreuves de papier aux traits de coupe |
| Lettrage | Playfair Display SC (titres, lettres du plateau), Outfit pour le texte courant |
| Bouton | le verbe composé lettre à lettre en plomb encré dans un composteur ; étiquettes de casse en papier pour le reste |
| Verbe | « Composer » |
| Mouvement | au repos, les caractères du titre se soulèvent l'un après l'autre |

Les fenêtres et les bilans sont des épreuves tamponnées (« Bon à tirer », « À revoir »), les objectifs un bon de commande avec son talon, le score se lit sur un typomètre, le mot se compose dans un composteur. Tout est dessiné en CSS et SVG (`src/styles/atelier.css`, `src/ui/atelier.ts`), sans image.

## Jouer

```bash
npm install
npm run dev        # http://localhost:5173
npm run build      # site statique dans dist/ (GitHub Pages)
npm run build:single  # un seul fichier HTML autonome dans dist-single/
npm run perf       # démarrage mesuré sur téléphone émulé, processeur ralenti ×4 (après build)
npm run courbe     # rapport de courbe de difficulté : docs/courbe-difficulte.md
```

Au premier lancement, « Composer » ouvre tout de suite le niveau 1 : une main montre le premier mot, le reste du plateau s'assombrit. Madame Virgule se présente ensuite, sur la carte.

Glisse le doigt sur les lettres (ou touche-les une à une, puis touche la dernière pour valider).
Sur ordinateur, on peut aussi taper le mot au clavier puis Entrée.

## Appli Android

APK installable (Capacitor), plein écran, icône et écran de démarrage tirés de l’icône du jeu. L’APK se télécharge depuis le téléphone : <https://github.com/yankamkevin/keverbe/releases/latest/download/keverbe.apk> (l’ouvrir, puis autoriser l’installation).

- Bouton retour : il fait défiler Madame Virgule, ferme la fenêtre ouverte (comme sa croix), ouvre la pause en partie, ramène à l’accueil depuis les autres écrans et ne quitte l’appli que depuis l’accueil. Le bilan de niveau reste affiché : on choisit à ses boutons.
- Quand l’appli passe derrière, la progression est écrite, le son se coupe et la pause attend au retour.
- Tout est embarqué, polices comprises (`src/assets/polices/`) : l’appli marche hors ligne, sans service worker.

La CI (`.github/workflows/android.yml`) construit l’APK, le fait jouer au doigt sur un émulateur Android (`tests/e2e/android.mjs` : menus, Madame Virgule, mots tracés en glissant le doigt, pause, arrière-plan, paysage) puis le publie dans les Releases à chaque fusion. Signature : secrets `ANDROID_KEYSTORE_BASE64` et `ANDROID_KEYSTORE_PASSWORD`, créés par `bash mobile/creer-cle.sh`.

## Appli iOS

Le même jeu existe en appli iPhone et iPad (Capacitor), construite et lancée sur un simulateur iPhone à chaque PR (`.github/workflows/ios.yml`, `tests/e2e/ios.mjs`).

- **Usages d'iOS** : plein écran sans barre d'état, indicateur d'accueil discret (un premier glisser du bas ne quitte pas la partie par mégarde), interface hors de l'encoche et de la barre d'accueil (`env(safe-area-inset-*)`), pas de rebond de la page. Le **glisser depuis le bord gauche** fait ce que fait le bouton retour d'Android ; l'appli ne se ferme jamais d'elle-même (règle de l'App Store). En arrière-plan, la partie se met en pause.
- **Icône et démarrage** : `npm run mobile:icones-ios` (même source que l'icône Android).
- **Version** : `npm run mobile:ios` reprend la version de `package.json` (et le numéro de build, comme le versionCode d'Android).

```bash
npm run mobile:ios      # jeu construit -> ios/ (Mac avec Xcode pour la suite)
open ios/App/App.xcodeproj
```

Pour lancer le contrôle sur un simulateur précis : `IOS_UDID=<identifiant> node tests/e2e/ios.mjs chemin/vers/App.app`.
Le test ne lit que les journaux de son exécution ; les événements de pause et de reprise doivent suivre les actions correspondantes.

**Ce qu'il reste à faire de ton côté (Kevin)** : sans compte Apple Developer (99 $ par an), l'appli n'est pas signée ; elle tourne sur le simulateur mais ne s'installe ni sur un vrai iPhone, ni sur TestFlight, ni sur l'App Store. Avec le compte, il faudra créer l'identifiant `dev.kevin.keverbe` dans App Store Connect et ajouter aux secrets du dépôt le certificat de distribution et une clé d'API App Store Connect ; la CI pourra alors publier sur TestFlight.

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
| Tests nombreux | `npm run unit` : 198 tests Vitest (habillage : verbe, palette, contrastes AA de chaque couple texte / matière, police embarquée avec sa licence, animations sur transform et opacity seulement ; mots du bilan : 8 titres de victoire, exploit nommé, raison précise d'une défaite ; son préparé avant le premier geste avec un faux Web Audio, musique qui attend le retour de l'appli passée derrière ; défi joué à cheval sur minuit ; pluriels affichés ; dictionnaire transmis par le Web Worker identique sur les 182 000 formes, repli sur le fil principal dans 5 scénarios de panne ; gestes du plateau : glisser, retour arrière, relâcher hors du plateau, deuxième doigt, annulation ; analyse de la courbe de difficulté ; dictionnaire et forme des entrées, saisie accentuée et ligatures œ/æ, grilles — chaque plateau de départ offre au moins 8 mots sur les 120 niveaux, 365 défis et 40 parties libres —, plateau, sélection au doigt, solveur, score, partie, campagne, progression, calendrier du défi, partage, sauvegarde : versions, migrations, 10 formes de corruption, quota plein ; garde-fou d'architecture : aucun fichier source > 400 lignes, moteur sans DOM) |
| Parcours complet automatisé | `tests/unit/parcours.test.ts` : un robot au vocabulaire courant joue les 120 niveaux avec déblocages et sauvegarde/rechargement à chaque niveau. `npm run e2e:pw` : 52 tests Playwright au format téléphone et ordinateur (habillage sur 360 × 800 : « Composer » en caractères de plomb, cibles de 48 px, aucun texte sous 12 px, mouvement réduit ; grille « top 10 mobile » : premier geste en moins de 10 s et un seul écran avant de jouer, bouton principal dans la zone du pouce, main fantôme sur plateau assombri, bilan en file avec la prochaine récompense en dernier, défaite expliquée, contrastes d'au moins 4,5:1 ; fumée, jeu au clavier seul — Madame Virgule, mots, joker, fenêtres —, téléphone couché, ordinateur à la souris et petit écran 1024×600, cibles de 44 px au moins sur chaque écran et dans chaque fenêtre, joker au doigt sans clic fantôme, fins de partie — défi à cheval sur minuit, « +5 mots », atelier fini sans assez d'étoiles —, son déverrouillé au premier appui, traversée de tous les écrans, glisser au doigt avec de vrais évènements tactiles — y compris relâcher hors du plateau et deuxième doigt —, appuis successifs, clavier accentué, onglet caché, stockage indisponible, dictionnaire avec et sans Web Worker, 4 captures de référence). `npm run e2e` : un robot joue au doigt dans Chromium (campagne, défi, partie libre, sauvegarde corrompue, fin) ; `PARCOURS=complet npm run e2e` joue les 120 niveaux dans l'interface |
| CI bloquante | `.github/workflows/ci.yml` : types, tests, build, budget de poids, Playwright, parcours navigateur, puis déploiement GitHub Pages |
| Sauvegarde versionnée et robuste | `src/core/sauvegarde.ts` : enveloppe versionnée + somme de contrôle, copie de secours, chaîne de migrations, normalisation champ par champ, refus d'écraser une version future (même quand le secours est lisible), code de transfert |
| Perf mobile | dictionnaire en trie à tableaux typés, préparé dans un **Web Worker** qui transfère ses tableaux à la page (repli sur le fil principal s'il manque) ; le score de Madame Virgule y est aussi calculé ; `npm run perf` mesure le démarrage (téléphone émulé, processeur ×4) ; `npm run budget` plafonne le poids compressé (code 50 Ko, worker du dictionnaire 175 Ko) ; plateau SVG animé en CSS ; particules sur canvas actives seulement quand il y en a, sans allocation par image, densité de pixels plafonnée à 2 ; son préparé pendant que l'écran titre est au repos (le premier appui ne crée plus le contexte audio, bruits calculés une seule fois) ; onglet caché : sauvegarde immédiate et audio en veille ; service worker hors ligne ; option « animations réduites » |
| Difficulté maîtrisée | `npm run calibrate` : chaque niveau est joué par le robot, qui fixe le nombre de mots accordés et les seuils d'étoiles (`src/data/calibrage.json`) ; `npm run courbe` liste les niveaux qui sortent de la courbe ([rapport](docs/courbe-difficulte.md)) |
| Clavier, doigt, souris, paysage | tout se joue au clavier seul (mot tapé, Entrée, Échap ; joker : lettre puis Entrée ; dialogues et fenêtres au focus piégé, Échap pour fermer) ; au doigt, toute commande fait au moins 48 × 48 px et une fenêtre ouverte sous le doigt ignore le relâcher de ce même doigt ; téléphone couché et écran d'ordinateur de 700 px de haut ou moins : partie sur deux colonnes, plateau entier visible à pleine hauteur |
| Non-régression visuelle | `tests/e2e/specs/captures.spec.ts` : accueil, carte, défi du jour et plateau comparés à des captures de référence (polices du dépôt, date et hasard fixés, animations coupées) |

## À décider par Kevin

- Niveaux hors de la courbe de difficulté : 6, 63, 68, 69, 79, 94, 103, 107, 109, 110, 112 ([rapport](docs/courbe-difficulte.md)) ; recalibrage de 68 et 110 fait en passe 1 à valider.
- Rendre la CI obligatoire avant fusion (réglage GitHub de la branche `main`).
- Manette : le jeu ne la gère pas (clavier, souris et doigt seulement). Pour un jeu de lettres, il faudrait un curseur sur le plateau et un choix de lettres au pad : à décider.

## Arborescence

```
src/core/      moteur : dictionnaire, hex, plateau, solveur, score, partie, campagne, quotidien, sauvegarde, progression, bot
src/core/      … et logique pure de l'interface : sélection et gestes au doigt, saisie clavier, texte de partage, protocole du worker
src/worker/    Web Worker du dictionnaire
src/ui/        interface : écrans, plateau SVG (vue + dessin), audio synthétisé, effets, art vectoriel
src/ui/ecrans/jeu/  écran de jeu découpé : affichage, coup joué, bonus, pause, fin de partie, clavier, tutoriel
src/styles/    feuilles de style par zone (base, matières de l'atelier, titre et carte, jeu, modales, autres écrans, accessibilité)
src/data/      dictionnaire codé par préfixe, mots courants, calibrage
tools/         build_dict.py (dictionnaire), calibrate.ts (calibrage), courbe.ts (rapport de difficulté), perf.mjs, budget.mjs, icones.mjs
docs/          courbe-difficulte.md (rapport généré)
tests/unit/    tests Vitest
tests/e2e/     parcours robot (parcours.mjs), tests Playwright (specs/, captures de référence dans specs/__captures__/)
```

## Crédits

Dictionnaire : `an-array-of-french-words` (MIT) et fréquences `wordfreq`. Polices Playfair Display SC et Outfit (SIL Open Font License, textes dans `src/assets/polices/`).
Personnage, logo, motifs et sons : créations originales (SVG et Web Audio).
