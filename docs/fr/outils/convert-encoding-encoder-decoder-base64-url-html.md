---
title: "Encoder et décoder en Base64, URL, HTML, hexa ou Morse"
description: "Encode ou décode un texte dans 13 formats : Base64, Base32, URL, entités HTML, hexadécimal, binaire, Unicode, Morse, ROT13. Les accents sont conservés."
lang: fr
---

[English](../../tools/convert-encoding-base64-url-html-morse.md)

# Encoder et décoder en Base64, URL, HTML, hexa ou Morse

`convert_encoding` encode ou décode un texte en Base64, Base32, URL, entités HTML, hexadécimal, binaire, octal, ASCII, Unicode, Morse, ROT13 ou ROT47. Par exemple, « café & thé » devient caf%C3%A9%20%26%20th%C3%A9 dans une adresse web. L'outil travaille en UTF-8 et refuse une entrée abîmée au lieu de deviner.

Outil `convert_encoding` de [Toolset](../toolset.md), famille [Empreintes et encodages de texte](../toolset.md#empreintes-et-encodages-de-texte). Il fonctionne sur votre ordinateur, dans Claude Code.

## Quand utiliser `convert_encoding` ?

- Placer un texte avec espaces et accents dans un lien.
- Lire une valeur Base64 trouvée dans un fichier, un e-mail ou une réponse d'API.
- Afficher du code HTML dans une page sans qu'il soit interprété.
- Examiner les octets d'un texte en hexadécimal ou en binaire.

## Comment lancer `convert_encoding` dans Claude Code ?

Décrivez votre besoin, et Claude choisit l'outil :

```text
/toolset encode « café & thé » pour un paramètre d'URL
/toolset décode ce Base64 : UsOpdW5pb24gw6AgMTRo
/toolset écris SOS en Morse
```

Ou appelez cet outil directement par son nom :

```text
/toolset convert_encoding "café & thé" url encode component
```

## Quels paramètres donner à `convert_encoding` ?

| Paramètre | Valeur | Obligatoire | Description |
|---|---|---|---|
| `text` | texte | L'un des deux | Le contenu lui-même, s'il est court. Donnez `text` ou `path`, pas les deux. |
| `path` | texte | L'un des deux | Le chemin complet du fichier à lire, à la place de `text`. |
| `encoding` | `utf-8`, `utf-16le`, `utf-16be`, `windows-1252` | Non | L'encodage du fichier, seulement avec `path`. Par défaut : `utf-8`. |
| `format` | `base64`, `base32`, `hex`, `binary`, `octal`, `ascii`, `code_points`, `unicode_escapes`, `html_entities`, `url`, `morse`, `rot13`, `rot47` | Oui | Le format : `base64`, `base32`, `hex` (hexadécimal), `binary` (binaire), `octal`, `ascii`, `code_points` (numéros Unicode comme U+00E9), `unicode_escapes` (séquences comme `\u00E9`), `html_entities`, `url`, `morse`, `rot13` ou `rot47`. |
| `direction` | `encode`, `decode` | Oui | `encode` pour passer du texte au format, `decode` pour retrouver le texte. |
| `url_mode` | `component`, `full` | Non | Pour `url`, obligatoire à l'encodage : `component` pour une valeur à l'intérieur d'un lien, `full` pour un lien entier. Au décodage, `component` par défaut. |
| `plus_as_space` | `true` ou `false` | Non | Pour `url` : `true` si le signe + représente un espace, comme dans les formulaires web. Par défaut : `false`. |
| `number_base` | `decimal`, `hex`, `octal`, `binary` | Non | La base des nombres. Obligatoire pour `ascii`. Pour `code_points`, `hex` (par défaut) ou `decimal`. |
| `separator` | `space`, `none`, `colon`, `prefix` | Non | Pour encoder en `hex` : `space` (espace), `none` (rien), `colon` (deux-points) ou `prefix` (0x devant chaque octet). Pour `binary` : `space` ou `none`. Par défaut : `space`. |
| `uppercase` | `true` ou `false` | Non | Pour encoder en `hex` : `true` pour des lettres majuscules. Par défaut : `false`. |
| `lowercase` | `true` ou `false` | Non | Pour encoder en `base32` : `true` pour des lettres minuscules. Par défaut : `false`. |
| `padding` | `true` ou `false` | Non | Pour encoder en `base64` ou `base32` : `false` pour retirer les signes = de la fin. Par défaut : `true`. |
| `url_safe` | `true` ou `false` | Non | Pour encoder en `base64` : `true` pour écrire - et _ à la place de + et /. Par défaut : `false`. |
| `html_mode` | `minimal`, `named_and_non_ascii`, `numeric_dec`, `numeric_hex` | Non | Pour encoder en `html_entities` : `minimal` ne touche qu'à `&`, `<`, `>` et aux guillemets ; `named_and_non_ascii` code aussi les lettres accentuées ; `numeric_dec` et `numeric_hex` écrivent des codes décimaux ou hexadécimaux. Par défaut : `named_and_non_ascii`. |
| `escape_style` | `js_es6`, `js_utf16`, `css` | Non | Pour encoder en `unicode_escapes` : `js_es6` ou `js_utf16` pour JavaScript, `css` pour une feuille de style. Par défaut : `js_es6`. |
| `output_path` | texte | Non | Le chemin complet d'un nouveau fichier pour le résultat. Un fichier existant n'est jamais remplacé. |

Vous n'avez pas à écrire ces noms : Claude les remplit à partir de votre phrase. S'il manque une valeur obligatoire, il vous la demande.

## Exemple avec `convert_encoding`

Vous demandez : « Encode “café & thé” pour un paramètre d'URL »

Paramètres envoyés :

```json
{
  "text": "café & thé",
  "format": "url",
  "direction": "encode",
  "url_mode": "component"
}
```

Réponse de l'outil :

```json
{
  "operation": "convert_encoding",
  "untrusted_content": "caf%C3%A9%20%26%20th%C3%A9"
}
```

Les espaces, le signe & et les lettres accentuées deviennent des codes. Le texte peut alors être placé dans un lien sans le casser.

## À savoir

- Encoder n'est pas chiffrer : toute personne qui a le texte encodé peut le relire.
- Le décodage attend du texte UTF-8. Un fichier PDF ou une image en Base64 est refusé.
- Le Morse n'accepte pas les lettres accentuées : écrivez ETE au lieu de ÉTÉ.
- Une option sans effet pour le format choisi est refusée, pour éviter une fausse impression de réglage.

## Questions fréquentes

### Le Base64 protège-t-il un mot de passe ?

Non. Le Base64 est une écriture, pas un chiffrement : n'importe qui peut la décoder sans clé. Il sert à faire passer des données dans un format qui n'accepte que du texte, au prix d'une taille environ un tiers plus grande.

### Faut-il encoder toute l'URL ou seulement le paramètre ?

Encodez seulement la valeur du paramètre avec `component` : les signes ?, & et = y deviennent des codes. Utilisez `full` pour un lien complet déjà bien construit, car ces signes y gardent leur rôle.

### Pourquoi é devient-il %C3%A9 dans une adresse ?

Parce que la lettre é occupe deux octets en UTF-8, C3 et A9. Dans une URL, chaque octet qui n'est pas un caractère simple s'écrit avec le signe % suivi de deux chiffres hexadécimaux.

## Outils proches

- [Identifier un caractère Unicode, même invisible](inspect-unicode-caracteres-invisibles-code-point.md) : `inspect_unicode`
- [Convertir un nombre en binaire, décimal ou hexadécimal](convert-number-base-convertir-binaire-decimal-hexadecimal.md) : `convert_number_base`
- [Échapper un texte pour JSON : guillemets, retours à la ligne](escape-string-echapper-texte-guillemets.md) : `escape_string`

## Notes de version

### Toolset 2.1, 21 décembre 2026

- Plus rapide quand vous donnez du texte au lieu d'un fichier : l'appel tourne maintenant dans le premier processus, en 130 ms environ au lieu de 220 ms.

---

Toolset 2.3.0, mis à jour le 21 décembre 2026. [Installer Toolset](../toolset.md#installer-toolset) · [Tous les outils](../toolset.md#liste-complète-des-129-outils)
