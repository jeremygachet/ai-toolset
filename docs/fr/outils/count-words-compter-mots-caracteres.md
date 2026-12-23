---
title: "Compter les mots d'un PDF, au total et par page"
description: "Comptez les mots et les caractères d'un PDF, avec ou sans espaces, et obtenez le nombre de mots de chaque page. Utile pour un devis de traduction."
lang: fr
---

[English](../../tools/count-words-pdf-length-characters-per-page.md)

# Compter les mots d'un PDF, au total et par page

`count_words` compte les mots et les caractères de tout le texte d'un PDF, en-têtes et pieds de page compris. Il donne le total, les caractères avec et sans espaces, et les mots de chaque page. Un court contrat de 6 pages peut ainsi contenir 47 mots et 235 caractères.

Outil `count_words` de [Toolset](../toolset.md), famille [Lire un PDF](../toolset.md#lire-un-pdf). Il fonctionne sur votre ordinateur, dans Claude Code.

## Quand utiliser `count_words` ?

- Préparer un devis de traduction ou de relecture au mot.
- Vérifier qu'un dossier respecte une limite de mots ou de caractères.
- Repérer les pages presque vides d'un long document.

## Comment lancer `count_words` dans Claude Code ?

Décrivez votre besoin, et Claude choisit l'outil :

```text
/toolset combien de mots dans C:/Documents/contrat.pdf ?
/toolset compte les caractères sans espaces de C:/Documents/rapport.pdf
```

Ou appelez cet outil directement par son nom :

```text
/toolset count_words C:/Documents/contrat.pdf
```

## Quels paramètres donner à `count_words` ?

| Paramètre | Valeur | Obligatoire | Description |
|---|---|---|---|
| `path` | texte | Oui | Le chemin complet du PDF. Le document est compté en entier. |

Vous n'avez pas à écrire ces noms : Claude les remplit à partir de votre phrase. S'il manque une valeur obligatoire, il vous la demande.

## Exemple avec `count_words`

Vous demandez : « Combien de mots dans ce contrat ? »

Paramètres envoyés :

```json
{
  "path": "C:/Documents/contrat.pdf"
}
```

Réponse de l'outil :

```json
{
  "operation": "count_words",
  "result": {
    "page_count": 6,
    "words": 47,
    "characters": 235,
    "characters_without_spaces": 194,
    "words_by_page": [
      8,
      8,
      11,
      10,
      6,
      4
    ]
  },
  "assumptions": [
    "All text counts, also headers, footers and page numbers. A word is what stands between two spaces, so a \"?\" or \"»\" after a space is one, and \"1 234,50\" is two. Characters include spaces and line breaks."
  ]
}
```

Le contrat contient 47 mots. `words_by_page` donne le compte de chaque page dans l'ordre : 8 sur la première, 4 sur la dernière.

## À savoir

- Un mot est ce qui se trouve entre deux espaces : « 1 234,50 » compte pour deux mots, et un point d'interrogation précédé d'un espace compte pour un.
- Les caractères comptés comprennent les espaces et les retours à la ligne. Le résultat peut donc différer un peu de celui d'un traitement de texte.
- Une page scannée compte pour zéro mot, car elle n'a pas de texte. Un avertissement donne son numéro.

## Questions fréquentes

### Pourquoi le nombre de mots n'est-il pas le même que dans Word ?

Parce que les règles diffèrent. `count_words` prend tout le texte des pages, avec les en-têtes, les pieds de page et les numéros, et coupe les mots aux espaces.

### Peut-on compter les mots de quelques pages seulement ?

Oui, en lisant le détail par page dans `words_by_page` et en additionnant les pages voulues. Ce détail est donné pour les documents de 2 à 1 000 pages.

## Outils proches

- [Extraire le texte d'un PDF, en entier ou page par page](extract-text-extraire-texte-pages.md) : `extract_text`
- [Compter les mots et les caractères d'un texte ou d'un fichier](count-text-compter-mots-caracteres-texte.md) : `count_text`
- [Calculer le temps de lecture d'un texte ou d'un discours](estimate-reading-time-temps-lecture-discours.md) : `estimate_reading_time`

---

Toolset 2.3.0, mis à jour le 21 décembre 2026. [Installer Toolset](../toolset.md#installer-toolset) · [Tous les outils](../toolset.md#liste-complète-des-129-outils)
