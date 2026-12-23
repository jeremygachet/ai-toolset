---
title: "Identifier un caractère Unicode, même invisible"
description: "Donne pour chaque caractère d'un texte court son numéro Unicode, ses octets UTF-8 et son entité HTML. Utile pour repérer un espace insécable."
lang: fr
---

[English](../../tools/inspect-unicode-invisible-characters-code-point.md)

# Identifier un caractère Unicode, même invisible

`inspect_unicode` détaille un par un les caractères d'un texte de 120 caractères au plus : numéro Unicode, octets UTF-8, entité HTML et bloc. Il montre par exemple que l'espace entre 5 et € est un espace insécable, U+00A0, et non un espace ordinaire, U+0020. Les caractères invisibles apparaissent aussi.

Outil `inspect_unicode` de [Toolset](../toolset.md), famille [Empreintes et encodages de texte](../toolset.md#empreintes-et-encodages-de-texte). Il fonctionne sur votre ordinateur, dans Claude Code.

## Quand utiliser `inspect_unicode` ?

- Comprendre pourquoi deux mots qui semblent identiques sont jugés différents.
- Trouver le code d'un symbole pour l'écrire en HTML ou dans un programme.
- Voir de quoi se compose un émoji ou une lettre accentuée.

## Comment lancer `inspect_unicode` dans Claude Code ?

Décrivez votre besoin, et Claude choisit l'outil :

```text
/toolset quel est le code Unicode du signe € ?
/toolset détaille les caractères de « l’été », je soupçonne une apostrophe différente
```

Ou appelez cet outil directement par son nom :

```text
/toolset inspect_unicode €
```

## Quels paramètres donner à `inspect_unicode` ?

| Paramètre | Valeur | Obligatoire | Description |
|---|---|---|---|
| `text` | texte | Oui | Le texte à examiner, de 1 à 120 caractères. |

Vous n'avez pas à écrire ces noms : Claude les remplit à partir de votre phrase. S'il manque une valeur obligatoire, il vous la demande.

## Exemple avec `inspect_unicode`

Vous demandez : « Y a-t-il un espace insécable dans “5 €” ? »

Paramètres envoyés :

```json
{
  "text": "5 €"
}
```

Réponse de l'outil :

```json
{
  "operation": "inspect_unicode",
  "assumptions": [
    "index starts at 0 and counts code points. One visible character, such as an emoji, can have several.",
    "char is null for a control character. Block names are approximate."
  ],
  "untrusted_content": {
    "characters": [
      {
        "index": 0,
        "char": "5",
        "code_point": "U+0035",
        "utf8_bytes": "35",
        "html_entity": "&#53;",
        "block": "Basic Latin"
      },
      {
        "index": 1,
        "char": " ",
        "code_point": "U+00A0",
        "utf8_bytes": "C2 A0",
        "html_entity": "&#160;",
        "block": "Latin-1 Supplement"
      },
      {
        "index": 2,
        "char": "€",
        "code_point": "U+20AC",
        "utf8_bytes": "E2 82 AC",
        "html_entity": "&#8364;",
        "block": "Currency Symbols"
      }
    ]
  }
}
```

Oui. Le deuxième caractère porte le code U+00A0 : c'est un espace insécable, qui garde le nombre et le symbole sur la même ligne.

## À savoir

- La numérotation de `index` commence à 0 et compte les éléments Unicode. Un seul signe visible peut en contenir plusieurs.
- Un caractère de contrôle, qui n'a pas de dessin, est indiqué par `null`.
- Le nom du bloc est en anglais et approximatif. Le nom officiel de chaque caractère n'est pas donné.
- Pour un texte plus long, `show_whitespace` montre les espaces et les caractères invisibles.

## Questions fréquentes

### Comment savoir si un espace est insécable ?

Regardez son code : U+00A0 est un espace insécable, U+202F un espace fin insécable et U+0020 un espace ordinaire. `inspect_unicode` affiche ce code pour chaque caractère.

### Pourquoi un émoji compte-t-il pour plusieurs caractères ?

Parce que certains émojis sont assemblés. La famille formée d'un homme, d'une femme et d'une fille contient 5 éléments Unicode : trois personnes et deux caractères de liaison invisibles, U+200D.

### Pourquoi é peut-il s'écrire de deux façons en Unicode ?

La lettre é existe en un seul caractère, U+00E9, ou en deux : e suivi d'un accent, U+0301. Elles se ressemblent à l'écran, mais une comparaison simple les juge différentes.

## Outils proches

- [Voir les espaces insécables et caractères invisibles](show-whitespace-afficher-espaces-insecables-tabulations.md) : `show_whitespace`
- [Encoder et décoder en Base64, URL, HTML, hexa ou Morse](convert-encoding-encoder-decoder-base64-url-html.md) : `convert_encoding`
- [Compter les mots et les caractères d'un texte ou d'un fichier](count-text-compter-mots-caracteres-texte.md) : `count_text`

---

Toolset 2.3.0, mis à jour le 21 décembre 2026. [Installer Toolset](../toolset.md#installer-toolset) · [Tous les outils](../toolset.md#liste-complète-des-129-outils)
