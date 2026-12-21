---
title: "Read a barcode from a PNG or JPEG image"
description: "Reads EAN, UPC, Code 128, Code 39, Data Matrix, PDF417, Aztec and other barcodes in PNG or JPEG files, on your computer. Up to 100 images, with a check."
lang: fr
---

[English](../../tools/read-barcode-read-barcode-from-image.md)

# Read a barcode from a PNG or JPEG image

`read_barcode` reads the barcodes in PNG or JPEG images: EAN-13, EAN-8, UPC, Code 128, Code 39, Code 93, ITF, Codabar, Data Matrix, PDF417 and Aztec. It runs on your computer. For each image, it gives the format and the text of every code found, and says whether the check digit is right.

Outil `read_barcode` de [Toolset](../toolset.md), famille [Barcodes](../toolset.md#barcodes). Il fonctionne sur ton ordinateur, dans Claude Code.

## Quand utiliser `read_barcode` ?

- Get the number under a product barcode from a photo or a scan.
- Read the Data Matrix or PDF417 code of a label, a ticket or a delivery slip.
- Check a batch of up to 100 label images in one request, and see which ones have no readable code.

## Comment lancer `read_barcode` dans Claude Code ?

Décris ce que tu veux, et Claude choisit l'outil :

```text
/toolset read the barcode in C:/Documents/etiquette-ean13.png
/toolset what do the codes in C:/Documents/colis1.jpg and colis2.jpg say?
/toolset read the Code 128 in C:/Documents/bordereau.png, take your time
```

Ou appelle cet outil directement par son nom :

```text
/toolset read_barcode C:/Documents/etiquette-ean13.png ean13
```

## Quels paramètres donner à `read_barcode` ?

| Paramètre | Valeur | Obligatoire | Description |
|---|---|---|---|
| `paths` | liste : texte | Oui | The images to read, from 1 to 100 full paths of PNG or JPEG files, 4096 pixels on the longest side at most. Each image gets its own answer: one that cannot be read fails alone. |
| `formats` | liste : `ean13`, `ean8`, `upca`, `upce`, `code128`, `code39`, `code93`, `itf`, `codabar`, `datamatrix`, `pdf417`, `aztec` | Non | The formats to look for, among `ean13`, `ean8`, `upca`, `upce`, `code128`, `code39`, `code93`, `itf`, `codabar`, `datamatrix`, `pdf417` and `aztec`. Default: all 12. A short list is much faster, and one format about 10 times faster. If you know the kind of code, give it. |
| `effort` | `fast`, `normal`, `thorough` | Non | How hard the tool tries on each image. `fast`: one pass, about 1 second. `normal`: also inverts the colours, stretches, turns by 90 degrees and enlarges, about 3 seconds. `thorough`: also reduces, enlarges 3 times and turns by 15 degrees, about 10 seconds. Default: `normal`. |
| `all` | `true` ou `false` | Non | `true` to find every code of the image, `false` to stop at the first one. Default: `true`. |
| `output_path` | texte | Non | Le chemin complet d'un nouveau fichier pour le résultat. Un fichier existant n'est jamais remplacé. |

Tu n'as pas à écrire ces noms : Claude les remplit à partir de ta phrase. S'il manque une valeur obligatoire, il te la demande.

## Exemple avec `read_barcode`

You ask: "Read the barcode in C:/Documents/etiquette-ean13.png."

Paramètres envoyés :

```json
{
  "paths": [
    "C:/Documents/etiquette-ean13.png"
  ]
}
```

Réponse de l'outil :

```json
{
  "operation": "read_barcode",
  "result": {
    "images": 1,
    "codes": 1,
    "failed": 0
  },
  "warnings": [
    "Barcodes can be read wrong, most of all on damaged images. Check the text before you use it for stock, payment or health data.",
    "Code 39, ITF and Codabar have no check digit, so a wrong read cannot be noticed: check their text."
  ],
  "untrusted_content": [
    {
      "path": "C:/Documents/etiquette-ean13.png",
      "width": 346,
      "height": 211,
      "codes": [
        {
          "format": "ean13",
          "text": "5901234123457",
          "corners": [
            {
              "x": 34.5,
              "y": 105
            },
            {
              "x": 310.5,
              "y": 105
            }
          ],
          "check": "ok"
        }
      ]
    }
  ]
}
```

The image holds one EAN-13 code, 5901234123457, and its check digit is right (`check` is `ok`). The `corners` give the place of the code in the image, in pixels. The two warnings are always given: a read can be wrong, and some formats have no check digit.

## À savoir

- A barcode can be read wrong, most of all on a damaged, blurred or small image. Check the text before you use it for stock, payment or health data. The answer repeats this as a warning.
- Code 39, ITF and Codabar have no check digit, so a wrong read cannot be noticed. Compare their text with the label.
- `check` says `ok` when the check digit of the code is right. It cannot tell that a code was read from the wrong place on the image.
- Only PNG and JPEG images are read. A PDF, a GIF or a WebP file must first be saved as PNG or JPEG.
- A QR code is not read here: use `read_qr`.
- The times are for each image. If the call runs out of time, the answer says so and lists the images that were not read: send those again, with `fast` or a shorter list of `formats`.

## Questions fréquentes

### Why does the tool find no barcode in my image?

The code may be too small, blurred or cut at the edges. Leave some empty space around it, use a sharper picture, give the format in `formats`, or try `thorough`. The answer says what to try.

### Can I trust the number that is read?

For EAN, UPC and Code 128, the check digit tells that the read is very probably right. For Code 39, ITF and Codabar there is no such check, so look at the number yourself before you rely on it.

### Is the image sent to a website?

No. The image is read by a program on your computer. Only the text that the tool returns enters your conversation with Claude.

## Outils proches

- [Create a barcode as a PNG or SVG file](create-barcode-barcode-generator-png-svg.md) : `create_barcode`
- [Lire ou scanner un QR code depuis une image (PNG ou JPEG)](read-qr-lire-qr-code-image.md) : `read_qr`
- [Créer un QR code en fichier PNG ou SVG](create-qr-creer-qr-code-png-svg.md) : `create_qr`

---

Toolset 0.1.0, mis à jour le 20 décembre 2026. [Installer Toolset](../toolset.md#installer-toolset) · [Tous les outils](../toolset.md#liste-complète-des-128-outils)
