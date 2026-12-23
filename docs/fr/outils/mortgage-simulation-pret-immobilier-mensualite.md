---
title: "Calculer la mensualité d'un prêt immobilier avec apport"
description: "Simule un achat immobilier : montant emprunté, mensualité, intérêts, et total par mois avec taxe foncière, assurance et charges si vous les indiquez."
lang: fr
---

[English](../../tools/mortgage-home-loan-monthly-payment.md)

# Calculer la mensualité d'un prêt immobilier avec apport

`mortgage` calcule la mensualité d'un prêt immobilier à partir du prix, de l'apport, du taux et de la durée. Par exemple, un bien à 250 000 € avec 50 000 € d'apport, à 3,5 % sur 20 ans, donne 1 159,92 € par mois, hors assurance. L'outil peut ajouter la taxe foncière, l'assurance et les charges.

Outil `mortgage` de [Toolset](../toolset.md), famille [Argent, prêts et épargne](../toolset.md#argent-prêts-et-épargne). Il fonctionne sur votre ordinateur, dans Claude Code.

## Quand utiliser `mortgage` ?

- Estimer le budget mensuel d'un achat, avec la taxe foncière et les charges de copropriété.
- Comparer plusieurs apports ou plusieurs durées.
- Connaître la part du prix qui est financée par le prêt.

## Comment lancer `mortgage` dans Claude Code ?

Décrivez votre besoin, et Claude choisit l'outil :

```text
/toolset mensualité pour un bien à 250 000 €, 50 000 € d'apport, 3,5 % sur 20 ans
/toolset le même prêt avec 1 200 € de taxe foncière et 90 € de charges par mois : 250 000 €, 50 000 € d'apport, 3,5 %, 20 ans
```

Ou appelez cet outil directement par son nom :

```text
/toolset mortgage 250000 50000 3.5 20
```

## Quels paramètres donner à `mortgage` ?

| Paramètre | Valeur | Obligatoire | Description |
|---|---|---|---|
| `home_price` | nombre | Oui | Le prix du bien, sans les frais de notaire. |
| `down_payment_amount` | nombre | Oui | L'apport, en montant et non en pourcentage. Indiquez 0 s'il n'y en a pas. |
| `annual_rate_percent` | nombre | Oui | Le taux nominal par an, hors assurance : 3.5 veut dire 3,5 %. |
| `term_years` | nombre | Oui | La durée en années, 50 au plus. Elle doit tomber sur un nombre entier de mois : 20.5 fait 246 mois. |
| `annual_property_tax` | nombre | Non | La taxe foncière, en montant par an. |
| `annual_insurance` | nombre | Non | L'assurance du prêt ou du logement, en montant par an. |
| `monthly_hoa` | nombre | Non | Les charges de copropriété, en montant par mois. |
| `pmi_rate_percent` | nombre | Non | Une assurance propre aux prêts américains, en pourcentage du prêt par an. Elle compte seulement si le prêt dépasse 80 % du prix. Laissez ce champ vide pour un prêt français. |
| `extra_monthly_payment` | nombre | Non | Un montant remboursé en plus chaque mois. Le prêt se termine alors plus tôt. |
| `schedule` | `none`, `yearly`, `per_period` | Non | Le tableau d'amortissement : `none` sans tableau, `yearly` une ligne par année, `per_period` une ligne par mois. Par défaut : `none`. |
| `decimals` | nombre entier | Non | Le nombre de décimales des montants, de 0 à 6. Par défaut : 2. |

Vous n'avez pas à écrire ces noms : Claude les remplit à partir de votre phrase. S'il manque une valeur obligatoire, il vous la demande.

## Exemple avec `mortgage`

Vous demandez : « J'achète un bien à 250 000 € avec 50 000 € d'apport, à 3,5 % sur 20 ans. Compte 1 200 € de taxe foncière et 480 € d'assurance par an, et 90 € de charges par mois. »

Paramètres envoyés :

```json
{
  "home_price": 250000,
  "down_payment_amount": 50000,
  "annual_rate_percent": 3.5,
  "term_years": 20,
  "annual_property_tax": 1200,
  "annual_insurance": 480,
  "monthly_hoa": 90
}
```

Réponse de l'outil :

```json
{
  "operation": "mortgage",
  "result": {
    "loan_amount": 200000,
    "down_payment_percent": 20,
    "loan_to_value_percent": 80,
    "monthly_payment": 1159.92,
    "monthly_property_tax": 100,
    "monthly_insurance": 40,
    "monthly_hoa": 90,
    "total_monthly_payment": 1389.92,
    "number_of_payments": 240,
    "total_interest": 78380.66,
    "loan_and_interest": 278380.66
  },
  "assumptions": [
    "monthly_payment is loan and interest only. The yearly rate is nominal: it is divided by 12.",
    "Totals use the unrounded payment, so a bank that rounds each payment can differ by a few cents. Purchase costs such as notary fees are not included."
  ]
}
```

Vous empruntez 200 000 €, remboursés 1 159,92 € par mois. Avec la taxe, l'assurance et les charges, le budget est de 1 389,92 € par mois. Les intérêts font 78 380,66 € sur 20 ans.

## À savoir

- `monthly_payment` contient seulement le capital et les intérêts. `total_monthly_payment` y ajoute ce que vous avez indiqué en plus.
- Les frais de notaire, de garantie et de dossier ne sont pas compris.
- Le taux est nominal : il est divisé par 12. Les totaux d'une banque peuvent différer de quelques centimes.
- L'outil ne dit pas si une banque accepterait le prêt.

## Questions fréquentes

### Vaut-il mieux emprunter sur 20 ou 25 ans ?

Cela dépend de votre budget, l'outil montre seulement l'écart. Pour 200 000 € à 3,5 %, 20 ans donnent 1 159,92 € par mois et 78 380,66 € d'intérêts ; 25 ans donnent 1 001,25 € par mois et 100 374,14 € d'intérêts. En pratique, le taux change souvent avec la durée.

### Comment ajouter l'assurance emprunteur à la mensualité ?

Convertissez-la en montant par an. Une assurance de 0,30 % du capital emprunté sur 200 000 € coûte 600 € par an, soit 50 € par mois : le total passe de 1 159,92 € à 1 209,92 €.

### L'apport doit-il couvrir les frais de notaire ?

L'outil ne les compte pas. Indiquez dans `down_payment_amount` seulement la partie de votre apport qui paie le bien, une fois ces frais déduits.

## Outils proches

- [Calculer la mensualité d'un prêt et son tableau d'amortissement](loan-mensualite-pret-tableau-amortissement.md) : `loan`
- [Combien épargner par mois pour atteindre une somme ?](savings-goal-combien-epargner-par-mois.md) : `savings_goal`
- [Calculer un pourcentage, une part ou le total d'origine](percentage-calculer-pourcentage-montant-total.md) : `percentage`

---

Toolset 2.3.0, mis à jour le 21 décembre 2026. [Installer Toolset](../toolset.md#installer-toolset) · [Tous les outils](../toolset.md#liste-complète-des-129-outils)
