---
title: "Calculer un taux d'évolution : hausse ou baisse en pourcentage"
description: "Comparez une valeur de départ et une valeur d'arrivée : évolution en pourcentage, écart et coefficient multiplicateur. Exemple : de 80 à 100, +25 %."
lang: fr
---

[English](../../tools/percentage-change-increase-decrease-percent-calculator.md)

# Calculer un taux d'évolution : hausse ou baisse en pourcentage

`percentage_change` mesure l'évolution entre une valeur de départ et une valeur d'arrivée. Il donne la hausse ou la baisse en pourcentage, l'écart et le coefficient multiplicateur. Par exemple, passer de 80 à 100 est une hausse de 25 %, soit 20 de plus et un coefficient de 1,25. Une baisse porte un signe moins.

Outil `percentage_change` de [Toolset](../toolset.md), famille [Calculs et statistiques](../toolset.md#calculs-et-statistiques). Il fonctionne sur votre ordinateur, dans Claude Code.

## Quand utiliser `percentage_change` ?

- Comparer le chiffre d'affaires d'un mois ou d'une année à l'autre.
- Mesurer une hausse de loyer, de tarif ou de salaire.
- Suivre un indicateur technique, comme le temps de réponse avant et après une modification.

## Comment lancer `percentage_change` dans Claude Code ?

Décrivez votre besoin, et Claude choisit l'outil :

```text
/toolset de 48 000 à 54 000, quelle évolution en pourcentage ?
/toolset un prix passe de 850 à 680 €, quelle baisse en % ?
```

Ou appelez cet outil directement par son nom :

```text
/toolset percentage_change 80 100
```

## Quels paramètres donner à `percentage_change` ?

| Paramètre | Valeur | Obligatoire | Description |
|---|---|---|---|
| `from` | nombre | Oui | La valeur de départ, celle à laquelle on compare. Elle ne peut pas être 0. |
| `to` | nombre | Oui | La valeur d'arrivée. |

Vous n'avez pas à écrire ces noms : Claude les remplit à partir de votre phrase. S'il manque une valeur obligatoire, il vous la demande.

## Exemple avec `percentage_change`

Vous demandez : « Mes ventes passent de 48 000 à 54 000 €, quelle est l'évolution ? »

Paramètres envoyés :

```json
{
  "from": 48000,
  "to": 54000
}
```

Réponse de l'outil :

```json
{
  "operation": "percentage_change",
  "result": {
    "change_percent": 12.5,
    "absolute_change": 6000,
    "multiplier": 1.125
  }
}
```

Les ventes augmentent de 12,5 %, soit 6 000 € de plus. Multiplier 48 000 par 1,125 donne bien 54 000.

## À savoir

- Depuis 0, aucune évolution en pourcentage n'existe : l'outil refuse le calcul.
- Si la valeur de départ est négative, le pourcentage est calculé sur sa valeur absolue, et l'outil avertit.
- Le résultat couvre toute la période. Pour un taux moyen par an, utilisez `cagr`.

## Questions fréquentes

### Pourquoi une hausse de 20 % puis une baisse de 20 % ne ramènent-elles pas au départ ?

Parce que les deux pourcentages ne portent pas sur la même valeur. 100 augmenté de 20 % donne 120, et 20 % de 120 font 24 : il reste 96. Pour revenir de 120 à 100, la baisse est d'environ 16,7 %.

### Quelle est la différence entre pourcentage et points de pourcentage ?

Les points mesurent l'écart entre deux taux, le pourcentage mesure leur évolution. Un taux qui passe de 5 % à 7 % gagne 2 points, mais il augmente de 40 %. L'outil donne les deux : 40 dans `change_percent` et 2 dans `absolute_change`.

## Outils proches

- [Calculer un pourcentage, une part ou le total d'origine](percentage-calculer-pourcentage-montant-total.md) : `percentage`
- [Calculer un taux de croissance annuel moyen (TCAM)](cagr-taux-croissance-annuel-moyen-tcam.md) : `cagr`
- [Calculer l'effet de l'inflation sur un prix et une somme](inflation-pouvoir-achat-prix-futur.md) : `inflation`

---

Toolset 2.3.0, mis à jour le 21 décembre 2026. [Installer Toolset](../toolset.md#installer-toolset) · [Tous les outils](../toolset.md#liste-complète-des-129-outils)
