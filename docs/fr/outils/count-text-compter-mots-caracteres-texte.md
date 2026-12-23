---
title: "Compter les mots et les caractères d'un texte ou d'un fichier"
description: "Compte les mots, caractères avec ou sans espaces, lignes, phrases ou paragraphes d'un texte collé ou d'un fichier, avec la règle de comptage utilisée."
lang: fr
---

[English](../../tools/count-text-characters-words-sentences-lines.md)

# Compter les mots et les caractères d'un texte ou d'un fichier

`count_text` compte les mots, les caractères, les lignes, les phrases ou les paragraphes d'un texte collé ou d'un fichier. « Bonjour, l'été arrive. » contient 3 mots et 22 caractères, dont 20 sans les espaces. Un programme fait le compte, là où un modèle de langage donne souvent une estimation.

Outil `count_text` de [Toolset](../toolset.md), famille [Compter et analyser un texte](../toolset.md#compter-et-analyser-un-texte). Il fonctionne sur votre ordinateur, dans Claude Code.

## Quand utiliser `count_text` ?

- Respecter une longueur maximale : formulaire, résumé, annonce ou réseau social.
- Vérifier un nombre de signes, espaces compris, avant de rendre un article.
- Connaître le nombre de lignes et le type de fins de ligne d'un fichier.

## Comment lancer `count_text` dans Claude Code ?

Décrivez votre besoin, et Claude choisit l'outil :

```text
/toolset combien de mots dans C:/Documents/compte-rendu.txt ?
/toolset compte les caractères de « Bonjour, l'été arrive. »
/toolset combien de paragraphes dans C:/Documents/compte-rendu.txt ?
```

Ou appelez cet outil directement par son nom :

```text
/toolset count_text C:/Documents/compte-rendu.txt words
```

## Quels paramètres donner à `count_text` ?

| Paramètre | Valeur | Obligatoire | Description |
|---|---|---|---|
| `text` | texte | L'un des deux | Le contenu lui-même, s'il est court. Donnez `text` ou `path`, pas les deux. |
| `path` | texte | L'un des deux | Le chemin complet du fichier à lire, à la place de `text`. |
| `encoding` | `utf-8`, `utf-16le`, `utf-16be`, `windows-1252` | Non | L'encodage du fichier, seulement avec `path`. Par défaut : `utf-8`. |
| `unit` | `characters`, `words`, `lines`, `sentences`, `paragraphs` | Non | Ce qu'il faut compter : `characters` (caractères), `words` (mots), `lines` (lignes), `sentences` (phrases) ou `paragraphs` (paragraphes). |
| `units` | liste : `characters`, `words`, `lines`, `sentences`, `paragraphs`, `all` | Non | Plusieurs unités d'une seule lecture du texte, sous forme de liste : `["words", "sentences"]` donne les deux comptes, et `["all"]` donne les cinq (`characters`, `words`, `lines`, `sentences`, `paragraphs`). Indiquez `units` ou `unit`, pas les deux. Le résultat a une entrée pour chaque unité. |
| `paragraph_break` | `blank_line`, `newline` | Non | Seulement pour les paragraphes : `blank_line` si une ligne vide les sépare, `newline` si chaque retour à la ligne en commence un. Par défaut : `blank_line`. |

Vous n'avez pas à écrire ces noms : Claude les remplit à partir de votre phrase. S'il manque une valeur obligatoire, il vous la demande.

## Exemple avec `count_text`

Vous demandez : « Combien de mots dans C:/Documents/compte-rendu.txt ? »

Paramètres envoyés :

```json
{
  "path": "C:/Documents/compte-rendu.txt",
  "unit": "words"
}
```

Réponse de l'outil :

```json
{
  "operation": "count_text",
  "result": {
    "words": 32,
    "different_words": 24,
    "average_length": 5.81
  },
  "assumptions": [
    "Words are cut as in the Unicode standard: \"porte-monnaie\" is 2 words, and \"l'été\" is 1 that differs from \"été\". Microsoft Word can give another count. Straight and curved apostrophes are taken as the same."
  ]
}
```

Le fichier contient 32 mots, dont 24 différents. Un mot compte en moyenne 5,81 caractères.

## À savoir

- « porte-monnaie » compte pour 2 mots et « l'été » pour 1. Microsoft Word peut donner un autre total.
- Les retours à la ligne font partie des caractères. `without_spaces` retire les espaces, les tabulations et les retours à la ligne.
- Le nombre de phrases est une estimation : le point de « M. Dupont » et chaque retour à la ligne terminent aussi une phrase.

## Questions fréquentes

### Pourquoi Word ne trouve-t-il pas le même nombre de mots ?

Parce que la règle de découpage n'est pas la même. `count_text` suit le découpage Unicode, qui sépare les mots à trait d'union et ne compte pas la ponctuation isolée. Si une limite officielle s'applique, utilisez le logiciel demandé.

### Les signes se comptent-ils avec ou sans les espaces ?

Dans l'édition et la presse françaises, on compte en général les signes espaces compris. Prenez alors la valeur `characters`. La réponse donne aussi `without_spaces` si la consigne est de compter sans les espaces.

### Un émoji compte-t-il pour un caractère ?

Oui dans `characters`, qui compte les signes vus par un lecteur. Certains sites comptent autrement : `utf16_units` et `utf8_bytes` donnent deux autres mesures, plus grandes pour les émojis.

## Outils proches

- [Analyser un texte : mots fréquents, phrases, vocabulaire](analyze-text-statistiques-vocabulaire-lisibilite.md) : `analyze_text`
- [Calculer le temps de lecture d'un texte ou d'un discours](estimate-reading-time-temps-lecture-discours.md) : `estimate_reading_time`
- [Compter les mots d'un PDF, au total et par page](count-words-compter-mots-caracteres.md) : `count_words`

## Notes de version

### Toolset 2.1, 21 décembre 2026

- Plus rapide quand vous donnez du texte au lieu d'un fichier : l'appel tourne maintenant dans le premier processus, en 130 ms environ au lieu de 220 ms.

### Toolset 2, 21 décembre 2026

- Nouveau champ `units` : plusieurs unités, ou toutes, en une seule lecture du texte.

---

Toolset 2.3.0, mis à jour le 21 décembre 2026. [Installer Toolset](../toolset.md#installer-toolset) · [Tous les outils](../toolset.md#liste-complète-des-129-outils)
