---
title: "Toolset : 129 outils locaux pour Claude Code"
description: "Installez et utilisez Toolset dans Claude Code : 129 outils locaux pour les calculs, la finance, les dates, les CSV, le JSON, les PDF, les QR codes, les codes-barres et le SQL, avec exemples."
lang: fr
---

# Toolset : 129 outils locaux pour Claude Code

[English](../toolset.md)

Toolset ajoute à Claude Code 129 outils qui tournent sur votre ordinateur : calculs, finance, dates, unités, textes, CSV, JSON, PDF, QR codes, codes-barres et SQL. Vous tapez `/toolset` suivi de votre demande. Claude choisit le bon outil, un programme fait le calcul, puis Claude répond à partir du résultat exact.

Un modèle de langage peut se tromper en comptant des jours ou en triant un tableau. Toolset confie ces opérations à un programme, qui donne le même résultat à chaque fois pour les mêmes valeurs, sauf pour les tirages au hasard.

**Sur cette page :** [Installer](#installer-toolset) · [Utiliser](#utiliser-toolset) · [Exemples](#exemples-dutilisation) · [Fichiers et sécurité](#fichiers-et-sécurité) · [Tous les outils](#liste-complète-des-129-outils) · [Questions fréquentes](#questions-fréquentes)

## L'essentiel

| Question | Réponse |
|---|---|
| Qu'est-ce que c'est ? | Un skill pour Claude Code, avec son programme local |
| Comment le lancer ? | `/toolset` suivi d'une demande, ou du nom d'un outil |
| Combien d'outils ? | 129, en 16 familles |
| Que faut-il ? | Claude Code et Node.js 24 ou plus récent |
| Se lance-t-il tout seul ? | Non, seulement quand vous tapez `/toolset` |
| Où se font les calculs ? | Sur votre ordinateur |

## Installer Toolset

### Depuis la marketplace

Il faut [Claude Code](https://code.claude.com/docs) et [Node.js](https://nodejs.org) 24 ou plus récent. Dans Claude Code :

```text
/plugin install toolset --marketplace jeremygachet/ai-toolset
```

Avant la version 2.1.275 de Claude Code, il faut deux commandes :

```text
/plugin marketplace add jeremygachet/ai-toolset
/plugin install toolset@jaycreation
```

Pour mettre à jour : `claude plugin update toolset@jaycreation`. Pour désinstaller : `claude plugin uninstall toolset@jaycreation`. Gardez une seule des deux installations : le plugin et un skill personnel répondraient tous les deux à `/toolset`.

### Depuis les sources

Il faut [Claude Code](https://code.claude.com/docs) et [Node.js](https://nodejs.org) 24 ou plus récent. `node --version` affiche la version installée.

1. Récupérez le projet et ouvrez un terminal dans son dossier :

   ```powershell
   git clone https://github.com/jeremygachet/ai-toolset.git
   cd ai-toolset
   ```

2. Installez ce dont la construction a besoin :

   ```powershell
   npm ci --ignore-scripts
   ```

3. Construisez Toolset dans votre dossier de skills personnels :

   ```powershell
   node scripts/build-skill.mjs "$HOME/.claude/skills/toolset"
   ```

4. Dans Claude Code, tapez `/toolset list`. Si la commande n'apparaît pas, redémarrez Claude Code.

Ces commandes fonctionnent dans PowerShell, sous macOS et sous Linux. Le dossier installé pèse environ 8 Mo et n'a plus besoin du projet.

### Installer Toolset pour un seul projet

Construisez-le dans le dossier `.claude/skills` de ce projet, à la place de l'étape 3 :

```powershell
node scripts/build-skill.mjs "chemin/du/projet/.claude/skills/toolset"
```

### Mettre à jour ou désinstaller

Pour désinstaller, supprimez le dossier `.claude/skills/toolset` de votre dossier personnel. Pour mettre à jour, supprimez-le, récupérez la nouvelle version du projet, puis reprenez les étapes 2 et 3. La construction refuse d'écrire dans un dossier qui existe déjà.

## Utiliser Toolset

| Vous tapez | Ce qui se passe |
|---|---|
| `/toolset` suivi d'une demande | Claude choisit un ou plusieurs outils, les lance et dit lesquels ont servi |
| `/toolset vat 1200 20 add` | Seul l'outil nommé est lancé, avec vos valeurs |
| `/toolset list` | La liste des outils s'affiche, par famille |
| `/toolset list finance` | La liste d'une seule famille s'affiche |
| `/toolset` | Claude reprend votre dernière demande |

- **Une demande à la fois.** Chaque `/toolset` vaut pour une demande. Relancez la commande pour la suivante.
- **Pas de devinette.** S'il manque une valeur, Claude vous la demande. Par exemple, `vat 1500 20` ne dit pas si le montant est hors taxes ou toutes taxes comprises.
- **Langue.** Écrivez votre demande en français ou dans une autre langue : Claude répond dans la vôtre. La liste affichée par `/toolset list` est en anglais ; celle de cette page est en français.
- **Écriture française.** Vous pouvez écrire `1 234,56` et `4/1/2027` : Claude les convertit pour le programme.
- **Rien ne convient ?** Claude le dit, puis répond normalement.

## Exemples d'utilisation

### Calculer une TVA, un prêt ou une croissance

```text
/toolset ajoute 20 % de TVA à 1 234,56 €
/toolset mensualité et coût des intérêts pour 210 000 € sur 20 ans à 3,6 %
/toolset mon chiffre d'affaires est passé de 120 000 à 184 000 € en 3 ans, combien par an ?
```

Résultats : 1 481,47 € TTC ; 1 228,73 € par mois et 84 896,18 € d'intérêts, hors assurance ; environ 15,3 % par an.

### Compter des jours ouvrés

```text
/toolset combien de jours ouvrés du 4 janvier au 26 mars 2027, les deux jours compris, sans jour férié ?
```

Résultat : 60 jours ouvrés. L'outil ne connaît pas les jours fériés : donnez leurs dates pour les retirer.

### Nettoyer et trier un tableau CSV

```text
/toolset retire les doublons de C:/Documents/ventes.csv, trie par montant décroissant et enregistre dans C:/Documents/ventes-triees.csv
```

Claude enchaîne [deux outils](#tableaux-csv), `handle_duplicates` puis `sort_filter`, ou lance les deux comme étapes de `transform_csv`, qui lit et écrit le tableau une seule fois. Le fichier de départ ne change pas.

### Lire, découper ou comparer des PDF

```text
/toolset quel est le préavis dans C:/Documents/contrat.pdf ?
/toolset garde les pages 2 à 4 de C:/Documents/contrat.pdf dans C:/Documents/extrait.pdf
/toolset qu'est-ce qui change entre C:/Documents/contrat.pdf et C:/Documents/contrat-v2.pdf ?
```

### Créer et lire des QR codes

```text
/toolset fais un QR code pour https://example.com dans C:/Documents/site.png
/toolset fais un QR code pour chaque ligne de C:/Documents/liens.txt, en PNG dans C:/Documents/codes
/toolset que dit le QR code de C:/Documents/photo.jpg ?
```

La version, la correction d'erreur et le masque sont choisis automatiquement. Vous pouvez les fixer : « version 5, niveau H ».

### Créer et lire des codes-barres

```text
/toolset fais un code-barres EAN-13 pour 590123412345 dans C:/Documents
/toolset lis le code-barres de C:/Documents/etiquette-ean13.png
/toolset fais des étiquettes Code 128 en SVG pour REF-001 et REF-002 dans C:/Documents/codes
```

12 formats sont connus, dont EAN, UPC, Code 128, Data Matrix, PDF417 et Aztec. Un code-barres peut être mal lu : vérifiez le texte avant de l'utiliser pour un stock ou un paiement.

### Mettre en forme et vérifier du SQL

```text
/toolset vérifie ce SQL : SELECT * FROM orders WHERE total = NULL
/toolset mets en forme C:/Documents/rapport.sql pour PostgreSQL
/toolset transforme C:/Documents/ventes.csv en instructions INSERT pour la table sales
```

Les [outils SQL](#sql) ne font que lire et réécrire le texte SQL. Ils ne l'exécutent jamais, ne voient pas votre base et ne peuvent pas prouver qu'une requête est sûre. Testez sur une copie des données.

### Lancer plusieurs appels d'un coup

Une demande peut contenir de 1 à 100 appels : `{"batch":[{"id":"a","operation":"percentage","args":{"percent":15,"whole":240}}, ...]}`. La réponse a `ok`, `failed` et `results`, avec un résultat pour chaque appel, dans l'ordre. Un appel qui échoue n'en arrête aucun autre, et chaque appel a son propre délai. Si la réponse dépasse 20 000 caractères, ajoutez `output_path` pour l'écrire dans un nouveau fichier, sinon elle est refusée avec `TOO_LARGE`. Claude s'en sert lui-même quand c'est utile. La [page dédiée au lot](batch.md) donne le formulaire et une vraie réponse.

Vous pouvez aussi lire la liste des outils en JSON, avec `list --json`, ou dans le fichier `program/tools.json` de la skill installée.

### Appeler un outil par son nom

```text
/toolset convert_unit length 26.2 mi km
/toolset roll_dice 3d6+2
/toolset calculate_age 1981-03-14 2026-12-20
```

Chaque outil a une fiche avec ses paramètres et un exemple complet : suivez les liens de la [liste](#liste-complète-des-129-outils).

## Fichiers et sécurité

- **Dans le dossier courant**, Toolset peut lire un fichier sans demander d'autorisation.
- **Ailleurs, ou pour créer un fichier**, Claude annonce le fichier et passe par une commande séparée, que Toolset n'autorise pas d'avance. Selon votre mode de permission, Claude Code vous demande alors votre accord ; en mode automatique, il peut continuer sans question.
- **Un fichier existant n'est jamais remplacé.** Le résultat va toujours dans un nouveau fichier.
- **Sont refusés :** les dossiers cachés, les fichiers qui ressemblent à des clés ou à des mots de passe (`.env`, `.pem`, `credentials.json`) et les chemins réseau.
- **Limites :** 100 Mo par fichier, 10 secondes par calcul et 60 secondes pour les opérations longues.
- **Confidentialité :** les calculs se font sur votre ordinateur. Le résultat, et le texte extrait d'un fichier, entrent dans votre conversation avec Claude comme tout ce que Claude lit.

## Liste complète des 129 outils

Le nom de chaque outil mène à sa fiche : utilité, paramètres, exemple avec son résultat, limites et questions fréquentes.

### Calculs et statistiques

| Outil | Ce qu'il fait | Exemple |
|---|---|---|
| [`evaluate_expression`](outils/evaluate-expression-calculer-formule-mathematique.md) | Calculer une formule : + - * / ^, parenthèses, racines, logarithmes, trigonométrie | `/toolset calcule (1250 + 340) * 1,2 / 12` |
| [`percentage`](outils/percentage-calculer-pourcentage-montant-total.md) | Calculer un pourcentage : 15 % de 240, la part de 36 sur 240, ou le total dont 36 fait 15 % | `/toolset 15 % de 240, ça fait combien ?` |
| [`percentage_change`](outils/percentage-change-taux-evolution-hausse-baisse.md) | Calculer l'évolution en pourcentage entre deux valeurs | `/toolset de 48 000 à 54 000, quelle évolution en pourcentage ?` |
| [`aspect_ratio`](outils/aspect-ratio-format-image-ecran-redimensionner.md) | Trouver le format d'une image ou d'un écran (16:9) et changer sa taille sans la déformer | `/toolset quel est le format d'une image de 4000 x 3000 ?` |
| [`simplify_or_split_ratio`](outils/simplify-or-split-ratio-simplifier-rapport-partager-total.md) | Simplifier un rapport entre deux nombres, ou partager un total selon ce rapport | `/toolset simplifie le rapport 12:18` |
| [`solve_proportion`](outils/solve-proportion-regle-de-trois.md) | Faire une règle de trois : trouver le terme qui manque dans a/b = c/d | `/toolset 300 g de farine pour 4 personnes, combien pour 6 ?` |
| [`power`](outils/power-calculer-puissance-exposant.md) | Calculer une puissance, avec tous les chiffres quand c'est possible | `/toolset combien fait 2 puissance 64 ?` |
| [`factorial`](outils/factorial-nombre-ordres-possibles.md) | Calculer une factorielle exacte, de 0 à 1000 | `/toolset calcule la factorielle de 25` |
| [`fraction_arithmetic`](outils/fraction-arithmetic-additionner-diviser-fractions.md) | Additionner, soustraire, multiplier ou diviser deux fractions | `/toolset combien font 3/4 + 2/3 ?` |
| [`gcd_lcm`](outils/gcd-lcm-calculer-pgcd-ppcm.md) | Trouver le PGCD et le PPCM de plusieurs nombres entiers | `/toolset quel est le PGCD et le PPCM de 126 et 90 ?` |
| [`logarithm`](outils/logarithm-calculer-log-ln-log2.md) | Calculer un logarithme dans une base au choix, ou le logarithme népérien (base e) | `/toolset log de 1000 en base 10` |
| [`modulo`](outils/modulo-reste-division-euclidienne.md) | Faire une division avec reste, aussi avec des décimales ou des nombres négatifs | `/toolset 250 bouteilles par cartons de 12, combien en reste-t-il ?` |
| [`check_prime_and_factor`](outils/check-prime-and-factor-nombre-premier-decomposition-facteurs.md) | Dire si un nombre entier est premier et le décomposer en facteurs premiers (24 chiffres au plus) | `/toolset est-ce que 97 est un nombre premier ?` |
| [`solve_quadratic`](outils/solve-quadratic-equation-second-degre-discriminant.md) | Résoudre une équation du second degré : ax² + bx + c = 0 | `/toolset résous 2x² - 4x - 6 = 0` |
| [`roman_numeral`](outils/roman-numeral-convertir-chiffres-romains.md) | Convertir un nombre en chiffres romains, ou des chiffres romains en nombre | `/toolset écris 2026 en chiffres romains` |
| [`statistics`](outils/statistics-moyenne-mediane-ecart-type.md) | Décrire une série de nombres : moyenne, médiane, écart-type, quartiles, valeurs atypiques | `/toolset moyenne, médiane et écart-type de 12, 15, 11, 14, 13 et 42` |
| [`percentile`](outils/percentile-centile-rang-serie.md) | Trouver un percentile d'une série, ou le rang d'une valeur dans la série | `/toolset 40e percentile de 15, 20, 35, 40, 50` |
| [`weighted_average`](outils/weighted-average-moyenne-ponderee-notes-coefficients.md) | Calculer une moyenne pondérée, comme des notes avec des coefficients | `/toolset moyenne de 14 coefficient 4 et 11 coefficient 2` |

### Argent, prêts et épargne

| Outil | Ce qu'il fait | Exemple |
|---|---|---|
| [`loan`](outils/loan-mensualite-pret-tableau-amortissement.md) | Calculer la mensualité et le coût d'un prêt, avec son tableau d'amortissement | `/toolset quelle mensualité pour 15 000 € à 4,5 % sur 48 mois ?` |
| [`mortgage`](outils/mortgage-simulation-pret-immobilier-mensualite.md) | Calculer la mensualité d'un prêt immobilier, avec apport, taxe, assurance et charges | `/toolset mensualité pour un bien à 250 000 €, 50 000 € d'apport, 3,5 % sur 20 ans` |
| [`compound_interest`](outils/compound-interest-calculer-interets-composes-epargne.md) | Calculer des intérêts composés, avec ou sans versement à la fin de chaque mois | `/toolset 1 000 € à 5 % par an pendant 10 ans, intérêts ajoutés chaque année` |
| [`simple_interest`](outils/simple-interest-calculer-interets-simples.md) | Calculer des intérêts simples | `/toolset intérêts simples sur 2 000 € à 4 % pendant 1 an et demi` |
| [`recurring_investment`](outils/recurring-investment-versement-mensuel-programme.md) | Calculer ce que rapporte un versement fixe au début de chaque mois | `/toolset 100 € versés chaque début de mois pendant 10 ans à 5 % par an` |
| [`savings_goal`](outils/savings-goal-combien-epargner-par-mois.md) | Trouver combien mettre de côté chaque mois pour atteindre une somme | `/toolset combien épargner par mois pour avoir 5 000 € dans 24 mois à 0 % ?` |
| [`cagr`](outils/cagr-taux-croissance-annuel-moyen-tcam.md) | Calculer le taux de croissance annuel moyen entre deux valeurs | `/toolset de 50 000 à 80 000 € en 4 ans, quel taux de croissance annuel moyen ?` |
| [`inflation`](outils/inflation-pouvoir-achat-prix-futur.md) | Calculer l'effet de l'inflation sur un prix et sur le pouvoir d'achat | `/toolset que coûtera dans 10 ans un achat de 1 000 € avec 3 % d'inflation ?` |
| [`doubling_time`](outils/doubling-time-regle-de-72-doubler-capital.md) | Trouver en combien de temps un placement double, ou le taux pour le doubler (règle de 72) | `/toolset en combien d'années une somme double à 4 % par an ?` |
| [`discount`](outils/discount-calculer-remise-prix-solde.md) | Calculer un prix après une ou deux remises, avec taxe si besoin | `/toolset 80 € avec 25 % de remise, quel prix ?` |
| [`vat`](outils/vat-calculer-tva-ht-ttc.md) | Ajouter ou retirer la TVA : passer du HT au TTC, ou du TTC au HT | `/toolset 1 250 € HT avec 20 % de TVA, ça fait combien TTC ?` |
| [`tip`](outils/tip-calculer-pourboire-par-personne.md) | Calculer un pourboire et la part de chacun | `/toolset pourboire de 10 % sur 84 € pour 4 personnes` |
| [`split_bill`](outils/split-bill-partager-addition-parts-egales.md) | Partager une addition en parts égales, avec taxe, pourboire et frais | `/toolset partage 126 € entre 4 personnes` |
| [`compare_unit_prices`](outils/compare-unit-prices-comparer-prix-kilo-litre.md) | Comparer des prix au kilo, au litre, au mètre ou à la pièce pour trouver le moins cher | `/toolset le moins cher : 500 g à 2,50 € ou 1 kg à 4 € ?` |
| [`electricity_cost`](outils/electricity-cost-consommation-electrique-appareil-kwh.md) | Calculer la consommation et le coût d'un appareil électrique | `/toolset coût d'un radiateur de 1500 W, 2 h par jour, 30 jours par mois, à 0,25 €/kWh` |
| [`fuel_cost`](outils/fuel-cost-cout-carburant-trajet-voiture.md) | Calculer le carburant et le coût d'un trajet | `/toolset carburant pour 465 km, 6,5 l aux 100 km, 1,75 € le litre, aller simple` |

### Unités et écrans

| Outil | Ce qu'il fait | Exemple |
|---|---|---|
| [`convert_unit`](outils/convert-unit-convertir-unites-mesure.md) | Convertir une longueur, un poids, un volume, une surface, une vitesse, une température ou des octets | `/toolset convertis 26,2 miles en kilomètres` |
| [`convert_number_base`](outils/convert-number-base-convertir-binaire-decimal-hexadecimal.md) | Changer un nombre de base : binaire, décimal, hexadécimal, 2 à 36 | `/toolset convertis 255 en hexadécimal` |
| [`screen_ppi`](outils/screen-ppi-calculer-densite-pixels-ecran.md) | Densité de pixels d'un écran (PPI) | `/toolset quel est le PPI d'un écran 27 pouces en 2560 x 1440 ?` |
| [`image_print_size`](outils/image-print-size-taille-impression-image.md) | Taille d'impression d'une image | `/toolset quelle taille pour imprimer une image de 3000 x 2400 à 300 DPI ?` |

### Dates, durées et fuseaux horaires

| Outil | Ce qu'il fait | Exemple |
|---|---|---|
| [`add_to_date`](outils/add-to-date-ajouter-jours-mois-echeance.md) | Ajouter ou retirer des années, mois, semaines ou jours à une date | `/toolset quel jour sera-t-on 30 jours après le 20/12/2026 ?` |
| [`calculate_age`](outils/calculate-age-age-exact-date-naissance.md) | Âge exact à une date, et prochain anniversaire | `/toolset quel âge a une personne née le 17/06/1984 au 20/12/2026 ?` |
| [`date_difference`](outils/date-difference-nombre-jours-entre-dates.md) | Écart entre deux dates, en jours et en années, mois et jours | `/toolset combien de jours entre le 20/12/2026 et le 14/07/2027 ?` |
| [`count_working_days`](outils/count-working-days-jours-ouvres-feries.md) | Nombre de jours ouvrés entre deux dates, avec vos jours fériés | `/toolset combien de jours ouvrés en décembre 2026, avec le 25/12/2026 férié ?` |
| [`iso_week_info`](outils/iso-week-info-numero-semaine-trimestre.md) | Numéro de semaine d'une date, jour de l'année et trimestre | `/toolset quel est le numéro de semaine du 20/12/2026 ?` |
| [`duration_between`](outils/duration-between-calculer-heures-ecoulees.md) | Durée écoulée entre deux dates avec heures, changements d'heure compris | `/toolset combien de temps entre 22h15 le 18/12/2026 et 6h45 le 19/12/2026 à Paris ?` |
| [`add_subtract_durations`](outils/add-subtract-durations-additionner-heures-minutes.md) | Additionner et soustraire des durées (heures, minutes, secondes) | `/toolset additionne 7h30, 8h15, 7h45, 8h et 6h30` |
| [`convert_time_zone`](outils/convert-time-zone-convertir-decalage-horaire.md) | Convertir une date et une heure d'un fuseau horaire à un autre | `/toolset 15h à Paris le 12/01/2027, quelle heure est-il à New York ?` |
| [`time_in_zones`](outils/time-in-zones-heure-actuelle-plusieurs-villes.md) | L'heure dans plusieurs villes, maintenant ou à un moment donné | `/toolset quelle heure est-il à Paris, Montréal et La Réunion ?` |
| [`format_datetime`](outils/format-datetime-date-iso-8601-heure-unix.md) | Écrire une date et heure en ISO 8601, heure Unix, date de semaine et jour de l’année | `/toolset donne le timestamp Unix du 15/01/2027 à 9h, heure de Paris` |
| [`unix_timestamp_to_date`](outils/unix-timestamp-to-date-lire-heure-unix.md) | Lire une heure Unix (timestamp) comme une date | `/toolset à quelle date correspond le timestamp 1800000000 en secondes ?` |
| [`relative_time`](outils/relative-time-ecart-temps-en-mots.md) | Dire un écart de temps en mots : « dans 3 jours », « il y a 2 heures » | `/toolset nous sommes le 20/12/2026 : dis en mots quand tombe le 04/01/2027` |

### Tirages et identifiants

| Outil | Ce qu'il fait | Exemple |
|---|---|---|
| [`random_numbers`](outils/random-numbers-tirer-nombres-hasard.md) | Tirer des nombres au hasard entre deux bornes | `/toolset tire 5 nombres différents entre 1 et 200, triés` |
| [`roll_dice`](outils/roll-dice-lancer-des-jeu-de-role.md) | Lancer des dés : 2d6, d20, 3d8+4 | `/toolset lance 3d6+2` |
| [`pick_items`](outils/pick-items-tirage-au-sort-liste.md) | Tirer au sort dans une liste, ou mélanger toute la liste | `/toolset tire au sort une personne parmi Alice, Bruno, Chloé et David` |
| [`random_colors`](outils/random-colors-couleurs-aleatoires-hex.md) | Tirer des couleurs au hasard | `/toolset tire 3 couleurs pastel au hasard` |
| [`uuid`](outils/uuid-generer-identifiant-unique-v4-v7.md) | Créer des identifiants UUID | `/toolset crée 2 UUID v4` |
| [`nanoid`](outils/nanoid-identifiants-courts-url.md) | Créer des identifiants courts (NanoID) | `/toolset crée 3 codes de 10 caractères sans lettres qui se ressemblent` |

### Fausses données de test

| Outil | Ce qu'il fait | Exemple |
|---|---|---|
| [`fake_values`](outils/fake-values-generateur-fausses-donnees-colonnes.md) | Fausses données de test avec les colonnes de votre choix | `/toolset crée 20 lignes avec id, nom complet et e-mail, en français` |
| [`fake_dataset`](outils/fake-dataset-faux-jeux-de-donnees-clients-commandes.md) | Jeux de fausses données tout faits : clients, commandes, logs | `/toolset crée 10 faux clients français en tableau` |

### Empreintes et encodages de texte

| Outil | Ce qu'il fait | Exemple |
|---|---|---|
| [`convert_encoding`](outils/convert-encoding-encoder-decoder-base64-url-html.md) | Encoder ou décoder un texte : Base64, URL, HTML, hexadécimal, binaire, Morse... | `/toolset encode « café & thé » pour un paramètre d'URL` |
| [`hash_text`](outils/hash-text-empreinte-sha256-md5-texte.md) | Calculer l'empreinte d'un texte : SHA-256, MD5... | `/toolset calcule le SHA-256 du texte « Bonjour »` |
| [`decode_jwt`](outils/decode-jwt-lire-jeton-json-web-token.md) | Lire le contenu d'un jeton JWT, sans vérifier sa signature | `/toolset décode ce JWT de test : eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiI0MiJ9.c2ln` |
| [`inspect_unicode`](outils/inspect-unicode-caracteres-invisibles-code-point.md) | Détailler chaque caractère d'un texte court, même invisible | `/toolset quel est le code Unicode du signe € ?` |

### Compter et analyser un texte

| Outil | Ce qu'il fait | Exemple |
|---|---|---|
| [`count_text`](outils/count-text-compter-mots-caracteres-texte.md) | Compter les caractères, mots, lignes, phrases ou paragraphes d'un texte | `/toolset combien de mots dans C:/Documents/compte-rendu.txt ?` |
| [`estimate_reading_time`](outils/estimate-reading-time-temps-lecture-discours.md) | Temps de lecture et de parole d'un texte | `/toolset combien de temps pour lire C:/Documents/compte-rendu.txt ?` |
| [`analyze_text`](outils/analyze-text-statistiques-vocabulaire-lisibilite.md) | Bilan d'un texte : mots, phrases, vocabulaire, mots les plus fréquents | `/toolset analyse le texte français C:/Documents/compte-rendu.txt` |
| [`find_duplicate_words`](outils/find-duplicate-words-reperer-mots-repetes.md) | Mots employés plusieurs fois dans un texte | `/toolset quels mots de 4 lettres ou plus se répètent dans C:/Documents/compte-rendu.txt ?` |
| [`find_repeated_phrases`](outils/find-repeated-phrases-detecter-expressions-redondantes.md) | Expressions répétées dans un texte | `/toolset quelles expressions se répètent dans C:/Documents/compte-rendu.txt ?` |
| [`extract_items`](outils/extract-items-extraire-emails-liens-hashtags.md) | Relever les e-mails, liens, hashtags ou mentions d'un texte | `/toolset relève les e-mails de C:/Documents/compte-rendu.txt, sans doublon` |
| [`show_whitespace`](outils/show-whitespace-afficher-espaces-insecables-tabulations.md) | Montrer les espaces, tabulations et caractères invisibles d'un texte | `/toolset montre les caractères invisibles de C:/Documents/compte-rendu.txt` |

### Tableaux CSV

| Outil | Ce qu'il fait | Exemple |
|---|---|---|
| [`analyze_columns`](outils/analyze-columns-analyser-fichier-csv-statistiques.md) | Décrire un CSV : lignes, types de colonnes, cellules vides, minimum, maximum, moyenne, médiane | `/toolset analyse les colonnes de C:/Documents/ventes.csv` |
| [`validate_csv`](outils/validate-csv-verifier-fichier-erreurs-lignes.md) | Vérifier un CSV : nombre de champs, guillemets, en-têtes en double, cellules vides | `/toolset vérifie que C:/Documents/contacts-a-verifier.csv est bien formé` |
| [`clean_cells`](outils/clean-cells-nettoyer-espaces-lignes-vides.md) | Nettoyer un CSV : espaces, lignes vides, valeurs nulles, majuscules et minuscules | `/toolset nettoie les espaces et les lignes vides de C:/Documents/contacts-a-nettoyer.csv` |
| [`change_delimiter`](outils/change-delimiter-convertir-virgule-point-virgule-tsv.md) | Changer le séparateur d'un CSV : virgule, point-virgule, tabulation (TSV)... | `/toolset convertis C:/Documents/export-virgules.csv en CSV à points-virgules` |
| [`format_layout`](outils/format-layout-guillemets-tableau-aligne.md) | Remettre en forme un CSV : guillemets partout ou au minimum, ou tableau aligné à lire | `/toolset affiche C:/Documents/ventes.csv en tableau aligné` |
| [`handle_duplicates`](outils/handle-duplicates-supprimer-doublons-csv.md) | Supprimer, isoler ou marquer les lignes en double d'un CSV | `/toolset supprime les lignes en double de C:/Documents/ventes.csv` |
| [`fill_or_drop_missing`](outils/fill-or-drop-missing-remplir-cellules-vides.md) | Remplir les cellules vides d'un CSV (valeur, moyenne, médiane, voisine) ou supprimer ces lignes | `/toolset remplis les heures vides de C:/Documents/heures-semaine.csv avec la moyenne` |
| [`sort_filter`](outils/sort-filter-trier-filtrer-lignes-csv.md) | Filtrer et trier les lignes d'un CSV | `/toolset garde les ventes de plus de 450 € dans C:/Documents/ventes.csv` |
| [`merge_columns`](outils/merge-columns-fusionner-colonnes-csv.md) | Réunir plusieurs colonnes d'un CSV en une nouvelle | `/toolset réunis Client et Ville en Libellé, avec un tiret, dans C:/Documents/ventes.csv` |
| [`split_column`](outils/split-column-separer-colonne-csv.md) | Diviser une colonne d'un CSV en plusieurs | `/toolset sépare Date en Jour, Mois, Année dans C:/Documents/factures-dates-francaises.csv` |
| [`transform_csv`](outils/transform-csv-csv-plusieurs-etapes-en-une-passe.md) | Run several steps on one CSV table, which is read once and written once: clean, sort, merge, split, and more | `/toolset supprime les doublons de C:/Documents/ventes.csv puis trie par montant` |
| [`csv_to_json`](outils/csv-to-json-convertir-tableau-objets.md) | Convertir un CSV en JSON | `/toolset convertis C:/Documents/ventes.csv en JSON` |
| [`json_to_csv`](outils/json-to-csv-convertir-donnees-excel.md) | Convertir un JSON en CSV | `/toolset convertis C:/Documents/commandes.json en CSV pour Excel français` |

### JSON

| Outil | Ce qu'il fait | Exemple |
|---|---|---|
| [`format_json`](outils/format-json-formater-minifier-trier-cles.md) | Mettre en forme ou compacter un JSON, et trier ses clés, sans changer les valeurs | `/toolset formate C:/Documents/produit-ancien.json avec 2 espaces` |
| [`validate_syntax`](outils/validate-syntax-valider-json-trouver-erreur.md) | Vérifier un JSON et situer la première erreur | `/toolset vérifie que C:/Documents/commandes.json est un JSON correct` |
| [`query_path`](outils/query-path-extraire-donnees-jsonpath.md) | Extraire des valeurs d'un JSON avec une expression JSONPath | `/toolset liste les villes présentes dans C:/Documents/commandes.json` |
| [`flatten_json`](outils/flatten-json-aplatir-objet-imbrique.md) | Aplatir un JSON imbriqué en un seul niveau de clés, comme a.b.0 | `/toolset aplatis C:/Documents/commandes.json` |
| [`unflatten_json`](outils/unflatten-json-reconstruire-json-imbrique.md) | Rétablir un JSON imbriqué à partir de clés aplaties, comme a.b.0 | `/toolset rétablis la structure de {"client.nom":"Durand","client.ville":"Lyon"}` |
| [`escape_string`](outils/escape-string-echapper-texte-guillemets.md) | Échapper un texte pour le placer dans une chaîne JSON | `/toolset échappe ce texte pour JSON : Il a dit "oui"` |
| [`unescape_string`](outils/unescape-string-decoder-chaine-echappee.md) | Retrouver le texte d'une chaîne JSON échappée | `/toolset décode cette chaîne JSON : Bonjour\nvoici le caf\u00e9` |
| [`infer_typescript`](outils/infer-typescript-generer-interfaces-types.md) | Créer les types TypeScript d'un exemple JSON | `/toolset crée les interfaces TypeScript de C:/Documents/commandes.json` |
| [`compare_json`](outils/compare-json-comparer-deux-json-differences.md) | Comparer deux JSON et lister les différences | `/toolset compare C:/Documents/produit-ancien.json et C:/Documents/produit-nouveau.json` |
| [`validate_schema`](outils/validate-schema-verifier-donnees-schema.md) | Vérifier des données JSON avec un schéma JSON Schema | `/toolset valide C:/Documents/produit-nouveau.json avec C:/Documents/produit-schema.json` |
| [`infer_schema`](outils/infer-schema-generer-schema-depuis-exemple.md) | Créer un schéma JSON Schema à partir d'un exemple JSON | `/toolset crée un schéma JSON Schema 2020-12 à partir de C:/Documents/commandes.json` |

### Pages de PDF

| Outil | Ce qu'il fait | Exemple |
|---|---|---|
| [`merge_pdfs`](outils/merge-pdfs-fusionner-plusieurs-fichiers.md) | Réunir plusieurs PDF en un seul, avec un choix de pages pour chacun | `/toolset fusionne contrat.pdf et annexe.pdf de C:/Documents dans C:/Documents/tout.pdf` |
| [`split_pdf`](outils/split-pdf-couper-fichier-plusieurs.md) | Couper un PDF en plusieurs fichiers | `/toolset coupe C:/Documents/contrat.pdf toutes les 2 pages, dans C:/Documents` |
| [`extract_pages`](outils/extract-pages-extraire-pages-choisies.md) | Extraire des pages d'un PDF, aussi les paires ou les impaires | `/toolset extrais les pages 3 et 4 de C:/Documents/contrat.pdf dans C:/Documents/prix.pdf` |
| [`delete_pages`](outils/delete-pages-supprimer-pages-inutiles.md) | Supprimer des pages d'un PDF | `/toolset enlève les pages 5 et 6 de C:/Documents/contrat.pdf dans C:/Documents/court.pdf` |
| [`reorder_pages`](outils/reorder-pages-changer-ordre-inverser.md) | Changer l'ordre des pages d'un PDF, ou l'inverser | `/toolset inverse l'ordre des pages de C:/Documents/versos.pdf dans C:/Documents/ordre.pdf` |
| [`arrange_pages`](outils/arrange-pages-composer-inserer-page-blanche.md) | Recomposer un PDF page par page : ordre, rotation, pages blanches | `/toolset page blanche après la page 1 de C:/Documents/annexe.pdf, dans C:/Documents/a.pdf` |
| [`duplicate_pages`](outils/duplicate-pages-repeter-document-pages.md) | Répéter un PDF entier, ou certaines de ses pages | `/toolset répète 3 fois C:/Documents/annexe.pdf dans C:/Documents/annexe-x3.pdf` |
| [`rotate_pages`](outils/rotate-pages-tourner-page-droite-gauche.md) | Tourner des pages d'un PDF | `/toolset tourne à droite la page 2 de C:/Documents/contrat.pdf, dans C:/Documents/p2.pdf` |
| [`interleave_pdfs`](outils/interleave-pdfs-alterner-recto-verso-scanne.md) | Alterner les pages de deux PDF, par exemple les rectos et les versos scannés | `/toolset alterne rectos.pdf et versos.pdf inversé (C:/Documents) dans C:/Documents/r.pdf` |
| [`crop_pages`](outils/crop-pages-rogner-marges-bords.md) | Rogner les bords des pages d'un PDF | `/toolset rogne de 10 mm chaque bord de C:/Documents/contrat.pdf dans C:/Documents/net.pdf` |
| [`add_margins`](outils/add-margins-ajouter-marge-reliure.md) | Ajouter des marges autour des pages d'un PDF | `/toolset ajoute 15 mm à gauche de C:/Documents/contrat.pdf, dans C:/Documents/relie.pdf` |
| [`resize_pages`](outils/resize-pages-convertir-format-a4-letter.md) | Changer le format des pages d'un PDF, par exemple de Letter à A4 | `/toolset passe C:/Documents/lettre-us.pdf au format A4 dans C:/Documents/lettre-a4.pdf` |
| [`tile_pages_on_sheets`](outils/tile-pages-on-sheets-plusieurs-pages-par-feuille.md) | Mettre 2, 4, 6 ou 9 pages par feuille | `/toolset 2 pages par feuille A4 pour C:/Documents/contrat.pdf, dans C:/Documents/eco.pdf` |
| [`make_booklet`](outils/make-booklet-creer-livret-imprimer.md) | Préparer un livret à imprimer en recto verso et à plier | `/toolset fais un livret A4 avec C:/Documents/contrat.pdf, dans C:/Documents/livret.pdf` |
| [`flatten_form_fields`](outils/flatten-form-fields-aplatir-formulaire-rempli.md) | Figer un formulaire PDF : les valeurs restent visibles, plus rien n'est modifiable | `/toolset fige le formulaire C:/Documents/formulaire.pdf dans C:/Documents/inscription.pdf` |

### Lire un PDF

| Outil | Ce qu'il fait | Exemple |
|---|---|---|
| [`extract_text`](outils/extract-text-extraire-texte-pages.md) | Lire le texte d'un PDF, ou de certaines pages | `/toolset extrais le texte de la page 4 de C:/Documents/contrat.pdf` |
| [`count_words`](outils/count-words-compter-mots-caracteres.md) | Compter les mots et les caractères d'un PDF | `/toolset combien de mots dans C:/Documents/contrat.pdf ?` |
| [`compare_text`](outils/compare-text-comparer-deux-versions.md) | Comparer le texte de deux PDF : lignes ajoutées et supprimées | `/toolset compare C:/Documents/contrat.pdf et C:/Documents/contrat-v2.pdf` |
| [`page_sizes`](outils/page-sizes-nombre-pages-dimensions.md) | Nombre de pages d'un PDF, format, orientation et rotation | `/toolset combien de pages et quel format pour C:/Documents/rapport.pdf ?` |
| [`list_fonts`](outils/list-fonts-polices-incorporees.md) | Polices d'un PDF, et si elles sont incorporées | `/toolset quelles polices dans C:/Documents/contrat.pdf, et sont-elles incorporées ?` |
| [`list_color_spaces`](outils/list-color-spaces-verifier-couleurs-cmjn-rvb.md) | Espaces de couleur d'un PDF : gris, RVB, CMJN, tons directs | `/toolset C:/Documents/rapport.pdf est-il en CMJN ou en RVB ?` |
| [`analyze_file_size`](outils/analyze-file-size-pdf-trop-lourd-analyser-poids.md) | Ce qui prend de la place dans un PDF : images, polices, contenu | `/toolset qu'est-ce qui prend de la place dans C:/Documents/rapport.pdf ?` |
| [`show_structure`](outils/show-structure-signets-pieces-jointes-balisage.md) | Signets, formulaire, balisage et pièces jointes d'un PDF | `/toolset quels sont les signets de C:/Documents/rapport.pdf ?` |
| [`show_version`](outils/show-version-version-fichier-protege.md) | Version d'un PDF, et s'il est protégé | `/toolset quelle est la version de C:/Documents/contrat.pdf ?` |
| [`inspect_all`](outils/inspect-all-metadonnees-proprietes-completes.md) | Fiche complète d'un PDF : pages, propriétés, polices, couleurs, poids, pièces jointes | `/toolset qui est l'auteur de C:/Documents/annexe.pdf, et quand a-t-il été créé ?` |

### QR codes

| Outil | Ce qu'il fait | Exemple |
|---|---|---|
| [`create_qr`](outils/create-qr-creer-qr-code-png-svg.md) | Créer des QR codes en PNG ou SVG à partir d'un lien, d'un Wi-Fi ou d'un texte | `/toolset fais un QR code pour https://example.com dans C:/Documents/site.png` |
| [`read_qr`](outils/read-qr-lire-qr-code-image.md) | Lire les QR codes d'une image PNG ou JPEG et en donner le texte | `/toolset lis le QR code dans C:/Documents/affiche-qr.png` |

### Codes-barres

| Outil | Ce qu'il fait | Exemple |
|---|---|---|
| [`read_barcode`](outils/read-barcode-lire-code-barres-image-png-jpeg.md) | Read the barcodes (EAN, UPC, Code 128, Data Matrix, PDF417, Aztec...) in PNG or JPEG images | `/toolset lis le code-barres de C:/Documents/etiquette-ean13.png` |
| [`create_barcode`](outils/create-barcode-creer-code-barres-png-svg.md) | Create barcode images (EAN, UPC, Code 128, Data Matrix, PDF417, Aztec...) as PNG or SVG, one for each text | `/toolset fais un code-barres EAN-13 pour 590123412345 dans C:/Documents` |

### Empreintes et doublons de fichiers

| Outil | Ce qu'il fait | Exemple |
|---|---|---|
| [`checksum_file`](outils/checksum-file-verifier-empreinte-sha256-md5.md) | Calculer l'empreinte d'un fichier (SHA-256, MD5...) et la comparer à celle attendue | `/toolset calcule le SHA-256 de C:/Documents/contrat.pdf` |
| [`find_duplicate_files`](outils/find-duplicate-files-trouver-fichiers-en-double.md) | Trouver les fichiers au contenu identique dans des dossiers ou une liste de fichiers | `/toolset trouve les fichiers en double dans C:/Documents/dossier` |

### SQL

| Outil | Ce qu'il fait | Exemple |
|---|---|---|
| [`format_sql`](outils/format-sql-formateur-sql-mise-en-forme.md) | Format SQL text, one text or many, for reading or as one compact line, in 5 dialects, without running it | `/toolset mets en forme ce SQL pour PostgreSQL : select id,name from users where age>30` |
| [`check_sql`](outils/check-sql-verificateur-sql-erreurs-risques.md) | Check SQL text for syntax errors and risky or slow writing, with advice and safe fixes, without running it | `/toolset vérifie ce SQL : SELECT * FROM orders WHERE total = NULL` |
| [`parameterize_sql`](outils/parameterize-sql-sql-remplacer-valeurs-parametres.md) | Replace the values written in SQL text with placeholders and list the values, in the style of the dialect | `/toolset paramètre : SELECT * FROM users WHERE email = 'a@b.com'` |
| [`quote_sql`](outils/quote-sql-sql-entre-guillemets-noms-valeurs.md) | Quote SQL names and values for a dialect, with the escapes that PostgreSQL, MySQL, SQLite and SQL Server need | `/toolset mets entre guillemets les noms public.users et order pour PostgreSQL` |
| [`data_to_sql`](outils/data-to-sql-csv-json-vers-sql-insert.md) | Turn CSV or JSON rows into INSERT statements, or a list of values into an IN clause, for 5 SQL dialects | `/toolset transforme C:/Documents/ventes.csv en INSERT pour la table sales` |

## Questions fréquentes

### Pourquoi utiliser Toolset plutôt que demander directement à Claude ?

Pour les opérations qui demandent un résultat exact : compter, calculer, trier, convertir, comparer ou découper un fichier. Le programme applique toujours la même règle et signale ses conventions, comme un montant pris hors taxes. Pour rédiger, résumer ou traduire, Claude suffit.

### Toolset se déclenche-t-il tout seul ?

Non. Claude ne peut pas lancer Toolset de lui-même : il faut taper `/toolset`. Le reste du temps, il n'ajoute rien à la conversation.

### Combien de tokens Toolset consomme-t-il ?

Environ 5 000 tokens à chaque appel, selon une estimation faite à partir de la longueur du texte, plus la demande et le résultat. Entre deux appels, aucun.

### Toolset lit-il les PDF scannés ?

Non. `extract_text` lit le texte contenu dans un PDF. Une page scannée est une image : il faut d'abord une reconnaissance de caractères (OCR).

### Toolset ouvre-t-il les fichiers Excel ?

Non. Enregistrez d'abord la feuille en CSV depuis Excel, puis donnez ce fichier aux [outils CSV](#tableaux-csv). Pour garder les accents au retour, importez le CSV dans Excel en choisissant l'encodage UTF-8.

### Pourquoi un montant comme « 1 200,50 » n'est-il pas trié dans un CSV ?

Parce que l'espace entre les milliers n'est pas lu comme une partie du nombre, pas plus que le signe €. Écrivez `1200,50` dans le fichier. Un tri numérique s'arrête avec une explication, il ne donne pas un ordre faux.

### D'où viennent les calculs ?

Les moteurs viennent de [JellyKit](https://github.com/jellykitsite/jellykitsite.github.io), un projet libre sous licence MIT, © 2026 Vishal Arora. Le lecteur de QR codes est [qr](https://github.com/paulmillr/qr), de Paul Miller, sous licence MIT ou Apache 2.0. Les moteurs de JellyKit ont été corrigés et testés dans ce projet ; les écarts avec l'original sont [documentés](../fix-ledger/upstream-differences.md). Toolset lui-même est sous licence Apache 2.0. Ce n'est pas un produit d'Anthropic ni de JellyKit.

---

Toolset 2.3.0, mis à jour le 21 décembre 2026. [Retour à l'accueil du projet](../../README.fr.md)
