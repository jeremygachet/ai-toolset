---
title: "Calculer moyenne, médiane, écart-type et quartiles d'une série"
description: "Décrivez une série de nombres en un appel : moyenne, médiane, mode, écart-type, variance, quartiles et valeurs atypiques, conventions d'Excel précisées."
lang: fr
---

[English](../../tools/statistics-mean-median-standard-deviation.md)

# Calculer moyenne, médiane, écart-type et quartiles d'une série

`statistics` résume une série de nombres : somme, moyenne, médiane, modes, minimum, maximum, écart-type, variance, quartiles et valeurs atypiques. Par exemple, pour 2, 4, 4, 4, 5, 5, 7 et 9, la moyenne est 5, la médiane 4,5 et l'écart-type de population 2. L'outil précise la méthode de calcul utilisée.

Outil `statistics` de [Toolset](../toolset.md), famille [Calculs et statistiques](../toolset.md#calculs-et-statistiques). Il fonctionne sur votre ordinateur, dans Claude Code.

## Quand utiliser `statistics` ?

- Résumer des délais, des notes ou des montants dans un rapport.
- Repérer une valeur anormale dans une série de mesures.
- Comparer la moyenne et la médiane quand quelques valeurs sont très grandes.

## Comment lancer `statistics` dans Claude Code ?

Décrivez votre besoin, et Claude choisit l'outil :

```text
/toolset moyenne, médiane et écart-type de 12, 15, 11, 14, 13 et 42
/toolset y a-t-il une valeur atypique dans 1800, 1950, 2100, 2200, 9500 ?
```

Ou appelez cet outil directement par son nom :

```text
/toolset statistics 2 4 4 4 5 5 7 9
```

## Quels paramètres donner à `statistics` ?

| Paramètre | Valeur | Obligatoire | Description |
|---|---|---|---|
| `values` | liste : nombre | Oui | La liste des nombres à décrire, avec au moins une valeur. |

Vous n'avez pas à écrire ces noms : Claude les remplit à partir de votre phrase. S'il manque une valeur obligatoire, il vous la demande.

## Exemple avec `statistics`

Vous demandez : « Décris cette série de délais en jours : 12, 15, 11, 14, 13, 42. »

Paramètres envoyés :

```json
{
  "values": [
    12,
    15,
    11,
    14,
    13,
    42
  ]
}
```

Réponse de l'outil :

```json
{
  "operation": "statistics",
  "result": {
    "count": 6,
    "sum": 107,
    "mean": 17.8333333333333,
    "median": 13.5,
    "modes": [],
    "min": 11,
    "max": 42,
    "range": 31,
    "sample_std_dev": 11.9233664150133,
    "population_std_dev": 10.8844945781705,
    "sample_variance": 142.166666666667,
    "population_variance": 118.472222222222,
    "q1": 12.25,
    "q3": 14.75,
    "outliers": [
      42
    ],
    "geometric_mean": 15.7276672216,
    "harmonic_mean": 14.5253738563,
    "skewness": 1.7324980984,
    "excess_kurtosis": 1.0997078926
  },
  "assumptions": [
    "Sample deviation and variance divide by n - 1 (Excel STDEV.S), population ones by n (STDEV.P).",
    "Quartiles use linear interpolation (Excel QUARTILE.INC); outliers are more than 1.5 x (q3 - q1) outside the quartiles.",
    "Skewness and kurtosis are population values; Excel SKEW and KURT differ."
  ]
}
```

Le délai moyen est d'environ 17,8 jours, mais la médiane est de 13,5 jours. La valeur 42 est signalée comme atypique et tire la moyenne vers le haut.

## À savoir

- L'outil donne deux écarts-types : `sample_std_dev` pour un échantillon (ECARTYPE.STANDARD dans Excel) et `population_std_dev` pour une population entière (ECARTYPE.PEARSON).
- La liste `modes` est vide si aucune valeur ne se répète.
- Les moyennes géométrique et harmonique manquent si une valeur est nulle ou négative.
- Pour une colonne d'un fichier CSV, utilisez `analyze_columns`.

## Questions fréquentes

### Faut-il utiliser la moyenne ou la médiane ?

La médiane, si quelques valeurs sont très éloignées des autres. Pour les salaires 1 800, 1 950, 2 100, 2 200 et 9 500 €, la moyenne est de 3 510 € alors que quatre personnes sur cinq gagnent moins. La médiane, 2 100 €, décrit mieux le groupe.

### Quel écart-type choisir, échantillon ou population ?

Échantillon, si vos valeurs sont une partie d'un ensemble plus grand, comme un sondage. Population, si vous avez toutes les valeurs, comme les notes de toute une classe.

### Comment sait-on qu'une valeur est atypique ?

L'outil applique une règle courante : une valeur est atypique si elle s'éloigne des quartiles de plus de 1,5 fois l'écart entre eux. Ce n'est pas la preuve d'une erreur, seulement une valeur à vérifier.

## Outils proches

- [Calculer un percentile (P90, P95) ou le rang d'une valeur](percentile-centile-rang-serie.md) : `percentile`
- [Calculer une moyenne pondérée avec des coefficients](weighted-average-moyenne-ponderee-notes-coefficients.md) : `weighted_average`
- [Analyser un fichier CSV : types, cellules vides, moyenne](analyze-columns-analyser-fichier-csv-statistiques.md) : `analyze_columns`

---

Toolset 2.3.0, mis à jour le 21 décembre 2026. [Installer Toolset](../toolset.md#installer-toolset) · [Tous les outils](../toolset.md#liste-complète-des-129-outils)
