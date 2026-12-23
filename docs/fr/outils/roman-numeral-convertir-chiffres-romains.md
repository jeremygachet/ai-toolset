---
title: "Convertir des chiffres romains en nombre, et l'inverse"
description: "Lisez une date en chiffres romains ou écrivez un nombre en chiffres romains, de 1 à 3 999 999. Exemple : MCMXCIV = 1994 et 2026 = MMXXVI."
lang: fr
---

[English](../../tools/roman-numeral-ancient-numbers-converter.md)

# Convertir des chiffres romains en nombre, et l'inverse

`roman_numeral` convertit des chiffres romains en nombre, ou un nombre en chiffres romains. L'outil reconnaît le sens tout seul : MCMXCIV donne 1994 et 2026 donne MMXXVI. Il accepte les nombres de 1 à 3 999 999 et refuse les écritures incorrectes, comme IC pour 99, en donnant la bonne forme.

Outil `roman_numeral` de [Toolset](../toolset.md), famille [Calculs et statistiques](../toolset.md#calculs-et-statistiques). Il fonctionne sur votre ordinateur, dans Claude Code.

## Quand utiliser `roman_numeral` ?

- Lire une date gravée sur un bâtiment ou affichée à la fin d'un film.
- Numéroter un siècle, un chapitre ou une annexe.
- Contrôler une écriture romaine avant de l'imprimer ou de la graver.

## Comment lancer `roman_numeral` dans Claude Code ?

Décrivez votre besoin, et Claude choisit l'outil :

```text
/toolset écris 2026 en chiffres romains
/toolset que veut dire MDCCLXXXIX ?
```

Ou appelez cet outil directement par son nom :

```text
/toolset roman_numeral MCMXCIV
```

## Quels paramètres donner à `roman_numeral` ?

| Paramètre | Valeur | Obligatoire | Description |
|---|---|---|---|
| `value` | nombre entier ou texte | Oui | Un nombre entier, comme `1994`, ou des chiffres romains, comme `MCMXCIV`. Les minuscules sont acceptées. |

Vous n'avez pas à écrire ces noms : Claude les remplit à partir de votre phrase. S'il manque une valeur obligatoire, il vous la demande.

## Exemple avec `roman_numeral`

Vous demandez : « Comment écrire 2026 en chiffres romains ? »

Paramètres envoyés :

```json
{
  "value": 2026
}
```

Réponse de l'outil :

```json
{
  "operation": "roman_numeral",
  "result": {
    "roman": "MMXXVI"
  }
}
```

2026 s'écrit MMXXVI : deux fois mille, deux fois dix, puis cinq et un.

## À savoir

- À partir de 4 000, les milliers sont entre parenthèses : 5 000 s'écrit (V). À l'impression, on trace plutôt un trait au-dessus du V.
- Le zéro et les nombres négatifs n'existent pas en chiffres romains et sont refusés.

## Questions fréquentes

### Faut-il écrire IIII ou IV pour 4 ?

IV est la forme standard, et c'est la seule que l'outil accepte. On trouve souvent IIII sur les cadrans d'horloge, mais c'est un usage à part.

### Quelle année est MDCCLXXXIX ?

1789. M vaut 1000, DCC vaut 700, LXXX vaut 80 et IX vaut 9.

### Comment écrire 49 en chiffres romains ?

XLIX : XL pour 40, puis IX pour 9. L'écriture IL est incorrecte, car I se place seulement devant V ou X.

## Outils proches

- [Convertir un nombre en binaire, décimal ou hexadécimal](convert-number-base-convertir-binaire-decimal-hexadecimal.md) : `convert_number_base`
- [Convertir une date en ISO 8601 et en timestamp Unix](format-datetime-date-iso-8601-heure-unix.md) : `format_datetime`
- [Calculer une formule : puissances, racines, sinus, logarithmes](evaluate-expression-calculer-formule-mathematique.md) : `evaluate_expression`

---

Toolset 2.3.0, mis à jour le 21 décembre 2026. [Installer Toolset](../toolset.md#installer-toolset) · [Tous les outils](../toolset.md#liste-complète-des-129-outils)
