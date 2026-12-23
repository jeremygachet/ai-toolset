---
title: "Toolset : {{COUNT}} outils locaux pour Claude Code"
description: "Installez et utilisez Toolset dans Claude Code : {{COUNT}} outils locaux pour les calculs, la finance, les dates, les CSV, le JSON, les PDF, les QR codes, les codes-barres et le SQL, avec exemples."
lang: fr
---

# Toolset : {{COUNT}} outils locaux pour Claude Code

[English](../toolset.md)

Toolset ajoute à Claude Code {{COUNT}} outils qui tournent sur votre ordinateur : calculs, finance, dates, unités, textes, CSV, JSON, PDF, QR codes, codes-barres et SQL. Vous tapez `/toolset` suivi de votre demande. Claude choisit le bon outil, un programme fait le calcul, puis Claude répond à partir du résultat exact.

Un modèle de langage peut se tromper en comptant des jours ou en triant un tableau. Toolset confie ces opérations à un programme, qui donne le même résultat à chaque fois pour les mêmes valeurs, sauf pour les tirages au hasard.

**Sur cette page :** [Installer](#installer-toolset) · [Utiliser](#utiliser-toolset) · [Exemples](#exemples-dutilisation) · [Fichiers et sécurité](#fichiers-et-sécurité) · [Tous les outils](#liste-complète-des-{{COUNT}}-outils) · [Questions fréquentes](#questions-fréquentes)

## L'essentiel

| Question | Réponse |
|---|---|
| Qu'est-ce que c'est ? | Un skill pour Claude Code, avec son programme local |
| Comment le lancer ? | `/toolset` suivi d'une demande, ou du nom d'un outil |
| Combien d'outils ? | {{COUNT}}, en 16 familles |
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
   {{GET}}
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

Chaque outil a une fiche avec ses paramètres et un exemple complet : suivez les liens de la [liste](#liste-complète-des-{{COUNT}}-outils).

## Fichiers et sécurité

- **Dans le dossier courant**, Toolset peut lire un fichier sans demander d'autorisation.
- **Ailleurs, ou pour créer un fichier**, Claude annonce le fichier et passe par une commande séparée, que Toolset n'autorise pas d'avance. Selon votre mode de permission, Claude Code vous demande alors votre accord ; en mode automatique, il peut continuer sans question.
- **Un fichier existant n'est jamais remplacé.** Le résultat va toujours dans un nouveau fichier.
- **Sont refusés :** les dossiers cachés, les fichiers qui ressemblent à des clés ou à des mots de passe (`.env`, `.pem`, `credentials.json`) et les chemins réseau.
- **Limites :** 100 Mo par fichier, 10 secondes par calcul et 60 secondes pour les opérations longues.
- **Confidentialité :** les calculs se font sur votre ordinateur. Le résultat, et le texte extrait d'un fichier, entrent dans votre conversation avec Claude comme tout ce que Claude lit.

## Liste complète des {{COUNT}} outils

Le nom de chaque outil mène à sa fiche : utilité, paramètres, exemple avec son résultat, limites et questions fréquentes.

{{LIST}}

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

Toolset {{VERSION}}, mis à jour le {{DATE}}. [Retour à l'accueil du projet](../../README.fr.md)
