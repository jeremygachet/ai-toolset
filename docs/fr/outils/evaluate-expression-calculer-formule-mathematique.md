---
title: "Calculer une formule : puissances, racines, sinus, logarithmes"
description: "Écrivez une formule avec parenthèses, puissances, racines ou fonctions trigonométriques : un programme local la calcule et précise les conventions appliquées."
lang: fr
---

[English](../../tools/evaluate-expression-math-formula-calculator.md)

# Calculer une formule : puissances, racines, sinus, logarithmes

`evaluate_expression` calcule une formule écrite sur une ligne : les quatre opérations, les puissances, les parenthèses, les racines, les logarithmes et la trigonométrie. Par exemple, 2 + 3 × 4² donne 50, car la puissance passe avant la multiplication, puis l'addition vient en dernier. L'outil signale les conventions qui changent le résultat, comme l'unité des angles.

Outil `evaluate_expression` de [Toolset](../toolset.md), famille [Calculs et statistiques](../toolset.md#calculs-et-statistiques). Il fonctionne sur votre ordinateur, dans Claude Code.

## Quand utiliser `evaluate_expression` ?

- Vérifier un calcul à plusieurs étapes avant de le mettre dans un devis ou un rapport.
- Calculer une longueur ou un angle avec `sqrt`, `sin`, `cos` ou `tan`.
- Compter des combinaisons : `ncr(49, 5)` donne 1 906 884 tirages de 5 numéros parmi 49.

## Comment lancer `evaluate_expression` dans Claude Code ?

Décrivez votre besoin, et Claude choisit l'outil :

```text
/toolset calcule (1250 + 340) * 1,2 / 12
/toolset combien fait la racine carrée de 3² + 4² ?
/toolset calcule sin(30) + log(1000) avec un angle en degrés
```

Ou appelez cet outil directement par son nom :

```text
/toolset evaluate_expression 2 + 3 * 4^2
```

## Quels paramètres donner à `evaluate_expression` ?

| Paramètre | Valeur | Obligatoire | Description |
|---|---|---|---|
| `expression` | texte | Oui | La formule, de 500 caractères au plus. Les décimales s'écrivent avec un point et les milliers sans séparateur. Signes : `+ - * / ^`, `!` pour la factorielle et `%` pour le reste d'une division. Fonctions : `sqrt`, `cbrt`, `root(x, n)`, `ln`, `log`, `log2`, `exp`, `abs`, `round`, `min`, `max`, `ncr`, `npr`, `sin`, `cos`, `tan` et leurs inverses. Constantes : `pi`, `e`, `tau`, `phi`. |
| `angle_mode` | `degrees`, `radians` | Non | L'unité des angles : `degrees` pour des degrés, `radians` pour des radians. Elle est nécessaire dès que la formule contient `sin`, `cos`, `tan` ou leurs inverses. |

Vous n'avez pas à écrire ces noms : Claude les remplit à partir de votre phrase. S'il manque une valeur obligatoire, il vous la demande.

## Exemple avec `evaluate_expression`

Vous demandez : « Calcule sin(30) + log(1000), avec un angle en degrés. »

Paramètres envoyés :

```json
{
  "expression": "sin(30) + log(1000)",
  "angle_mode": "degrees"
}
```

Réponse de l'outil :

```json
{
  "operation": "evaluate_expression",
  "result": {
    "value": 3.5
  },
  "assumptions": [
    "Angles are in degrees.",
    "log is the logarithm in base 10; ln is the natural one."
  ]
}
```

Le sinus de 30 degrés vaut 0,5 et le logarithme décimal de 1 000 vaut 3 : la somme est 3,5. La réponse rappelle que l'angle est en degrés et que `log` est en base 10.

## À savoir

- `%` est le reste d'une division, pas un pourcentage : 17 % 5 donne 2. Pour 10 %, la formule contient `10/100`.
- `1.250` est lu comme un et un quart, jamais comme mille deux cent cinquante.
- Les puissances en chaîne se lisent de droite à gauche : `2^3^2` vaut 512.

## Questions fréquentes

### Pourquoi -2^2 donne-t-il -4 et pas 4 ?

Parce que la puissance est calculée avant le signe moins : -2^2 se lit -(2^2), donc -4. Pour élever -2 au carré, écrivez (-2)^2, qui donne 4. Excel lit -2^2 autrement et donne 4 : l'outil vous le signale.

### Comment ajouter 20 % à un prix dans une formule ?

Multipliez le prix par (1 + 20/100). Pour 80 €, `80 * (1 + 20/100)` donne 96. N'écrivez pas `80 + 20%` : l'outil refuse ce signe comme pourcentage.

### Pourquoi sin(30) donne-t-il parfois un résultat négatif ?

Parce que la calculatrice lit 30 en radians : le résultat est alors environ -0,988. En degrés, sin(30) vaut 0,5. `evaluate_expression` refuse de choisir et demande l'unité de l'angle.

## Outils proches

- [Calculer une puissance exacte, comme 2 puissance 64](power-calculer-puissance-exposant.md) : `power`
- [Calculer un logarithme : log, ln ou base 2](logarithm-calculer-log-ln-log2.md) : `logarithm`
- [Calculer un pourcentage, une part ou le total d'origine](percentage-calculer-pourcentage-montant-total.md) : `percentage`

---

Toolset 2.3.0, mis à jour le 21 décembre 2026. [Installer Toolset](../toolset.md#installer-toolset) · [Tous les outils](../toolset.md#liste-complète-des-129-outils)
