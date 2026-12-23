---
title: "Calculer un pourcentage, une part ou le total d'origine"
description: "Trouvez 15 % d'un montant, le pourcentage que représente une part ou le total de départ. Donnez deux valeurs, l'outil calcule la troisième."
lang: fr
---

[English](../../tools/percentage-percent-part-whole-calculator.md)

# Calculer un pourcentage, une part ou le total d'origine

`percentage` relie trois valeurs : un pourcentage, une part et un total. Donnez-lui deux valeurs et il calcule la troisième. Par exemple, 15 % de 240 font 36, 36 sur 240 représentent 15 %, et 36 est 15 % de 240. La réponse contient aussi le total augmenté de la part (276) et diminué de la part (204).

Outil `percentage` de [Toolset](../toolset.md), famille [Calculs et statistiques](../toolset.md#calculs-et-statistiques). Il fonctionne sur votre ordinateur, dans Claude Code.

## Quand utiliser `percentage` ?

- Calculer une commission, un acompte ou une retenue sur un montant.
- Dire quelle part du budget ou des ventes représente un poste.
- Retrouver un total à partir d'une part connue, par exemple un prix avant remise.

## Comment lancer `percentage` dans Claude Code ?

Décrivez votre besoin, et Claude choisit l'outil :

```text
/toolset 15 % de 240, ça fait combien ?
/toolset 45 sur 180, c'est quel pourcentage ?
/toolset 50 € représentent 20 % de quel montant ?
```

Ou appelez cet outil directement par son nom :

```text
/toolset percentage percent 15 whole 240
```

## Quels paramètres donner à `percentage` ?

| Paramètre | Valeur | Obligatoire | Description |
|---|---|---|---|
| `percent` | nombre | Non | Le pourcentage : 15 veut dire 15 %. |
| `part` | nombre | Non | La part, c'est-à-dire le montant qui correspond au pourcentage. |
| `whole` | nombre | Non | Le total sur lequel porte le pourcentage. Il ne peut pas être 0 quand vous cherchez le pourcentage. |

Vous n'avez pas à écrire ces noms : Claude les remplit à partir de votre phrase. S'il manque une valeur obligatoire, il vous la demande.

## Exemple avec `percentage`

Vous demandez : « 45 clients sur 180 ont répondu, quel pourcentage est-ce ? »

Paramètres envoyés :

```json
{
  "part": 45,
  "whole": 180
}
```

Réponse de l'outil :

```json
{
  "operation": "percentage",
  "result": {
    "percent": 25,
    "part": 45,
    "whole": 180,
    "whole_plus_part": 225,
    "whole_minus_part": 135
  }
}
```

45 clients sur 180 font 25 %. Les deux dernières valeurs sont le total plus la part (225) et le total moins la part (135) ; elles servent surtout pour des prix.

## À savoir

- Il faut exactement deux valeurs sur trois. Avec une seule ou avec les trois, l'outil refuse le calcul.
- L'outil ne compare pas un avant et un après : pour une évolution, utilisez `percentage_change`.

## Questions fréquentes

### Comment enlever 15 % d'un montant ?

Calculez 15 % du montant, puis soustrayez-les. Pour 240, la part est 36 et il reste 204. L'outil donne directement cette valeur dans `whole_minus_part`.

### Comment retrouver le prix d'origine après une remise ?

Divisez le prix payé par la part qui reste. Après 15 % de remise, il reste 85 % du prix : 68 € payés correspondent à 80 € au départ. Demandez « 68 représente 85 % de quel montant ? ».

## Outils proches

- [Calculer un taux d'évolution : hausse ou baisse en pourcentage](percentage-change-taux-evolution-hausse-baisse.md) : `percentage_change`
- [Calculer un prix après remise, même avec deux remises](discount-calculer-remise-prix-solde.md) : `discount`
- [Calculer la TVA : passer du HT au TTC ou du TTC au HT](vat-calculer-tva-ht-ttc.md) : `vat`

---

Toolset 2.3.0, mis à jour le 21 décembre 2026. [Installer Toolset](../toolset.md#installer-toolset) · [Tous les outils](../toolset.md#liste-complète-des-129-outils)
