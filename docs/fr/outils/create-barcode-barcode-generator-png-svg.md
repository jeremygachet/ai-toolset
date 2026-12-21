---
title: "Create a barcode as a PNG or SVG file"
description: "Barcode generator for EAN-13, EAN-8, UPC, Code 128, Code 39, ITF, Codabar, Data Matrix, PDF417 and Aztec. Up to 100 PNG or SVG files at once, on your computer."
lang: fr
---

[English](../../tools/create-barcode-barcode-generator-png-svg.md)

# Create a barcode as a PNG or SVG file

`create_barcode` makes barcodes as PNG or SVG files, from a list of texts. It handles 12 formats: EAN-13, EAN-8, UPC-A, UPC-E, Code 128, Code 39, Code 93, ITF, Codabar, Data Matrix, PDF417 and Aztec. It adds the check digit where the format has one, and makes up to 100 files in one request.

Outil `create_barcode` de [Toolset](../toolset.md), famille [Barcodes](../toolset.md#barcodes). Il fonctionne sur ton ordinateur, dans Claude Code.

## Quand utiliser `create_barcode` ?

- Print the EAN-13 code of a product from its 12 first digits.
- Make one Code 128 or Data Matrix label for each reference of a stock list.
- Produce a PDF417 or Aztec code in SVG, to place in a document that is printed at any size.

## Comment lancer `create_barcode` dans Claude Code ?

Décris ce que tu veux, et Claude choisit l'outil :

```text
/toolset make an EAN-13 barcode for 590123412345 in C:/Documents
/toolset create Code 128 barcodes for REF-001 and REF-002 as SVG in C:/Documents/codes
/toolset make a Data Matrix for LOT-2026-12 with the text under it
```

Ou appelle cet outil directement par son nom :

```text
/toolset create_barcode ean13 590123412345 C:/Documents
```

## Quels paramètres donner à `create_barcode` ?

| Paramètre | Valeur | Obligatoire | Description |
|---|---|---|---|
| `format` | `ean13`, `ean8`, `upca`, `upce`, `code128`, `code39`, `code93`, `itf`, `codabar`, `datamatrix`, `pdf417`, `aztec` | Oui | The kind of barcode: `ean13`, `ean8`, `upca`, `upce`, `code128`, `code39`, `code93`, `itf`, `codabar`, `datamatrix`, `pdf417` or `aztec`. EAN-13, EAN-8, UPC-A and UPC-E get their check digit added. |
| `texts` | liste : texte | Oui | The texts to encode, from 1 to 100: one file for each text. EAN-13 takes 12 digits, EAN-8 7, UPC-A 11 and UPC-E 7 (a 0 or a 1, then six digits). If you add the check digit yourself, it must be right. Code 39 and Code 93: capital letters, digits, space and `- . $ / + %`. Codabar: `A`, `B`, `C` or `D`, then digits, then `A`, `B`, `C` or `D`. ITF: digits only, and a 0 is put in front of an odd count. |
| `output_dir` | texte | Oui | The full path of a folder that already exists. The files are named after the format, the number and the text, and never replace a file. |
| `image` | `png`, `svg` | Non | `png` or `svg`. Use `svg` for printing, because it stays sharp at any size. Default: `png`. |
| `scale` | nombre entier | Non | The pixels for each module, which is the thinnest bar or the small square, from 1 to 20. Default: 3. |
| `height` | nombre entier | Non | Bar codes only: the height of the bars, in modules, from 1 to 500. Default: 50. |
| `include_text` | `true` ou `false` | Non | Bar codes only: `true` to write the text under the bars. Default: `false`. |
| `margin` | nombre entier | Non | The empty edge around the code, in modules, from 0 to 50. Default: 10 for bar codes and 4 for the other codes. Readers need it: do not remove it. |
| `error_correction` | nombre entier | Non | PDF417: the level from 0 to 8, default 2. Aztec: the percent of the code that repairs errors, default 23. The other formats have none. |
| `size` | texte | Non | Data Matrix only: the number of modules, such as `20x20` or `8x18`. Default: the smallest size that fits the text. |

Tu n'as pas à écrire ces noms : Claude les remplit à partir de ta phrase. S'il manque une valeur obligatoire, il te la demande.

## Exemple avec `create_barcode`

You ask: "Make an EAN-13 barcode for 590123412345 in C:/Documents."

Paramètres envoyés :

```json
{
  "format": "ean13",
  "texts": [
    "590123412345"
  ],
  "output_dir": "C:/Documents"
}
```

Réponse de l'outil :

```json
{
  "operation": "create_barcode",
  "result": {
    "format": "ean13",
    "count": 1,
    "folder": "C:/Documents",
    "files": [
      {
        "file": "ean13-1-5901234123457.png",
        "text": "5901234123457",
        "width": 346,
        "height": 211
      }
    ]
  },
  "outputs": [
    "C:/Documents/ean13-1-5901234123457.png"
  ],
  "assumptions": [
    "\"text\" in the answer is what the code holds: a check digit or a 0 was added to what you gave."
  ],
  "warnings": [
    "Barcodes can be read wrong, most of all on damaged images. Check the text before you use it for stock, payment or health data."
  ]
}
```

The tool added the 13th digit, 7, so the file holds 5901234123457. The file is a PNG of 346 by 211 pixels, in the folder you named. The warnings tell you to check the text before you use it for stock or payment.

## À savoir

- The files are all made or none is made. If one text is refused, no file is written.
- An existing file is never replaced. The name of each file starts with the format and the number of the text.
- The `text` in the answer is what the code really holds: a check digit or a leading 0 may have been added to what you gave. The answer says so.
- A barcode can be read wrong by a scanner. Scan a printed sample before you print a large number, most of all for stock, payment or health data.
- Code 39, ITF and Codabar have no check digit, so a wrong read cannot be noticed. Compare what the scanner gives with your text.
- Characters beyond ASCII are written as UTF-8. Another reader may show them in another way, so scan the code once to check.

## Questions fréquentes

### Do I give the check digit of an EAN-13 code?

No need: give the 12 first digits and the 13th is added. If you give all 13, the last one must be right, or the tool refuses the text and gives the right digit.

### Which format should I choose?

Use EAN-13 for products sold in shops in Europe, UPC-A for the US and Canada, Code 128 for internal labels with letters and digits, and Data Matrix or PDF417 when much data must fit in a small space.

### Should I choose PNG or SVG?

Use PNG for a screen, a document or a slide. Use SVG for printing, because it stays sharp at any size.

## Outils proches

- [Read a barcode from a PNG or JPEG image](read-barcode-read-barcode-from-image.md) : `read_barcode`
- [Créer un QR code en fichier PNG ou SVG](create-qr-creer-qr-code-png-svg.md) : `create_qr`
- [Lire ou scanner un QR code depuis une image (PNG ou JPEG)](read-qr-lire-qr-code-image.md) : `read_qr`

---

Toolset 0.1.0, mis à jour le 20 décembre 2026. [Installer Toolset](../toolset.md#installer-toolset) · [Tous les outils](../toolset.md#liste-complète-des-128-outils)
