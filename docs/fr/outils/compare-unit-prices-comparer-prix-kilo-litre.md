---
title: "Comparer des prix au kilo, au litre ou à l'unité"
description: "Compare 2 à 50 produits de tailles différentes : prix au poids, au volume, à la longueur ou à la pièce, le moins cher et l'écart en pourcentage."
lang: fr
---

[English](../../tools/compare-unit-prices-best-value-per-kilo-litre.md)

# Comparer des prix au kilo, au litre ou à l'unité

`compare_unit_prices` ramène les prix de plusieurs produits à la même quantité et désigne le moins cher. Par exemple, 500 g à 2,50 € reviennent à 0,50 € les 100 g, et 1 kg à 4 € revient à 0,40 € les 100 g : le premier coûte 25 % de plus. Les unités peuvent être différentes, comme g et kg.

Outil `compare_unit_prices` de [Toolset](../toolset.md), famille [Argent, prêts et épargne](../toolset.md#argent-prêts-et-épargne). Il fonctionne sur votre ordinateur, dans Claude Code.

## Quand utiliser `compare_unit_prices` ?

- Comparer un petit et un grand format au supermarché.
- Choisir entre plusieurs conditionnements chez des fournisseurs.
- Vérifier si un lot est vraiment moins cher à la pièce.

## Comment lancer `compare_unit_prices` dans Claude Code ?

Décrivez votre besoin, et Claude choisit l'outil :

```text
/toolset le moins cher : 500 g à 2,50 € ou 1 kg à 4 € ?
/toolset compare une bouteille de 75 cl à 2,10 € et un bidon de 2 l à 5 €
/toolset 40 doses à 12 € ou 25 doses à 8,50 € ?
```

Ou appelez cet outil directement par son nom :

```text
/toolset compare_unit_prices 2,50 € pour 500 g, 4 € pour 1 kg
```

## Quels paramètres donner à `compare_unit_prices` ?

| Paramètre | Valeur | Obligatoire | Description |
|---|---|---|---|
| `items` | liste : `name` texte ; `price` nombre ; `quantity` nombre ; `unit` `mg`, `g`, `kg`, `oz`, `lb`, `ml`, `l`, `fl_oz_us`, `gal_us`, `pcs`, `dozen`, `cm`, `m`, `ft` | Oui | Les produits à comparer, de 2 à 50. Pour chacun, `name` est le nom, `price` le prix de toute la quantité, `quantity` la quantité et `unit` l'unité. Unités à traduire : `oz` once, `lb` livre, `fl_oz_us` once liquide américaine, `gal_us` gallon américain, `pcs` pièce, `dozen` douzaine, `ft` pied. |
| `decimals` | nombre entier | Non | Le nombre de décimales des prix, de 0 à 6. Par défaut : 2. Un prix inférieur à 1 garde trois chiffres utiles, comme 0,333. |

Vous n'avez pas à écrire ces noms : Claude les remplit à partir de votre phrase. S'il manque une valeur obligatoire, il vous la demande.

## Exemple avec `compare_unit_prices`

Vous demandez : « Quelle huile est la moins chère : 75 cl à 2,10 € ou 2 litres à 5 € ? »

Paramètres envoyés :

```json
{
  "items": [
    {
      "name": "Bouteille de 75 cl",
      "price": 2.1,
      "quantity": 750,
      "unit": "ml"
    },
    {
      "name": "Bidon de 2 l",
      "price": 5,
      "quantity": 2,
      "unit": "l"
    }
  ]
}
```

Réponse de l'outil :

```json
{
  "operation": "compare_unit_prices",
  "result": {
    "prices_per": "1 L",
    "best_item_numbers": [
      2
    ]
  },
  "assumptions": [
    "All prices are in the same currency."
  ],
  "untrusted_content": [
    {
      "number": 1,
      "name": "Bouteille de 75 cl",
      "unit_price": 2.8,
      "is_best": false,
      "percent_more_than_best": 12
    },
    {
      "number": 2,
      "name": "Bidon de 2 l",
      "unit_price": 2.5,
      "is_best": true,
      "percent_more_than_best": 0
    }
  ]
}
```

Le bidon, numéro 2 de la liste, est le moins cher : 2,50 € le litre. La bouteille revient à 2,80 € le litre, soit 12 % de plus.

## À savoir

- Les produits doivent être du même type : un poids ne se compare pas à un volume.
- Tous les prix doivent être dans la même monnaie et sur la même base, tous TTC ou tous HT.
- Les poids sont comparés pour 100 g : multipliez par 10 pour un prix au kilo.
- Le calcul ne tient compte ni de la qualité ni de ce qui sera jeté.

## Questions fréquentes

### Comment calculer un prix au kilo ?

Divisez le prix par le poids en kilos. Un paquet de 500 g à 2,50 € revient à 2,50 / 0,5 = 5 € le kilo.

### Le grand format est-il toujours moins cher ?

Non, il faut comparer le prix à quantité égale. Six articles pour 3 € reviennent à 0,50 € pièce ; une douzaine est plus intéressante à 5,40 €, mais pas à 6,60 €.

## Outils proches

- [Calculer un prix après remise, même avec deux remises](discount-calculer-remise-prix-solde.md) : `discount`
- [Faire une règle de trois : trouver la valeur qui manque](solve-proportion-regle-de-trois.md) : `solve_proportion`
- [Convertir des unités : km, kg, litres, °C, Go dans Claude Code](convert-unit-convertir-unites-mesure.md) : `convert_unit`

---

Toolset 2.3.0, mis à jour le 21 décembre 2026. [Installer Toolset](../toolset.md#installer-toolset) · [Tous les outils](../toolset.md#liste-complète-des-129-outils)
