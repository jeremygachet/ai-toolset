---
title: "Trouver les mots répétés dans un texte"
description: "Liste les mots qui reviennent dans un texte, avec leur nombre et leur part du total. Écarte les mots courts pour voir les vraies répétitions."
lang: fr
---

[English](../../tools/find-duplicate-words-repetition-check-style-writing.md)

# Trouver les mots répétés dans un texte

`find_duplicate_words` liste les mots employés plusieurs fois dans un texte, du plus fréquent au moins fréquent, avec leur nombre et leur pourcentage. Dans « Le projet avance bien. Le projet est bien suivi. », il relève « projet » et « bien », deux fois chacun, si tu écartes les mots de moins de 4 lettres.

Outil `find_duplicate_words` de [Toolset](../toolset.md), famille [Compter et analyser un texte](../toolset.md#compter-et-analyser-un-texte). Il fonctionne sur ton ordinateur, dans Claude Code.

## Quand utiliser `find_duplicate_words` ?

- Alléger un courrier, un article ou une lettre de motivation avant de l'envoyer.
- Vérifier la place d'un mot-clé dans une page web.
- Repérer un tic d'écriture dans un long document.

## Comment lancer `find_duplicate_words` dans Claude Code ?

Décris ce que tu veux, et Claude choisit l'outil :

```text
/toolset quels mots de 4 lettres ou plus se répètent dans C:/Documents/compte-rendu.txt ?
/toolset quels mots reviennent au moins 3 fois dans C:/Documents/compte-rendu.txt ?
```

Ou appelle cet outil directement par son nom :

```text
/toolset find_duplicate_words C:/Documents/compte-rendu.txt min_length=4
```

## Quels paramètres donner à `find_duplicate_words` ?

| Paramètre | Valeur | Obligatoire | Description |
|---|---|---|---|
| `text` | texte | L'un des deux | Le contenu lui-même, s'il est court. Donne `text` ou `path`, pas les deux. |
| `path` | texte | L'un des deux | Le chemin complet du fichier à lire, à la place de `text`. |
| `encoding` | `utf-8`, `utf-16le`, `utf-16be`, `windows-1252` | Non | L'encodage du fichier, seulement avec `path`. Par défaut : `utf-8`. |
| `case_sensitive` | `true` ou `false` | Non | `true` pour distinguer « Projet » et « projet ». Par défaut : `false`. |
| `min_count` | nombre entier | Non | Le nombre minimal d'apparitions, à partir de 2. Par défaut : 2. |
| `min_length` | nombre entier | Non | Le nombre minimal de lettres du mot. Par défaut : 1. |
| `ignore_english_stop_words` | `true` ou `false` | Non | `true` pour écarter les petits mots anglais comme `the` ou `of`. Sans effet utile sur un texte français. Par défaut : `false`. |
| `cursor` | nombre entier | Non | La position où reprendre une longue liste : la valeur `next_cursor` de la réponse précédente. |

Tu n'as pas à écrire ces noms : Claude les remplit à partir de ta phrase. S'il manque une valeur obligatoire, il te la demande.

## Exemple avec `find_duplicate_words`

Tu demandes : « Quels mots de 4 lettres ou plus se répètent dans : Le projet avance bien. Le projet est bien suivi. »

Paramètres envoyés :

```json
{
  "text": "Le projet avance bien. Le projet est bien suivi.",
  "min_length": 4
}
```

Réponse de l'outil :

```json
{
  "operation": "find_duplicate_words",
  "result": {
    "total_words": 9,
    "repeated_words": 2
  },
  "assumptions": [
    "Words are cut as in the Unicode standard: \"porte-monnaie\" is 2 words, and \"l'été\" is 1 that differs from \"été\". Microsoft Word can give another count. Straight and curved apostrophes are taken as the same.",
    "Words repeated anywhere in the text are counted, not only words that follow each other. percent is the share of all words.",
    "Capital letters make no difference."
  ],
  "untrusted_content": {
    "items": [
      {
        "word": "bien",
        "count": 2,
        "percent": 22.2
      },
      {
        "word": "projet",
        "count": 2,
        "percent": 22.2
      }
    ]
  }
}
```

« Bien » et « projet » reviennent deux fois chacun, soit 22,2 % des 9 mots du texte pour chaque mot.

## À savoir

- L'outil compte les mots répétés n'importe où dans le texte, pas seulement ceux qui se suivent.
- Il compare les formes écrites : « projet » et « projets » sont deux mots, tout comme « été » et « l'été ».
- Il ne juge pas si une répétition est une faute. C'est à toi de choisir ce qu'il faut remplacer.

## Questions fréquentes

### Comment ignorer les petits mots comme le, de ou et ?

Demande seulement les mots d'au moins 4 lettres : Claude met `min_length` à 4. L'option `ignore_english_stop_words` ne connaît que des mots anglais.

### Comment calculer la densité d'un mot-clé ?

Divise le nombre d'apparitions du mot par le nombre total de mots. C'est la valeur `percent` de chaque ligne : un mot présent 2 fois dans un texte de 9 mots a une densité de 22,2 %.

## Outils proches

- [Repérer les expressions répétées dans un document](find-repeated-phrases-detecter-expressions-redondantes.md) : `find_repeated_phrases`
- [Analyser un texte : mots fréquents, phrases, vocabulaire](analyze-text-statistiques-vocabulaire-lisibilite.md) : `analyze_text`
- [Compter les mots et les caractères d'un texte ou d'un fichier](count-text-compter-mots-caracteres-texte.md) : `count_text`

## Notes de version

### Toolset 2.1, 21 décembre 2026

- Plus rapide quand tu donnes du texte au lieu d'un fichier : l'appel tourne maintenant dans le premier processus, en 130 ms environ au lieu de 220 ms.

---

Toolset 2.2.0, mis à jour le 21 décembre 2026. [Installer Toolset](../toolset.md#installer-toolset) · [Tous les outils](../toolset.md#liste-complète-des-129-outils)
