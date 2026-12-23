---
title: "Règle de 72 : en combien d'années un capital double"
description: "Trouve le temps exact pour doubler une somme à un taux donné, ou le taux pour la doubler en un nombre d'années, à côté de l'estimation de la règle de 72."
lang: fr
---

[English](../../tools/doubling-time-rule-of-72-double-money.md)

# Règle de 72 : en combien d'années un capital double

`doubling_time` calcule en combien d'années une somme double à un taux annuel donné, ou quel taux il faut pour la doubler dans un délai. Par exemple, à 8 % par an, une somme double en 9,01 ans. La règle de 72, qui divise 72 par le taux, donne 9 ans : l'outil affiche les deux résultats.

Outil `doubling_time` de [Toolset](../toolset.md), famille [Argent, prêts et épargne](../toolset.md#argent-prêts-et-épargne). Il fonctionne sur votre ordinateur, dans Claude Code.

## Quand utiliser `doubling_time` ?

- Donner un ordre de grandeur à un taux annuel dans une présentation.
- Vérifier une estimation faite de tête avec la règle de 72.
- Savoir au bout de combien de temps une population, un volume de données ou un prix double.

## Comment lancer `doubling_time` dans Claude Code ?

Décrivez votre besoin, et Claude choisit l'outil :

```text
/toolset en combien d'années une somme double à 4 % par an ?
/toolset quel taux annuel pour doubler une somme en 10 ans ?
```

Ou appelez cet outil directement par son nom :

```text
/toolset doubling_time 8
```

## Quels paramètres donner à `doubling_time` ?

| Paramètre | Valeur | Obligatoire | Description |
|---|---|---|---|
| `annual_rate_percent` | nombre | Non | Le taux par an, plus grand que 0 et 200 au plus : 8 veut dire 8 %. Indiquez-le pour trouver la durée, sans `target_years`. |
| `target_years` | nombre | Non | Le nombre d'années voulu, 200 au plus. Indiquez-le pour trouver le taux, sans `annual_rate_percent`. |

Vous n'avez pas à écrire ces noms : Claude les remplit à partir de votre phrase. S'il manque une valeur obligatoire, il vous la demande.

## Exemple avec `doubling_time`

Vous demandez : « Quel taux faut-il pour doubler une somme en 10 ans ? »

Paramètres envoyés :

```json
{
  "target_years": 10
}
```

Réponse de l'outil :

```json
{
  "operation": "doubling_time",
  "result": {
    "exact_rate_percent": 7.177,
    "rule_of_72_rate_percent": 7.2
  },
  "assumptions": [
    "Interest is added once a year."
  ]
}
```

Il faut 7,177 % par an. La règle de 72 donne une valeur proche, 7,2 %.

## À savoir

- Les intérêts s'ajoutent une fois par an et restent placés.
- Le taux est supposé constant, sans frais ni impôts. Le calcul ne dit pas si un placement offre vraiment ce taux.

## Questions fréquentes

### Comment utiliser la règle de 72 de tête ?

Divisez 72 par le taux annuel. À 6 %, 72 / 6 = 12 ans, pour une durée exacte de 11,9 ans. À 3 %, la règle donne 24 ans, pour 23,45 ans.

### La règle de 72 est-elle toujours fiable ?

Non, elle s'éloigne du résultat exact quand le taux est élevé. À 50 % par an, elle annonce 1,44 an alors que la durée exacte est de 1,71 an. Entre 4 et 12 %, l'écart reste faible.

## Outils proches

- [Calculer des intérêts composés, avec ou sans versement mensuel](compound-interest-calculer-interets-composes-epargne.md) : `compound_interest`
- [Calculer un taux de croissance annuel moyen (TCAM)](cagr-taux-croissance-annuel-moyen-tcam.md) : `cagr`
- [Calculer un logarithme : log, ln ou base 2](logarithm-calculer-log-ln-log2.md) : `logarithm`

---

Toolset 2.3.0, mis à jour le 21 décembre 2026. [Installer Toolset](../toolset.md#installer-toolset) · [Tous les outils](../toolset.md#liste-complète-des-129-outils)
