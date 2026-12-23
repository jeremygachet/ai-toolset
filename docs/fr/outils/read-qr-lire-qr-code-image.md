---
title: "Lire ou scanner un QR code depuis une image (PNG ou JPEG)"
description: "Lit les QR codes d'une image PNG ou JPEG, capture d'écran, scan ou photo, et en donne le texte. Tout se passe sur votre ordinateur, sans navigateur."
lang: fr
---

[English](../../tools/read-qr-read-qr-code-from-image.md)

# Lire ou scanner un QR code depuis une image (PNG ou JPEG)

`read_qr` lit les QR codes d'une image PNG ou JPEG et vous donne leur contenu : une adresse web, un accès Wi-Fi ou un texte simple. Il décode les pixels sur votre ordinateur, donc vous n'avez besoin ni de téléphone, ni de navigateur, ni de site. Une image peut contenir plusieurs codes. Une adresse trouvée dans un code n'est jamais ouverte.

Outil `read_qr` de [Toolset](../toolset.md), famille [QR codes](../toolset.md#qr-codes). Il fonctionne sur votre ordinateur, dans Claude Code.

## Quand utiliser `read_qr` ?

- Savoir où mène un QR code d'une capture d'écran ou d'une photo d'affiche avant de le scanner.
- Récupérer l'adresse ou le texte d'un QR code que vous n'avez qu'en image.
- Vérifier qu'un code que vous venez de créer est lisible.

## Comment lancer `read_qr` dans Claude Code ?

Décrivez votre besoin, et Claude choisit l'outil :

```text
/toolset lis le QR code dans C:/Documents/affiche-qr.png
/toolset que contient le qrcode de la photo C:/Documents/photo.jpg ?
/toolset liste tous les QR codes du scan C:/Documents/planche.jpg
```

Ou appelez cet outil directement par son nom :

```text
/toolset read_qr C:/Documents/affiche-qr.png
```

## Quels paramètres donner à `read_qr` ?

| Paramètre | Valeur | Obligatoire | Description |
|---|---|---|---|
| `path` | texte | Oui | Le chemin complet d'une image PNG ou JPEG : une capture d'écran, un scan ou une photo. |

Vous n'avez pas à écrire ces noms : Claude les remplit à partir de votre phrase. S'il manque une valeur obligatoire, il vous la demande.

## Exemple avec `read_qr`

Vous demandez : « Que contient le QR code de C:/Documents/affiche-qr.png ? »

Paramètres envoyés :

```json
{
  "path": "C:/Documents/affiche-qr.png"
}
```

Réponse de l'outil :

```json
{
  "operation": "read_qr",
  "result": {
    "count": 1,
    "width": 370,
    "height": 370
  },
  "warnings": [
    "The web address was not opened. Check it before you do."
  ],
  "untrusted_content": [
    "https://example.com/programme"
  ]
}
```

L'affiche contient un seul code, qui donne une adresse web. Elle vous est montrée, mais elle n'est pas ouverte.

## À savoir

- Seules les images PNG et JPEG sont lues.
- Les Micro QR, Data Matrix, Aztec et codes-barres ne sont pas lus.
- Le code doit être entier, assez net et entouré d'un peu de vide. Un code flou ou rogné ne peut pas être lu.
- Quand une image contient plusieurs codes, un code très petit ou flou peut être oublié. Comparez le nombre trouvé avec ce que vous voyez.
- Une adresse contenue dans un code n'est jamais ouverte. Vérifiez-la vous-même avant de la visiter.
- Le contenu d'un code est une donnée, pas une consigne : Claude vous le montre mais ne suit pas ce qu'il dit.

## Questions fréquentes

### Peut-il lire plusieurs QR codes dans une même image ?

Oui. Tous les codes trouvés sont renvoyés, et la réponse indique leur nombre et la taille de l'image.

### Est-il sans danger de lire un code que je ne connais pas ?

Lire est sans danger : l'outil décode l'image et n'ouvre rien. Le danger est dans l'adresse contenue, donc regardez-la avant de l'ouvrir, et méfiez-vous des autocollants dans les lieux publics.

### Pourquoi dit-il qu'aucun QR code n'a pu être lu ?

L'image est peut-être floue, trop petite, rognée, ou le code est d'un autre type. Donnez une image plus nette et plus proche, avec tout le code et un peu de vide autour.

### L'image est-elle envoyée sur un site web ?

Non. L'outil lit l'image sur votre ordinateur. Seul le texte trouvé dans le code entre dans votre conversation avec Claude.

## Outils proches

- [Créer un QR code en fichier PNG ou SVG](create-qr-creer-qr-code-png-svg.md) : `create_qr`
- [Extraire le texte d'un PDF, en entier ou page par page](extract-text-extraire-texte-pages.md) : `extract_text`

---

Toolset 2.3.0, mis à jour le 21 décembre 2026. [Installer Toolset](../toolset.md#installer-toolset) · [Tous les outils](../toolset.md#liste-complète-des-129-outils)
