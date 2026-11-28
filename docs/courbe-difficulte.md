# Courbe de difficulté de la campagne

_Rapport généré par `npm run courbe` (2026-11-28). Aucun niveau n'a été modifié : ce document sert à décider._

## Méthode

Deux robots jouent chacun des 120 niveaux tels qu'ils sont livrés (plateau, objectifs et calibrage actuels) :

- **joueur de référence** : vocabulaire courant, mots de 6 lettres au plus (celui qui a servi au calibrage) ;
- **débutant** : vocabulaire courant, mots de 4 lettres au plus.

Mesures par niveau :

- **tension** = mots nécessaires pour gagner ÷ mots accordés (100 % = gagné au dernier mot ; « échec » = pas gagné même avec 80 mots) ;
- **mots courants au départ** : mots du vocabulaire courant jouables sur le plateau de départ (choix offert au joueur).

Chaque mesure est comparée à la **médiane des niveaux voisins du même atelier** (jusqu'à 5 avant et 5 après), car chaque atelier a sa mécanique et sa propre montée. Un niveau est signalé quand son écart dépasse 2,5 fois l'écart typique de la campagne (score robuste : médiane des écarts absolus). Des alertes absolues s'ajoutent : robot de référence qui perd ou gagne avec moins de 2 mots de marge, moins de 8 mots courants au départ. Le débutant ne sert qu'en comparaison : il ne peut pas réussir les objectifs « mots longs », ses échecs n'ont de sens que là où ses voisins réussissent.

⏳ = réglage modifié par la première passe, en attente de validation (niveaux 68 et 110).

## Synthèse

- 14 niveaux à regarder sur 120 : n1, n3, n5, n6, n63, n68, n69, n79, n94, n103, n107, n109, n110, n112.
- Le joueur de référence gagne 120 niveaux sur 120 avec les mots accordés ; le débutant en gagne 72.
- Tension moyenne par atelier (un échec compte pour 120 %) :
  - La Casse : 57 % (référence), 117 % (débutant).
  - La Papeterie : 63 % (référence), 94 % (débutant).
  - La Fonderie : 64 % (référence), 87 % (débutant).
  - Le Jardin d'encre : 66 % (référence), 92 % (débutant).
  - La Bibliothèque scellée : 68 % (référence), 84 % (débutant).
  - L'Observatoire des rimes : 70 % (référence), 86 % (débutant).
  - Le Marché des mots : 72 % (référence), 86 % (débutant).
  - La Grande Presse : 74 % (référence), 103 % (débutant).

## Niveaux hors courbe

| Niveau | Constat | Valeur | Voisins (médiane) | Écart |
|---|---|---|---|---|
| n1 (La Casse, 1/15) | tension (référence) : **plus facile** que ses voisins | 42 % | 50 % | -3.9 — voulu : le calibrage donne 4 mots de marge en plus aux 5 premiers niveaux |
| n3 (La Casse, 3/15) | tension (référence) : **plus facile** que ses voisins | 40 % | 50 % | -4.7 — voulu : le calibrage donne 4 mots de marge en plus aux 5 premiers niveaux |
| n5 (La Casse, 5/15) | tension (référence) : **plus facile** que ses voisins | 50 % | 60 % | -4.7 — voulu : le calibrage donne 4 mots de marge en plus aux 5 premiers niveaux |
| n6 (La Casse, 6/15) | tension (référence) : **plus dur** que ses voisins | 61 % | 55 % | +2.9 |
| n63 (La Bibliothèque scellée, 3/15) | tension (débutant) : **plus dur** que ses voisins | échec | 71 % | +2.5 |
| n68 (La Bibliothèque scellée, 8/15) ⏳ | mots courants au départ (log) : **plus dur** que ses voisins | 4 | 23 | +3.4 |
| n69 (La Bibliothèque scellée, 9/15) | mots courants au départ (log) : **plus facile** que ses voisins | 100 | 20 | -3.3 |
| n79 (L'Observatoire des rimes, 4/15) | tension (débutant) : **plus facile** que ses voisins | 22 % | 114 % | -3.0 |
| n94 (Le Marché des mots, 4/15) | mots courants au départ (log) : **plus dur** que ses voisins | 8 | 78 | +4.6 |
| n103 (Le Marché des mots, 13/15) | mots courants au départ (log) : **plus dur** que ses voisins | 22 | 135 | +3.7 |
| n107 (La Grande Presse, 2/15) | tension (référence) : **plus facile** que ses voisins | 69 % | 75 % | -2.7 |
| n109 (La Grande Presse, 4/15) | mots courants au départ (log) : **plus dur** que ses voisins | 19 | 90 | +3.2 |
| n110 (La Grande Presse, 5/15) ⏳ | mots courants au départ (log) : **plus dur** que ses voisins | 7 | 118 | +5.7 |
| n112 (La Grande Presse, 7/15) | mots courants au départ (log) : **plus dur** que ses voisins | 32 | 120 | +2.7 |

### Alertes absolues

- n68 (La Bibliothèque scellée, 8/15) ⏳ : seulement 4 mots courants au départ.
- n110 (La Grande Presse, 5/15) ⏳ : seulement 7 mots courants au départ.

### Pistes (à décider, rien n'est appliqué)

- Plus dur que ses voisins : accorder quelques mots de plus, ou baisser une cible d'objectif.
- Plus facile que ses voisins : c'est parfois voulu (respiration après un niveau difficile) ; sinon, retirer des mots accordés.
- Peu de mots courants au départ : le plateau est déroutant pour un joueur occasionnel, même si le robot s'en sort.
- Toute modification passe ensuite par `npm run calibrate` puis `npm run courbe` pour vérifier.

## Tous les niveaux

| Niveau | Objectifs | Mots accordés | Référence | Débutant | Mots courants au départ | Étoiles (référence) |
|---|---|---|---|---|---|---|
| **n1** | Points | 12 | 5 mots (42 %) | 11 mots (92 %) | 79 | ★★☆ |
| n2 | Points | 13 | 6 mots (46 %) | 16 mots (123 %) | 83 | ★★☆ |
| **n3** | Points | 10 | 4 mots (40 %) | 15 mots (échec) | 96 | ★★☆ |
| n4 | Points | 16 | 8 mots (50 %) | 17 mots (106 %) | 68 | ★★☆ |
| **n5** | Points | 16 | 8 mots (50 %) | 18 mots (113 %) | 119 | ★★☆ |
| **n6** | Points · 5+ lettres | 18 | 11 mots (61 %) | échec | 128 | ★★☆ |
| n7 | Points | 15 | 9 mots (60 %) | 19 mots (127 %) | 135 | ★★☆ |
| n8 | Points · 5+ lettres | 16 | 10 mots (63 %) | échec | 81 | ★★☆ |
| n9 | Points | 19 | 12 mots (63 %) | 28 mots (147 %) | 104 | ★★☆ |
| n10 | Points · 5+ lettres | 13 | 8 mots (62 %) | échec | 117 | ★★☆ |
| n11 | Points | 19 | 12 mots (63 %) | 30 mots (échec) | 95 | ★★☆ |
| n12 | Points · 6+ lettres | 25 | 16 mots (64 %) | échec | 96 | ★★☆ |
| n13 | Points | 21 | 13 mots (62 %) | 28 mots (133 %) | 136 | ★★☆ |
| n14 | Points · 6+ lettres | 21 | 13 mots (62 %) | échec | 176 | ★★☆ |
| n15 | Points · 6+ lettres | 19 | 12 mots (63 %) | échec | 131 | ★★☆ |
| n16 | Sceaux | 10 | 6 mots (60 %) | 7 mots (70 %) | 147 | ★★☆ |
| n17 | Sceaux | 19 | 12 mots (63 %) | 16 mots (84 %) | 131 | ★★☆ |
| n18 | Sceaux · Points | 13 | 8 mots (62 %) | 18 mots (138 %) | 137 | ★★☆ |
| n19 | Sceaux | 10 | 6 mots (60 %) | 8 mots (80 %) | 173 | ★★☆ |
| n20 | Sceaux | 12 | 7 mots (58 %) | 9 mots (75 %) | 139 | ★★☆ |
| n21 | Sceaux · Points | 17 | 11 mots (65 %) | 26 mots (échec) | 176 | ★★☆ |
| n22 | Sceaux | 10 | 6 mots (60 %) | 9 mots (90 %) | 200 | ★★☆ |
| n23 | Sceaux | 32 | 21 mots (66 %) | 32 mots (100 %) | 168 | ★★☆ |
| n24 | Sceaux · Points | 19 | 12 mots (63 %) | 27 mots (142 %) | 181 | ★★☆ |
| n25 | Sceaux | 23 | 15 mots (65 %) | 23 mots (100 %) | 191 | ★★☆ |
| n26 | Sceaux | 17 | 11 mots (65 %) | 15 mots (88 %) | 135 | ★★☆ |
| n27 | Sceaux · Points | 35 | 23 mots (66 %) | 34 mots (97 %) | 108 | ★★☆ |
| n28 | Sceaux | 13 | 8 mots (62 %) | 10 mots (77 %) | 214 | ★★☆ |
| n29 | Sceaux | 10 | 6 mots (60 %) | 7 mots (70 %) | 162 | ★★☆ |
| n30 | Sceaux · Points | 26 | 17 mots (65 %) | 38 mots (146 %) | 106 | ★★☆ |
| n31 | Plombs | 11 | 7 mots (64 %) | 8 mots (73 %) | 84 | ★★☆ |
| n32 | Plombs | 11 | 7 mots (64 %) | 6 mots (55 %) | 181 | ★★☆ |
| n33 | Plombs · Sceaux | 13 | 8 mots (62 %) | 10 mots (77 %) | 91 | ★★☆ |
| n34 | Plombs | 11 | 7 mots (64 %) | 9 mots (82 %) | 67 | ★★☆ |
| n35 | Plombs | 14 | 9 mots (64 %) | 8 mots (57 %) | 158 | ★★☆ |
| n36 | Plombs · Points | 21 | 14 mots (67 %) | 30 mots (143 %) | 109 | ★★☆ |
| n37 | Plombs | 14 | 9 mots (64 %) | 11 mots (79 %) | 134 | ★★☆ |
| n38 | Plombs | 11 | 7 mots (64 %) | 10 mots (91 %) | 78 | ★★☆ |
| n39 | Plombs · Sceaux | 29 | 19 mots (66 %) | 22 mots (76 %) | 88 | ★★☆ |
| n40 | Plombs | 11 | 7 mots (64 %) | 12 mots (109 %) | 155 | ★★☆ |
| n41 | Plombs | 15 | 10 mots (67 %) | 13 mots (87 %) | 91 | ★★☆ |
| n42 | Plombs · Points | 28 | 19 mots (68 %) | 42 mots (échec) | 85 | ★★☆ |
| n43 | Plombs | 17 | 11 mots (65 %) | 12 mots (71 %) | 108 | ★★☆ |
| n44 | Plombs | 13 | 8 mots (62 %) | 12 mots (92 %) | 187 | ★★☆ |
| n45 | Plombs · Sceaux | 20 | 13 mots (65 %) | 30 mots (échec) | 89 | ★★☆ |
| n46 | Encre | 12 | 8 mots (67 %) | 12 mots (100 %) | 214 | ★★☆ |
| n47 | Encre | 12 | 8 mots (67 %) | 10 mots (83 %) | 108 | ★★☆ |
| n48 | Encre · Points | 27 | 18 mots (67 %) | 54 mots (échec) | 141 | ★★☆ |
| n49 | Encre | 11 | 7 mots (64 %) | 7 mots (64 %) | 176 | ★★☆ |
| n50 | Encre | 11 | 7 mots (64 %) | 10 mots (91 %) | 111 | ★★☆ |
| n51 | Encre · Points | 27 | 18 mots (67 %) | 36 mots (133 %) | 90 | ★★☆ |
| n52 | Encre | 11 | 7 mots (64 %) | 8 mots (73 %) | 174 | ★★☆ |
| n53 | Encre | 12 | 8 mots (67 %) | 10 mots (83 %) | 191 | ★★☆ |
| n54 | Encre · Points | 25 | 17 mots (68 %) | 41 mots (échec) | 107 | ★★☆ |
| n55 | Encre | 12 | 8 mots (67 %) | 9 mots (75 %) | 133 | ★★☆ |
| n56 | Encre | 11 | 7 mots (64 %) | 8 mots (73 %) | 122 | ★★☆ |
| n57 | Encre · Points | 31 | 21 mots (68 %) | 45 mots (145 %) | 204 | ★★☆ |
| n58 | Encre | 11 | 7 mots (64 %) | 9 mots (82 %) | 178 | ★★☆ |
| n59 | Encre | 12 | 8 mots (67 %) | 9 mots (75 %) | 120 | ★★☆ |
| n60 | Encre · Sceaux | 25 | 17 mots (68 %) | 25 mots (100 %) | 126 | ★★☆ |
| n61 | Cachets | 14 | 9 mots (64 %) | 10 mots (71 %) | 16 | ★★☆ |
| n62 | Cachets | 18 | 12 mots (67 %) | 12 mots (67 %) | 12 | ★★☆ |
| **n63** | Cachets · Points | 21 | 14 mots (67 %) | 33 mots (échec) | 46 | ★★☆ |
| n64 | Cachets | 15 | 10 mots (67 %) | 11 mots (73 %) | 19 | ★★☆ |
| n65 | Cachets | 13 | 9 mots (69 %) | 10 mots (77 %) | 23 | ★★☆ |
| n66 | Cachets · Points | 23 | 16 mots (70 %) | 39 mots (échec) | 44 | ★★☆ |
| n67 | Cachets | 13 | 9 mots (69 %) | 9 mots (69 %) | 24 | ★★☆ |
| **n68** ⏳ | Cachets | 18 | 12 mots (67 %) | 12 mots (67 %) | 4 | ★★☆ |
| **n69** | Cachets · Points | 26 | 18 mots (69 %) | 41 mots (échec) | 100 | ★★☆ |
| n70 | Cachets | 13 | 9 mots (69 %) | 10 mots (77 %) | 19 | ★★☆ |
| n71 | Cachets | 12 | 8 mots (67 %) | 8 mots (67 %) | 14 | ★★☆ |
| n72 | Cachets · Encre | 15 | 10 mots (67 %) | 16 mots (107 %) | 42 | ★★☆ |
| n73 | Cachets | 13 | 9 mots (69 %) | 10 mots (77 %) | 20 | ★★☆ |
| n74 | Cachets | 13 | 9 mots (69 %) | 10 mots (77 %) | 20 | ★★☆ |
| n75 | Cachets · Encre | 16 | 11 mots (69 %) | 12 mots (75 %) | 37 | ★★☆ |
| n76 | Rimes | 23 | 16 mots (70 %) | 14 mots (61 %) | 116 | ★★☆ |
| n77 | Rimes | 13 | 9 mots (69 %) | 20 mots (échec) | 176 | ★★☆ |
| n78 | Rimes · Cachets | 13 | 9 mots (69 %) | 11 mots (85 %) | 96 | ★★☆ |
| **n79** | Rimes | 23 | 16 mots (70 %) | 5 mots (22 %) | 90 | ★★☆ |
| n80 | Rimes | 13 | 9 mots (69 %) | 8 mots (62 %) | 136 | ★★☆ |
| n81 | Rimes · Points | 24 | 17 mots (71 %) | 42 mots (échec) | 174 | ★★☆ |
| n82 | Rimes | 13 | 9 mots (69 %) | 18 mots (138 %) | 81 | ★★☆ |
| n83 | Rimes | 14 | 10 mots (71 %) | 18 mots (129 %) | 154 | ★★☆ |
| n84 | Rimes · Sceaux | 14 | 10 mots (71 %) | 14 mots (100 %) | 175 | ★★☆ |
| n85 | Rimes | 13 | 9 mots (69 %) | 10 mots (77 %) | 184 | ★★☆ |
| n86 | Rimes | 17 | 12 mots (71 %) | 15 mots (88 %) | 161 | ★★☆ |
| n87 | Rimes · Encre | 14 | 10 mots (71 %) | 9 mots (64 %) | 140 | ★★☆ |
| n88 | Rimes | 26 | 19 mots (73 %) | 13 mots (50 %) | 123 | ★★☆ |
| n89 | Rimes | 16 | 11 mots (69 %) | 16 mots (100 %) | 77 | ★★☆ |
| n90 | Rimes · Cachets | 18 | 13 mots (72 %) | 18 mots (100 %) | 62 | ★★☆ |
| n91 | Plombs · Sceaux | 14 | 10 mots (71 %) | 16 mots (114 %) | 112 | ★★☆ |
| n92 | Encre · Cachets | 39 | 29 mots (74 %) | 14 mots (36 %) | 30 | ★★☆ |
| n93 | Rimes · Cachets | 14 | 10 mots (71 %) | 10 mots (71 %) | 58 | ★★☆ |
| **n94** | Cachets · Encre | 17 | 12 mots (71 %) | 16 mots (94 %) | 8 | ★★☆ |
| n95 | Encre · Sceaux | 14 | 10 mots (71 %) | 9 mots (64 %) | 105 | ★★☆ |
| n96 | Plombs · Sceaux | 17 | 12 mots (71 %) | 14 mots (82 %) | 120 | ★★☆ |
| n97 | Sceaux · Cachets | 15 | 11 mots (73 %) | 14 mots (93 %) | 36 | ★★☆ |
| n98 | Plombs · Cachets | 18 | 13 mots (72 %) | 13 mots (72 %) | 41 | ★★☆ |
| n99 | Rimes · Plombs | 23 | 17 mots (74 %) | 16 mots (70 %) | 145 | ★★☆ |
| n100 | Encre · Plombs | 14 | 10 mots (71 %) | 9 mots (64 %) | 191 | ★★☆ |
| n101 | Encre · Rimes | 13 | 9 mots (69 %) | 14 mots (108 %) | 135 | ★★☆ |
| n102 | 6+ lettres · Cachets | 13 | 9 mots (69 %) | échec | 53 | ★★☆ |
| **n103** | Encre · Cachets | 15 | 11 mots (73 %) | 12 mots (80 %) | 22 | ★★☆ |
| n104 | Rimes · Sceaux | 16 | 12 mots (75 %) | 15 mots (94 %) | 194 | ★★☆ |
| n105 | 6+ lettres · Sceaux · Cachets | 20 | 15 mots (75 %) | échec | 51 | ★★☆ |
| n106 | Cachets · Plombs | 14 | 10 mots (71 %) | 9 mots (64 %) | 68 | ★★☆ |
| **n107** | Encre · 6+ lettres | 13 | 9 mots (69 %) | échec | 118 | ★★☆ |
| n108 | Cachets · Encre | 18 | 13 mots (72 %) | 16 mots (89 %) | 44 | ★★☆ |
| **n109** | Cachets · Encre | 20 | 15 mots (75 %) | 15 mots (75 %) | 19 | ★★☆ |
| **n110** ⏳ | Rimes · Cachets | 34 | 26 mots (76 %) | 37 mots (109 %) | 7 | ★★☆ |
| n111 | 6+ lettres · Sceaux | 16 | 12 mots (75 %) | échec | 136 | ★★☆ |
| **n112** | Cachets · Rimes | 16 | 12 mots (75 %) | 11 mots (69 %) | 32 | ★★☆ |
| n113 | Encre · 6+ lettres | 17 | 13 mots (76 %) | échec | 129 | ★★☆ |
| n114 | Encre · Rimes · Plombs | 21 | 16 mots (76 %) | 22 mots (105 %) | 208 | ★★☆ |
| n115 | Encre · Rimes · Sceaux | 14 | 10 mots (71 %) | 13 mots (93 %) | 123 | ★★☆ |
| n116 | 6+ lettres · Plombs · Sceaux | 20 | 15 mots (75 %) | échec | 83 | ★★☆ |
| n117 | Sceaux · Rimes · 6+ lettres | 19 | 14 mots (74 %) | échec | 218 | ★★☆ |
| n118 | Sceaux · 6+ lettres · Encre | 15 | 11 mots (73 %) | échec | 122 | ★★☆ |
| n119 | Encre · Cachets · Rimes | 21 | 16 mots (76 %) | 22 mots (105 %) | 50 | ★★☆ |
| n120 | Sceaux · Encre · Rimes | 27 | 21 mots (78 %) | 34 mots (126 %) | 198 | ★★☆ |
