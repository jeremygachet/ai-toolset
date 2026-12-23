---
title: "Créer un code-barres en fichier PNG ou SVG"
description: "Générateur de codes-barres EAN, UPC, Code 128, Code 39, ITF, Data Matrix, PDF417 et Aztec. Jusqu'à 100 fichiers PNG ou SVG d'un coup."
lang: fr
---

[English](../../tools/create-barcode-barcode-generator-png-svg.md)

# Créer un code-barres en fichier PNG ou SVG

`create_barcode` crée des codes-barres en fichiers PNG ou SVG, à partir d'une liste de textes. Il gère 12 formats : EAN-13, EAN-8, UPC-A, UPC-E, Code 128, Code 39, Code 93, ITF, Codabar, Data Matrix, PDF417 et Aztec. Il ajoute la clé de contrôle quand le format en a une, et crée jusqu'à 100 fichiers en une seule demande.

Outil `create_barcode` de [Toolset](../toolset.md), famille [Codes-barres](../toolset.md#codes-barres). Il fonctionne sur votre ordinateur, dans Claude Code.

## Quand utiliser `create_barcode` ?

- Imprimer le code EAN-13 d'un produit à partir de ses 12 premiers chiffres.
- Créer une étiquette Code 128 ou Data Matrix pour chaque référence d'une liste de stock.
- Produire un code PDF417 ou Aztec en SVG, à placer dans un document imprimé à n'importe quelle taille.

## Comment lancer `create_barcode` dans Claude Code ?

Décrivez votre besoin, et Claude choisit l'outil :

```text
/toolset fais un code-barres EAN-13 pour 590123412345 dans C:/Documents
/toolset crée des codes-barres Code 128 pour REF-001 et REF-002 en SVG dans C:/Documents/codes
/toolset fais un Data Matrix pour LOT-2026-12 avec le texte dessous
```

Ou appelez cet outil directement par son nom :

```text
/toolset create_barcode ean13 590123412345 C:/Documents
```

## Quels paramètres donner à `create_barcode` ?

| Paramètre | Valeur | Obligatoire | Description |
|---|---|---|---|
| `format` | `ean13`, `ean8`, `upca`, `upce`, `code128`, `code39`, `code93`, `itf`, `codabar`, `datamatrix`, `pdf417`, `aztec` | Oui | Le type de code-barres : `ean13`, `ean8`, `upca`, `upce`, `code128`, `code39`, `code93`, `itf`, `codabar`, `datamatrix`, `pdf417` ou `aztec`. L'EAN-13, l'EAN-8, l'UPC-A et l'UPC-E reçoivent leur clé de contrôle. |
| `texts` | liste : texte | Oui | Les textes à encoder, de 1 à 100 : un fichier par texte. L'EAN-13 prend 12 chiffres, l'EAN-8 7, l'UPC-A 11 et l'UPC-E 7 (un 0 ou un 1, puis six chiffres). Si vous ajoutez vous-même la clé de contrôle, elle doit être juste. Code 39 et Code 93 : majuscules, chiffres, espace et `- . $ / + %`. Codabar : `A`, `B`, `C` ou `D`, puis des chiffres, puis `A`, `B`, `C` ou `D`. ITF : chiffres seulement, et un 0 est ajouté devant si le nombre de chiffres est impair. |
| `output_dir` | texte | Oui | Le chemin complet d'un dossier qui existe déjà. Les fichiers sont nommés d'après le format, le numéro et le texte, et ne remplacent jamais un fichier. |
| `image` | `png`, `svg` | Non | `png` ou `svg`. Utilisez `svg` pour l'impression, car il reste net à toute taille. Par défaut : `png`. |
| `scale` | nombre entier | Non | Le nombre de pixels de chaque module, c'est-à-dire de la barre la plus fine ou du petit carré, de 1 à 20. Par défaut : 3. |
| `height` | nombre entier | Non | Codes-barres seulement : la hauteur des barres, en modules, de 1 à 500. Par défaut : 50. |
| `include_text` | `true` ou `false` | Non | Codes-barres seulement : `true` pour écrire le texte sous les barres. Par défaut : `false`. |
| `margin` | nombre entier | Non | La marge vide autour du code, en modules, de 0 à 50. Par défaut : 10 pour les codes-barres et 4 pour les autres. Les lecteurs en ont besoin : ne la supprimez pas. |
| `error_correction` | nombre entier | Non | PDF417 : le niveau de 0 à 8, par défaut 2. Aztec : le pourcentage du code qui sert à réparer les erreurs, par défaut 23. Les autres formats n'en ont pas. |
| `size` | texte | Non | Data Matrix seulement : le nombre de modules, par exemple `20x20` ou `8x18`. Par défaut : la plus petite taille qui contient le texte. |

Vous n'avez pas à écrire ces noms : Claude les remplit à partir de votre phrase. S'il manque une valeur obligatoire, il vous la demande.

## Exemple avec `create_barcode`

Vous demandez : « Fais un code-barres EAN-13 pour 590123412345 dans C:/Documents. »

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

L'outil a ajouté le 13e chiffre, 7, si bien que le fichier contient 5901234123457. Le fichier est un PNG de 346 sur 211 pixels, dans le dossier que vous avez indiqué. Les avertissements vous demandent de vérifier le texte avant de l'utiliser pour un stock ou un paiement.

## À savoir

- Les fichiers sont tous créés, ou aucun ne l'est. Si un texte est refusé, aucun fichier n'est écrit.
- Un fichier existant n'est jamais remplacé. Le nom de chaque fichier commence par le format et le numéro du texte.
- Le `text` de la réponse est ce que le code contient réellement : une clé de contrôle ou un 0 en tête peut avoir été ajouté à ce que vous avez indiqué. La réponse le signale.
- Un code-barres peut être mal lu par un scanner. Scannez un exemplaire imprimé avant d'en imprimer un grand nombre, surtout pour un stock, un paiement ou des données de santé.
- Code 39, ITF et Codabar n'ont pas de clé de contrôle : une mauvaise lecture passe donc inaperçue. Comparez ce que le scanner donne avec votre texte.
- Les caractères hors ASCII sont écrits en UTF-8. Un autre lecteur peut les afficher autrement : scannez le code une fois pour vérifier.

## Questions fréquentes

### Dois-je donner la clé de contrôle d'un code EAN-13 ?

Non : indiquez les 12 premiers chiffres, et le 13e est ajouté. Si vous les indiquez tous les 13, le dernier doit être juste, sinon l'outil refuse le texte et donne le bon chiffre.

### Quel format choisir ?

EAN-13 pour les produits vendus en magasin en Europe, UPC-A pour les États-Unis et le Canada, Code 128 pour les étiquettes internes avec lettres et chiffres, et Data Matrix ou PDF417 quand beaucoup de données doivent tenir dans un petit espace.

### PNG ou SVG ?

PNG pour un écran, un document ou une diapositive. SVG pour l'impression, car il reste net à toute taille.

## Outils proches

- [Lire un code-barres dans une image PNG ou JPEG](read-barcode-lire-code-barres-image-png-jpeg.md) : `read_barcode`
- [Créer un QR code en fichier PNG ou SVG](create-qr-creer-qr-code-png-svg.md) : `create_qr`
- [Lire ou scanner un QR code depuis une image (PNG ou JPEG)](read-qr-lire-qr-code-image.md) : `read_qr`

## Notes de version

### Toolset 2.1, 21 décembre 2026

- Plus rapide quand vous donnez du texte au lieu d'un fichier : l'appel tourne maintenant dans le premier processus, en 130 ms environ au lieu de 220 ms.

### Toolset 2, 21 décembre 2026

- Nouvel outil.

---

Toolset 2.3.0, mis à jour le 21 décembre 2026. [Installer Toolset](../toolset.md#installer-toolset) · [Tous les outils](../toolset.md#liste-complète-des-129-outils)
