---
title: "Repérer les expressions répétées dans un document"
description: "Trouve les suites de 2 à 10 mots qui reviennent dans un texte : formules toutes faites, copier-coller oubliés ou expressions à varier."
lang: fr
---

[English](../../tools/find-repeated-phrases-redundant-expressions-copied-passages.md)

# Repérer les expressions répétées dans un document

`find_repeated_phrases` cherche les suites de mots qui apparaissent plusieurs fois dans un texte, de 2 à 10 mots. Dans « Notre équipe vous accompagne. Notre équipe vous répond. », il trouve l'expression « notre équipe vous », présente deux fois. Il aide à voir les formules qui reviennent sans que vous les remarquiez.

Outil `find_repeated_phrases` de [Toolset](../toolset.md), famille [Compter et analyser un texte](../toolset.md#compter-et-analyser-un-texte). Il fonctionne sur votre ordinateur, dans Claude Code.

## Quand utiliser `find_repeated_phrases` ?

- Trouver un passage copié deux fois dans un rapport ou une proposition.
- Varier les débuts de phrase d'une page commerciale.
- Relever les formules fréquentes d'une série de réponses ou d'avis.

## Comment lancer `find_repeated_phrases` dans Claude Code ?

Décrivez votre besoin, et Claude choisit l'outil :

```text
/toolset quelles expressions se répètent dans C:/Documents/compte-rendu.txt ?
/toolset cherche les suites de 5 mots ou plus répétées dans C:/Documents/compte-rendu.txt
```

Ou appelez cet outil directement par son nom :

```text
/toolset find_repeated_phrases C:/Documents/compte-rendu.txt
```

## Quels paramètres donner à `find_repeated_phrases` ?

| Paramètre | Valeur | Obligatoire | Description |
|---|---|---|---|
| `text` | texte | L'un des deux | Le contenu lui-même, s'il est court. Donnez `text` ou `path`, pas les deux. |
| `path` | texte | L'un des deux | Le chemin complet du fichier à lire, à la place de `text`. |
| `encoding` | `utf-8`, `utf-16le`, `utf-16be`, `windows-1252` | Non | L'encodage du fichier, seulement avec `path`. Par défaut : `utf-8`. |
| `min_words` | nombre entier | Non | La longueur minimale de l'expression, de 2 à 8 mots. Par défaut : 2. |
| `max_words` | nombre entier | Non | La longueur maximale, jusqu'à 10 mots et jamais sous `min_words`. Par défaut : 4, ou `min_words` s'il est plus grand. |
| `min_count` | nombre entier | Non | Le nombre minimal d'apparitions, à partir de 2. Par défaut : 2. |
| `case_sensitive` | `true` ou `false` | Non | `true` pour distinguer majuscules et minuscules. Par défaut : `false`. |
| `cross_sentence` | `true` ou `false` | Non | `true` pour accepter une expression à cheval sur deux phrases ou deux lignes. Par défaut : `false`. |
| `cursor` | nombre entier | Non | La position où reprendre une longue liste : la valeur `next_cursor` de la réponse précédente. |

Vous n'avez pas à écrire ces noms : Claude les remplit à partir de votre phrase. S'il manque une valeur obligatoire, il vous la demande.

## Exemple avec `find_repeated_phrases`

Vous demandez : « Quelles expressions de 3 mots se répètent dans : Notre équipe vous accompagne. Notre équipe vous répond. »

Paramètres envoyés :

```json
{
  "text": "Notre équipe vous accompagne. Notre équipe vous répond.",
  "min_words": 3,
  "max_words": 3
}
```

Réponse de l'outil :

```json
{
  "operation": "find_repeated_phrases",
  "result": {
    "repeated_phrases": 1,
    "min_words": 3,
    "max_words": 3
  },
  "assumptions": [
    "Words are cut as in the Unicode standard: \"porte-monnaie\" is 2 words, and \"l'été\" is 1 that differs from \"été\". Microsoft Word can give another count. Straight and curved apostrophes are taken as the same.",
    "A phrase ends at . ! ? ; : and at a line break. The dot in 3.5 ends it too.",
    "The parts of a longer repeated phrase are listed as well.",
    "Capital letters make no difference."
  ],
  "untrusted_content": {
    "items": [
      {
        "phrase": "notre équipe vous",
        "words": 3,
        "count": 2
      }
    ]
  }
}
```

« Notre équipe vous » revient deux fois. Vous pouvez par exemple changer le début de la seconde phrase.

## À savoir

- Les morceaux d'une longue expression répétée sont listés aussi. Augmentez `min_words` pour raccourcir la liste.
- Seules les suites de mots identiques sont trouvées, pas les reformulations.
- Une adresse e-mail est coupée au point et au signe @ : un fragment d'adresse peut donc apparaître dans la liste.
- Un texte très long peut être refusé. Coupez-le ou réduisez l'écart entre `min_words` et `max_words`.

## Questions fréquentes

### Comment trouver un paragraphe copié deux fois dans un document ?

Cherchez des suites longues, par exemple de 8 à 10 mots. Une phrase entière copiée fait ressortir plusieurs suites presque identiques. Retrouvez ensuite le passage dans votre document avec l'une d'elles.

### Cet outil détecte-t-il le plagiat ?

Non. Il compare un texte avec lui-même et ne cherche rien sur Internet ni dans d'autres documents. Il montre seulement les répétitions internes.

## Outils proches

- [Trouver les mots répétés dans un texte](find-duplicate-words-reperer-mots-repetes.md) : `find_duplicate_words`
- [Analyser un texte : mots fréquents, phrases, vocabulaire](analyze-text-statistiques-vocabulaire-lisibilite.md) : `analyze_text`
- [Comparer deux PDF et trouver les lignes modifiées](compare-text-comparer-deux-versions.md) : `compare_text`

## Notes de version

### Toolset 2.1, 21 décembre 2026

- Plus rapide quand vous donnez du texte au lieu d'un fichier : l'appel tourne maintenant dans le premier processus, en 130 ms environ au lieu de 220 ms.

---

Toolset 2.3.0, mis à jour le 21 décembre 2026. [Installer Toolset](../toolset.md#installer-toolset) · [Tous les outils](../toolset.md#liste-complète-des-129-outils)
