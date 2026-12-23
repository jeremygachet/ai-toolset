---
title: "Convertir un nombre en binaire, décimal ou hexadécimal"
description: "Changez un nombre de base, de 2 à 36 : binaire, octal, décimal, hexadécimal. Conversion exacte en local dans Claude Code, même pour de très grands nombres."
lang: fr
---

[English](../../tools/convert-number-base-binary-decimal-hexadecimal-octal.md)

# Convertir un nombre en binaire, décimal ou hexadécimal

`convert_number_base` écrit un nombre dans une autre base, de 2 à 36 : binaire, octal, décimal, hexadécimal ou toute autre base. Par exemple, 255 en décimal donne FF en hexadécimal. Le calcul est exact pour les grands nombres entiers, car le nombre est traité comme un texte.

Outil `convert_number_base` de [Toolset](../toolset.md), famille [Unités et écrans](../toolset.md#unités-et-écrans). Il fonctionne sur votre ordinateur, dans Claude Code.

## Quand utiliser `convert_number_base` ?

- Lire une valeur hexadécimale : couleur, adresse mémoire ou code d'erreur.
- Vérifier un masque binaire ou des droits de fichiers en octal.
- Faire ou corriger un exercice sur les bases de numération.

## Comment lancer `convert_number_base` dans Claude Code ?

Décrivez votre besoin, et Claude choisit l'outil :

```text
/toolset convertis 255 en hexadécimal
/toolset que vaut le binaire 101101 en décimal ?
/toolset écris 493 en octal
```

Ou appelez cet outil directement par son nom :

```text
/toolset convert_number_base 255 10 16
```

## Quels paramètres donner à `convert_number_base` ?

| Paramètre | Valeur | Obligatoire | Description |
|---|---|---|---|
| `number` | texte | Oui | Le nombre à convertir, écrit entre guillemets et sans espace à l'intérieur. |
| `from_base` | nombre entier | Oui | La base du nombre de départ, de 2 à 36. |
| `to_base` | nombre entier | Oui | La base voulue, de 2 à 36. |
| `uppercase` | `true` ou `false` | Non | `true` pour écrire les lettres en majuscules, `false` en minuscules. Par défaut : `true`. |

Vous n'avez pas à écrire ces noms : Claude les remplit à partir de votre phrase. S'il manque une valeur obligatoire, il vous la demande.

## Exemple avec `convert_number_base`

Vous demandez : « 255 en hexadécimal ? »

Paramètres envoyés :

```json
{
  "number": "255",
  "from_base": 10,
  "to_base": 16
}
```

Réponse de l'outil :

```json
{
  "operation": "convert_number_base",
  "result": {
    "value": "FF",
    "base": 16
  }
}
```

255 en base 10 s'écrit FF en base 16.

## À savoir

- Un nombre négatif garde son signe moins : l'outil n'utilise pas le complément à deux.
- Une fraction qui ne se termine pas dans la base voulue est coupée, et l'outil le signale.

## Questions fréquentes

### Pourquoi 0,1 ne tombe-t-il pas juste en binaire ?

Parce que 1/10 a un nombre infini de chiffres en base 2, comme 1/3 en base 10. L'outil donne les premiers chiffres et avertit que la suite est coupée.

### Quelles bases sont acceptées ?

Toutes les bases entières de 2 à 36. Au-delà de 9, les chiffres sont les lettres de A à Z.

## Outils proches

- [Encoder et décoder en Base64, URL, HTML, hexa ou Morse](convert-encoding-encoder-decoder-base64-url-html.md) : `convert_encoding`
- [Convertir des unités : km, kg, litres, °C, Go dans Claude Code](convert-unit-convertir-unites-mesure.md) : `convert_unit`
- [Convertir des chiffres romains en nombre, et l'inverse](roman-numeral-convertir-chiffres-romains.md) : `roman_numeral`

---

Toolset 2.3.0, mis à jour le 21 décembre 2026. [Installer Toolset](../toolset.md#installer-toolset) · [Tous les outils](../toolset.md#liste-complète-des-129-outils)
