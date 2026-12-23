---
title: "Calculer le temps de lecture d'un texte ou d'un discours"
description: "Estime la durée d'un texte lu en silence ou prononcé à voix haute, à 200 et 130 mots par minute ou à la vitesse que vous choisissez."
lang: fr
---

[English](../../tools/estimate-reading-time-speech-length-minutes-aloud.md)

# Calculer le temps de lecture d'un texte ou d'un discours

`estimate_reading_time` estime le temps nécessaire pour lire un texte en silence ou pour le dire à voix haute. Il compte les mots, puis applique une vitesse : 200 mots par minute en lecture et 130 à l'oral, sauf si vous en indiquez une autre. Un discours de 650 mots dure ainsi environ 5 minutes.

Outil `estimate_reading_time` de [Toolset](../toolset.md), famille [Compter et analyser un texte](../toolset.md#compter-et-analyser-un-texte). Il fonctionne sur votre ordinateur, dans Claude Code.

## Quand utiliser `estimate_reading_time` ?

- Ajuster la longueur d'un discours, d'une présentation ou d'une voix off.
- Afficher un temps de lecture en haut d'un article.
- Prévoir le temps à réserver pour relire un document.

## Comment lancer `estimate_reading_time` dans Claude Code ?

Décrivez votre besoin, et Claude choisit l'outil :

```text
/toolset combien de temps pour lire C:/Documents/compte-rendu.txt ?
/toolset combien de temps pour dire C:/Documents/compte-rendu.txt à 150 mots par minute ?
```

Ou appelez cet outil directement par son nom :

```text
/toolset estimate_reading_time C:/Documents/compte-rendu.txt
```

## Quels paramètres donner à `estimate_reading_time` ?

| Paramètre | Valeur | Obligatoire | Description |
|---|---|---|---|
| `text` | texte | L'un des deux | Le contenu lui-même, s'il est court. Donnez `text` ou `path`, pas les deux. |
| `path` | texte | L'un des deux | Le chemin complet du fichier à lire, à la place de `text`. |
| `encoding` | `utf-8`, `utf-16le`, `utf-16be`, `windows-1252` | Non | L'encodage du fichier, seulement avec `path`. Par défaut : `utf-8`. |
| `reading_wpm` | nombre entier | Non | La vitesse de lecture en silence, de 40 à 1 000 mots par minute. Par défaut : 200. |
| `speaking_wpm` | nombre entier | Non | La vitesse à voix haute, de 40 à 600 mots par minute. Par défaut : 130. |

Vous n'avez pas à écrire ces noms : Claude les remplit à partir de votre phrase. S'il manque une valeur obligatoire, il vous la demande.

## Exemple avec `estimate_reading_time`

Vous demandez : « Combien de temps pour dire C:/Documents/compte-rendu.txt à 150 mots par minute ? »

Paramètres envoyés :

```json
{
  "path": "C:/Documents/compte-rendu.txt",
  "speaking_wpm": 150
}
```

Réponse de l'outil :

```json
{
  "operation": "estimate_reading_time",
  "result": {
    "words": 32,
    "reading_time": "10 sec",
    "reading_seconds": 10,
    "speaking_time": "13 sec",
    "speaking_seconds": 13,
    "reading_wpm": 200,
    "speaking_wpm": 150
  },
  "assumptions": [
    "Words are cut as in the Unicode standard: \"porte-monnaie\" is 2 words, and \"l'été\" is 1 that differs from \"été\". Microsoft Word can give another count.",
    "Usual speed used: 200 words per minute to read.",
    "Times are rounded up to a whole second."
  ]
}
```

Ce court texte de 32 mots se dit en 13 secondes environ. En silence, il se lit en 10 secondes.

## À savoir

- C'est une estimation : les pauses, les questions du public, les tableaux et les images ne sont pas comptés.
- La difficulté du texte ne change pas le calcul. Réduisez la vitesse pour un contenu technique.
- Les durées sont arrondies à la seconde supérieure.

## Questions fréquentes

### Combien de mots pour un discours de 5 minutes ?

Environ 650 mots à 130 mots par minute. À 110 mots par minute, un rythme plus posé, prévoyez plutôt 550 mots. Répétez le texte à voix haute pour connaître votre propre vitesse.

### Combien de temps faut-il pour lire 1 000 mots ?

Environ 5 minutes en silence, à 200 mots par minute. À voix haute, à 130 mots par minute, il faut un peu moins de 8 minutes.

## Outils proches

- [Compter les mots et les caractères d'un texte ou d'un fichier](count-text-compter-mots-caracteres-texte.md) : `count_text`
- [Analyser un texte : mots fréquents, phrases, vocabulaire](analyze-text-statistiques-vocabulaire-lisibilite.md) : `analyze_text`
- [Additionner des heures et des minutes : total et décimales](add-subtract-durations-additionner-heures-minutes.md) : `add_subtract_durations`

## Notes de version

### Toolset 2.1, 21 décembre 2026

- Plus rapide quand vous donnez du texte au lieu d'un fichier : l'appel tourne maintenant dans le premier processus, en 130 ms environ au lieu de 220 ms.

---

Toolset 2.3.0, mis à jour le 21 décembre 2026. [Installer Toolset](../toolset.md#installer-toolset) · [Tous les outils](../toolset.md#liste-complète-des-129-outils)
