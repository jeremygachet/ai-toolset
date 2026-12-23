---
title: "Calculer un percentile (P90, P95) ou le rang d'une valeur"
description: "Trouvez la valeur du 90e ou du 95e centile d'une série, ou la place d'un résultat parmi les autres. Méthode d'Excel CENTILE.INCLURE par défaut."
lang: fr
---

[English](../../tools/percentile-rank-score-p90-p95.md)

# Calculer un percentile (P90, P95) ou le rang d'une valeur

`percentile` travaille dans deux sens. Il trouve la valeur sous laquelle se situe un pourcentage donné d'une série, ou le rang d'une valeur dans cette série. Par exemple, le 40e percentile de 15, 20, 35, 40 et 50 est 29 avec l'interpolation linéaire, la méthode d'Excel CENTILE.INCLURE.

Outil `percentile` de [Toolset](../toolset.md), famille [Calculs et statistiques](../toolset.md#calculs-et-statistiques). Il fonctionne sur votre ordinateur, dans Claude Code.

## Quand utiliser `percentile` ?

- Suivre le temps de réponse P95 d'un service informatique.
- Situer une note, un salaire ou un délai parmi les autres.
- Fixer un seuil qui couvre 90 % des cas observés.

## Comment lancer `percentile` dans Claude Code ?

Décrivez votre besoin, et Claude choisit l'outil :

```text
/toolset 40e percentile de 15, 20, 35, 40, 50
/toolset quel est le rang de 14 parmi 8, 10, 11, 12, 12, 14, 15, 17 ?
```

Ou appelez cet outil directement par son nom :

```text
/toolset percentile 15 20 35 40 50 percentile 40
```

## Quels paramètres donner à `percentile` ?

| Paramètre | Valeur | Obligatoire | Description |
|---|---|---|---|
| `values` | liste : nombre | Oui | La liste des nombres de la série. L'ordre n'a pas d'importance. |
| `percentile` | nombre | Non | Le percentile cherché, de 0 à 100 : 95 pour le P95. Ne le donnez pas avec `score`. |
| `score` | nombre | Non | Une valeur dont vous voulez le rang dans la série. Ne la donnez pas avec `percentile`. |
| `method` | `linear`, `nearest_position`, `lower`, `higher`, `midpoint` | Non | Que faire si le percentile tombe entre deux valeurs, seulement avec `percentile`. `linear` calcule une valeur intermédiaire, `nearest_position` prend la plus proche, `lower` celle du dessous, `higher` celle du dessus et `midpoint` leur milieu. Par défaut : `linear`. |

Vous n'avez pas à écrire ces noms : Claude les remplit à partir de votre phrase. S'il manque une valeur obligatoire, il vous la demande.

## Exemple avec `percentile`

Vous demandez : « Voici dix temps de réponse en millisecondes, quel est le P90 ? »

Paramètres envoyés :

```json
{
  "values": [
    120,
    135,
    150,
    180,
    240,
    310,
    400,
    520,
    800,
    1500
  ],
  "percentile": 90
}
```

Réponse de l'outil :

```json
{
  "operation": "percentile",
  "result": {
    "value": 870,
    "percentile": 90,
    "method": "linear"
  },
  "assumptions": [
    "Linear interpolation between the two nearest values, as Excel PERCENTILE.INC."
  ]
}
```

Le P90 est de 870 ms : neuf réponses sur dix sont plus rapides. La valeur n'est pas dans la liste, car elle est calculée entre 800 et 1 500.

## À savoir

- Avec peu de valeurs, un percentile élevé dépend beaucoup de la méthode et de la plus grande valeur.
- Le rang compte pour moitié les valeurs égales à la vôtre. La fonction RANG.POURCENTAGE d'Excel compte autrement.

## Questions fréquentes

### Que veut dire P95 pour un temps de réponse ?

Le P95 est la durée que 95 % des réponses ne dépassent pas. Les 5 % restantes sont plus lentes. Cette mesure montre les lenteurs que la moyenne cache.

### Le 50e percentile est-il la médiane ?

Oui. Avec la méthode linéaire, les deux calculs donnent le même résultat : 275 pour les dix temps de réponse de l'exemple.

### Pourquoi deux logiciels donnent-ils des percentiles différents ?

Parce qu'il existe plusieurs méthodes quand le percentile tombe entre deux valeurs. Pour 15, 20, 35, 40 et 50, le 40e percentile vaut 29, 20, 35 ou 27,5 selon la méthode. L'outil indique celle qu'il a suivie.

## Outils proches

- [Calculer moyenne, médiane, écart-type et quartiles d'une série](statistics-moyenne-mediane-ecart-type.md) : `statistics`
- [Analyser un fichier CSV : types, cellules vides, moyenne](analyze-columns-analyser-fichier-csv-statistiques.md) : `analyze_columns`
- [Calculer un pourcentage, une part ou le total d'origine](percentage-calculer-pourcentage-montant-total.md) : `percentage`

---

Toolset 2.3.0, mis à jour le 21 décembre 2026. [Installer Toolset](../toolset.md#installer-toolset) · [Tous les outils](../toolset.md#liste-complète-des-129-outils)
