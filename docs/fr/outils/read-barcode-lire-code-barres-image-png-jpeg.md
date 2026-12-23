---
title: "Lire un code-barres dans une image PNG ou JPEG"
description: "Lit les codes EAN, UPC, Code 128, Data Matrix, PDF417, Aztec et autres dans des images PNG ou JPEG, sur votre ordinateur. Jusqu'à 100 images."
lang: fr
---

[English](../../tools/read-barcode-read-barcode-from-image.md)

# Lire un code-barres dans une image PNG ou JPEG

`read_barcode` lit les codes-barres des images PNG ou JPEG : EAN-13, EAN-8, UPC, Code 128, Code 39, Code 93, ITF, Codabar, Data Matrix, PDF417 et Aztec. Il fonctionne sur votre ordinateur. Pour chaque image, il donne le format et le texte de chaque code trouvé, et indique si la clé de contrôle est juste.

Outil `read_barcode` de [Toolset](../toolset.md), famille [Codes-barres](../toolset.md#codes-barres). Il fonctionne sur votre ordinateur, dans Claude Code.

## Quand utiliser `read_barcode` ?

- Retrouver le numéro sous le code-barres d'un produit à partir d'une photo ou d'un scan.
- Lire le code Data Matrix ou PDF417 d'une étiquette, d'un billet ou d'un bordereau de livraison.
- Contrôler un lot de 100 images d'étiquettes au plus en une seule demande, et voir lesquelles n'ont aucun code lisible.

## Comment lancer `read_barcode` dans Claude Code ?

Décrivez votre besoin, et Claude choisit l'outil :

```text
/toolset lis le code-barres de C:/Documents/etiquette-ean13.png
/toolset que disent les codes de C:/Documents/colis1.jpg et colis2.jpg ?
/toolset lis le Code 128 de C:/Documents/bordereau.png, prends ton temps
```

Ou appelez cet outil directement par son nom :

```text
/toolset read_barcode C:/Documents/etiquette-ean13.png ean13
```

## Quels paramètres donner à `read_barcode` ?

| Paramètre | Valeur | Obligatoire | Description |
|---|---|---|---|
| `paths` | liste : texte | Oui | Les images à lire, de 1 à 100 chemins complets de fichiers PNG ou JPEG, de 4096 pixels au plus sur le plus grand côté. Chaque image a sa propre réponse : une image qu'on ne peut pas lire échoue seule. |
| `formats` | liste : `ean13`, `ean8`, `upca`, `upce`, `code128`, `code39`, `code93`, `itf`, `codabar`, `datamatrix`, `pdf417`, `aztec` | Non | Les formats à chercher, parmi `ean13`, `ean8`, `upca`, `upce`, `code128`, `code39`, `code93`, `itf`, `codabar`, `datamatrix`, `pdf417` et `aztec`. Par défaut : les 12. Une liste courte est beaucoup plus rapide, et un seul format environ 10 fois plus vite. Si vous connaissez le type de code, indiquez-le. |
| `effort` | `fast`, `normal`, `thorough` | Non | Le temps que l'outil consacre à chaque image. `fast` : une passe, environ 1 seconde. `normal` : inverse aussi les couleurs, étire, tourne de 90 degrés et agrandit, environ 3 secondes. `thorough` : réduit aussi, agrandit 3 fois et tourne de 15 degrés, environ 10 secondes. Par défaut : `normal`. |
| `all` | `true` ou `false` | Non | `true` pour trouver chaque code de l'image, `false` pour s'arrêter au premier. Par défaut : `true`. |
| `output_path` | texte | Non | Le chemin complet d'un nouveau fichier pour le résultat. Un fichier existant n'est jamais remplacé. |

Vous n'avez pas à écrire ces noms : Claude les remplit à partir de votre phrase. S'il manque une valeur obligatoire, il vous la demande.

## Exemple avec `read_barcode`

Vous demandez : « Lis le code-barres de C:/Documents/etiquette-ean13.png. »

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

L'image contient un seul code EAN-13, 5901234123457, et sa clé de contrôle est juste (`check` vaut `ok`). Les `corners` donnent la place du code dans l'image, en pixels. Les deux avertissements sont toujours donnés : une lecture peut être fausse, et certains formats n'ont pas de clé de contrôle.

## À savoir

- Un code-barres peut être mal lu, surtout sur une image abîmée, floue ou petite. Vérifiez le texte avant de l'utiliser pour un stock, un paiement ou des données de santé. La réponse rappelle cet avertissement.
- Code 39, ITF et Codabar n'ont pas de clé de contrôle : une mauvaise lecture passe donc inaperçue. Comparez leur texte avec l'étiquette.
- `check` vaut `ok` quand la clé de contrôle du code est juste. Il ne peut pas savoir qu'un code a été lu à un mauvais endroit de l'image.
- Seules les images PNG et JPEG sont lues. Un PDF, un GIF ou un WebP doit d'abord être enregistré en PNG ou en JPEG.
- Un QR code n'est pas lu ici : utilisez `read_qr`.
- Les durées valent pour chaque image. Si l'appel manque de temps, la réponse le dit et liste les images non lues : envoyez-les à nouveau, avec `fast` ou une liste de `formats` plus courte.

## Questions fréquentes

### Pourquoi l'outil ne trouve-t-il aucun code-barres dans mon image ?

Le code est peut-être trop petit, flou ou coupé sur les bords. Laissez de la place vide autour, utilisez une photo plus nette, indiquez le format dans `formats` ou essayez `thorough`. La réponse indique quoi essayer.

### Puis-je faire confiance au numéro lu ?

Pour EAN, UPC et Code 128, la clé de contrôle montre que la lecture est très probablement juste. Pour Code 39, ITF et Codabar, il n'y a pas de contrôle de ce genre : vérifiez le numéro vous-même avant de vous y fier.

### L'image est-elle envoyée à un site web ?

Non. L'image est lue par un programme sur votre ordinateur. Seul le texte renvoyé par l'outil entre dans votre conversation avec Claude.

## Outils proches

- [Créer un code-barres en fichier PNG ou SVG](create-barcode-creer-code-barres-png-svg.md) : `create_barcode`
- [Lire ou scanner un QR code depuis une image (PNG ou JPEG)](read-qr-lire-qr-code-image.md) : `read_qr`
- [Créer un QR code en fichier PNG ou SVG](create-qr-creer-qr-code-png-svg.md) : `create_qr`

## Notes de version

### Toolset 2, 21 décembre 2026

- Nouvel outil.

---

Toolset 2.3.0, mis à jour le 21 décembre 2026. [Installer Toolset](../toolset.md#installer-toolset) · [Tous les outils](../toolset.md#liste-complète-des-129-outils)
