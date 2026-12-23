---
title: "Analyser un texte : mots fréquents, phrases, vocabulaire"
description: "Dresse le bilan d'un texte : mots les plus fréquents, longueur des phrases, variété du vocabulaire et temps de lecture. Score de Flesch en anglais."
lang: fr
---

[English](../../tools/analyze-text-vocabulary-readability-frequent-words.md)

# Analyser un texte : mots fréquents, phrases, vocabulaire

`analyze_text` dresse en une fois le bilan d'un texte : nombre de mots, de phrases et de paragraphes, longueur moyenne des phrases, variété du vocabulaire, temps de lecture et mots les plus fréquents. Pour « Le chat dort. Le chien dort. », il trouve 6 mots dont 4 différents, soit 66,7 % de mots distincts.

Outil `analyze_text` de [Toolset](../toolset.md), famille [Compter et analyser un texte](../toolset.md#compter-et-analyser-un-texte). Il fonctionne sur votre ordinateur, dans Claude Code.

## Quand utiliser `analyze_text` ?

- Repérer les mots qui dominent un article, un courrier ou une page web.
- Comparer deux versions d'un texte : longueur des phrases et variété des mots.
- Mesurer la lisibilité d'un texte en anglais avec les scores de Flesch.

## Comment lancer `analyze_text` dans Claude Code ?

Décrivez votre besoin, et Claude choisit l'outil :

```text
/toolset analyse le texte français C:/Documents/compte-rendu.txt
/toolset quels sont les mots les plus fréquents de C:/Documents/compte-rendu.txt, en français ?
/toolset donne le score de lisibilité de ce texte anglais : The cat sat. The dog ran.
```

Ou appelez cet outil directement par son nom :

```text
/toolset analyze_text C:/Documents/compte-rendu.txt fr
```

## Quels paramètres donner à `analyze_text` ?

| Paramètre | Valeur | Obligatoire | Description |
|---|---|---|---|
| `text` | texte | L'un des deux | Le contenu lui-même, s'il est court. Donnez `text` ou `path`, pas les deux. |
| `path` | texte | L'un des deux | Le chemin complet du fichier à lire, à la place de `text`. |
| `encoding` | `utf-8`, `utf-16le`, `utf-16be`, `windows-1252` | Non | L'encodage du fichier, seulement avec `path`. Par défaut : `utf-8`. |
| `language` | texte | Oui | Le code de la langue du texte, comme `fr` ou `en`. Les scores de lisibilité n'existent que pour l'anglais. |
| `reading_wpm` | nombre entier | Non | La vitesse de lecture en silence, de 40 à 1 000 mots par minute. Par défaut : 200. |
| `speaking_wpm` | nombre entier | Non | La vitesse à voix haute, de 40 à 600 mots par minute. Par défaut : 130. |

Vous n'avez pas à écrire ces noms : Claude les remplit à partir de votre phrase. S'il manque une valeur obligatoire, il vous la demande.

## Exemple avec `analyze_text`

Vous demandez : « Analyse ce texte français : Le chat dort. Le chien dort. »

Paramètres envoyés :

```json
{
  "text": "Le chat dort. Le chien dort.",
  "language": "fr"
}
```

Réponse de l'outil :

```json
{
  "operation": "analyze_text",
  "result": {
    "characters": 28,
    "words": 6,
    "different_words": 4,
    "lexical_diversity_percent": 66.7,
    "sentences": 2,
    "average_words_per_sentence": 3,
    "paragraphs": 1,
    "lines": 1,
    "reading_time": "2 sec",
    "speaking_time": "3 sec",
    "flesch_reading_ease": null,
    "flesch_kincaid_grade": null
  },
  "assumptions": [
    "Words are cut as in the Unicode standard: \"porte-monnaie\" is 2 words, and \"l'été\" is 1 that differs from \"été\". Microsoft Word can give another count. Straight and curved apostrophes are taken as the same.",
    "The lists stop at the 20 most frequent words and 15 most frequent characters. Capital letters make no difference for words.",
    "A blank line ends a paragraph. A line break at the very end does not start another line.",
    "Usual speed used: 200 words per minute to read, 130 to speak."
  ],
  "warnings": [
    "The number of sentences is an estimate: the dot of \"M. Dupont\" and every line break also end one.",
    "The readability scores exist for English only, so they are null."
  ],
  "untrusted_content": {
    "top_words": [
      {
        "word": "dort",
        "count": 2,
        "percent": 33.3
      },
      {
        "word": "le",
        "count": 2,
        "percent": 33.3
      },
      {
        "word": "chat",
        "count": 1,
        "percent": 16.7
      },
      {
        "word": "chien",
        "count": 1,
        "percent": 16.7
      }
    ],
    "top_characters": [
      {
        "character": "e",
        "count": 3,
        "percent": 13
      },
      {
        "character": "t",
        "count": 3,
        "percent": 13
      },
      {
        "character": ".",
        "count": 2,
        "percent": 8.7
      },
      {
        "character": "c",
        "count": 2,
        "percent": 8.7
      },
      {
        "character": "d",
        "count": 2,
        "percent": 8.7
      },
      {
        "character": "h",
        "count": 2,
        "percent": 8.7
      },
      {
        "character": "L",
        "count": 2,
        "percent": 8.7
      },
      {
        "character": "o",
        "count": 2,
        "percent": 8.7
      },
      {
        "character": "r",
        "count": 2,
        "percent": 8.7
      },
      {
        "character": "a",
        "count": 1,
        "percent": 4.3
      },
      {
        "character": "i",
        "count": 1,
        "percent": 4.3
      },
      {
        "character": "n",
        "count": 1,
        "percent": 4.3
      }
    ]
  }
}
```

Le texte a 2 phrases de 3 mots. « Le » et « dort » reviennent chacun deux fois et représentent 33,3 % des mots. Les scores de lisibilité sont vides, car le texte est en français.

## À savoir

- Les scores de Flesch valent `null` pour toute langue autre que l'anglais.
- Les listes s'arrêtent aux 20 mots et aux 15 caractères les plus fréquents, petits mots comme « le » compris.
- Majuscules et minuscules sont réunies pour les mots, mais pas pour les caractères.
- Le nombre de phrases est une estimation, donc leur longueur moyenne aussi.

## Questions fréquentes

### Comment mesurer la lisibilité d'un texte en français ?

Pas avec un score de cet outil : les formules de Flesch qu'il utilise sont faites pour l'anglais. Pour un texte français, consultez `average_words_per_sentence` : des phrases plus courtes sont en général plus faciles à lire.

### Qu'est-ce que la diversité lexicale ?

C'est la part de mots différents dans un texte. Avec 4 mots distincts sur 6, elle vaut 66,7 %. Elle baisse naturellement quand un texte s'allonge, comparez donc seulement des textes de longueur proche.

## Outils proches

- [Compter les mots et les caractères d'un texte ou d'un fichier](count-text-compter-mots-caracteres-texte.md) : `count_text`
- [Trouver les mots répétés dans un texte](find-duplicate-words-reperer-mots-repetes.md) : `find_duplicate_words`
- [Calculer le temps de lecture d'un texte ou d'un discours](estimate-reading-time-temps-lecture-discours.md) : `estimate_reading_time`

## Notes de version

### Toolset 2.1, 21 décembre 2026

- Plus rapide quand vous donnez du texte au lieu d'un fichier : l'appel tourne maintenant dans le premier processus, en 130 ms environ au lieu de 220 ms.

### Toolset 2, 21 décembre 2026

- Plus rapide : les mots et les caractères du texte sont découpés une seule fois.

---

Toolset 2.3.0, mis à jour le 21 décembre 2026. [Installer Toolset](../toolset.md#installer-toolset) · [Tous les outils](../toolset.md#liste-complète-des-129-outils)
