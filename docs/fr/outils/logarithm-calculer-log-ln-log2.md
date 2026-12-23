---
title: "Calculer un logarithme : log, ln ou base 2"
description: "Calculez le logarithme d'un nombre positif en base 10, en base 2, en base e ou dans une autre base. Exemple : log de 1000 en base 10 = 3."
lang: fr
---

[English](../../tools/logarithm-log-ln-base-calculator.md)

# Calculer un logarithme : log, ln ou base 2

`logarithm` calcule le logarithme d'un nombre dans la base de votre choix : 10, 2, e ou une autre. Le logarithme est l'exposant à donner à la base pour obtenir le nombre. Par exemple, le logarithme de 1 000 en base 10 est 3, car 10³ = 1 000. La base « e » donne le logarithme népérien, noté ln.

Outil `logarithm` de [Toolset](../toolset.md), famille [Calculs et statistiques](../toolset.md#calculs-et-statistiques). Il fonctionne sur votre ordinateur, dans Claude Code.

## Quand utiliser `logarithm` ?

- Trouver le nombre de bits nécessaires pour numéroter des éléments.
- Savoir combien de fois il faut doubler une quantité pour atteindre une valeur.
- Vérifier un calcul en décibels, en pH ou en croissance exponentielle.

## Comment lancer `logarithm` dans Claude Code ?

Décrivez votre besoin, et Claude choisit l'outil :

```text
/toolset log de 1000 en base 10
/toolset quel est le logarithme de 1024 en base 2 ?
/toolset calcule ln(10)
```

Ou appelez cet outil directement par son nom :

```text
/toolset logarithm 1000 10
```

## Quels paramètres donner à `logarithm` ?

| Paramètre | Valeur | Obligatoire | Description |
|---|---|---|---|
| `value` | nombre | Oui | Le nombre dont on cherche le logarithme, plus grand que 0. |
| `base` | nombre ou texte | Oui | La base : un nombre plus grand que 0 et différent de 1, ou `"e"` pour le logarithme népérien. |

Vous n'avez pas à écrire ces noms : Claude les remplit à partir de votre phrase. S'il manque une valeur obligatoire, il vous la demande.

## Exemple avec `logarithm`

Vous demandez : « Combien de fois faut-il doubler 1 pour arriver à 1024 ? »

Paramètres envoyés :

```json
{
  "value": 1024,
  "base": 2
}
```

Réponse de l'outil :

```json
{
  "operation": "logarithm",
  "result": {
    "logarithm": 10,
    "base": 2
  }
}
```

Il faut doubler 10 fois : 2 puissance 10 donne 1 024.

## À savoir

- La base est toujours à préciser : selon les cours et les logiciels, « log » veut dire base 10 ou base e.
- Le résultat est donné avec 15 chiffres au plus.

## Questions fréquentes

### Quelle est la différence entre log et ln ?

La base. ln est en base e, environ 2,718 ; log est le plus souvent en base 10. Pour 10, log donne 1 et ln donne environ 2,303.

### Pourquoi ne peut-on pas calculer le logarithme de 0 ?

Parce qu'aucun exposant ne donne 0 : 10 puissance un nombre reste toujours plus grand que 0. Les nombres négatifs posent le même problème. L'outil refuse ces valeurs.

### Combien de bits faut-il pour numéroter 1 000 000 d'éléments ?

20 bits. Le logarithme de 1 000 000 en base 2 est environ 19,93, que l'on arrondit au-dessus.

## Outils proches

- [Calculer une puissance exacte, comme 2 puissance 64](power-calculer-puissance-exposant.md) : `power`
- [Calculer une formule : puissances, racines, sinus, logarithmes](evaluate-expression-calculer-formule-mathematique.md) : `evaluate_expression`
- [Règle de 72 : en combien d'années un capital double](doubling-time-regle-de-72-doubler-capital.md) : `doubling_time`

---

Toolset 2.3.0, mis à jour le 21 décembre 2026. [Installer Toolset](../toolset.md#installer-toolset) · [Tous les outils](../toolset.md#liste-complète-des-129-outils)
