---
title: "Créer un QR code en fichier PNG ou SVG"
description: "Générateur de QR code pour adresses web, Wi-Fi et tout texte. Crée jusqu'à 100 fichiers PNG ou SVG d'un coup, sur votre ordinateur, avec les bons réglages."
lang: fr
---

[English](../../tools/create-qr-qr-code-generator-png-svg.md)

# Créer un QR code en fichier PNG ou SVG

`create_qr` crée des QR codes en fichiers PNG ou SVG à partir d'une adresse web, d'un accès Wi-Fi ou de n'importe quel texte. Il fonctionne sur votre ordinateur, sans site web. Vous pouvez demander jusqu'à 100 codes à la fois. Par défaut, il choisit la plus petite taille qui garde une bonne correction d'erreur, pour que le code soit facile à scanner.

Outil `create_qr` de [Toolset](../toolset.md), famille [QR codes](../toolset.md#qr-codes). Il fonctionne sur votre ordinateur, dans Claude Code.

## Quand utiliser `create_qr` ?

- Mettre l'adresse de votre site sur un flyer, une carte de visite ou un menu.
- Imprimer un code Wi-Fi que les invités scannent pour rejoindre votre réseau, sans taper le mot de passe.
- Créer un code par produit, salle ou employé, en une seule demande.

## Comment lancer `create_qr` dans Claude Code ?

Décrivez votre besoin, et Claude choisit l'outil :

```text
/toolset fais un QR code pour https://example.com dans C:/Documents/site.png
/toolset crée un qrcode pour mon Wi-Fi invités, en SVG, dans C:/Documents
/toolset crée 20 QR codes, un pour chaque ligne de C:/Documents/produits.csv
```

Ou appelez cet outil directement par son nom :

```text
/toolset create_qr {"codes":[{"text":"https://example.com","output_path":"C:/Documents/site.png"}]}
```

## Quels paramètres donner à `create_qr` ?

| Paramètre | Valeur | Obligatoire | Description |
|---|---|---|---|
| `codes` | liste : `text` texte ; `output_path` texte | Oui | La liste des codes à créer, de 1 à 100. Chacun a un `text` (une adresse web ou un texte libre) et un `output_path` : le chemin complet d'un nouveau fichier `.png` ou `.svg`. Pour le Wi-Fi, écrivez `WIFI:T:WPA;S:nom;P:mot_de_passe;;`, avec une barre oblique inverse devant chaque `\`, `;`, `,`, `:` et `"` du nom ou du mot de passe. |
| `version` | nombre entier | Non | La taille du code, de 1 (21 petits carrés de côté) à 40 (177 petits carrés de côté). Sans cette valeur, la plus petite taille qui contient le texte est utilisée. |
| `error_correction` | `L`, `M`, `Q`, `H` | Non | La part du code qui peut être abîmée sans que la lecture échoue, selon le niveau de correction d'erreur : `L` environ 7 %, `M` 15 %, `Q` 25 %, `H` 30 %. Sans cette valeur, au moins `M` est utilisé quand le texte le permet, et davantage quand cela ne coûte pas de place en plus. |
| `mask` | nombre entier | Non | Le masque posé sur les petits carrés, de 0 à 7. Sans cette valeur, le meilleur est choisi selon les règles de la norme. |
| `module_size` | nombre entier | Non | La taille de chaque petit carré, en pixels. Par défaut : 10. |
| `margin` | nombre entier | Non | La marge vide autour du code, en petits carrés. Par défaut : 4, comme le demande la norme. Une marge plus petite peut rendre le code plus difficile à scanner. |

Vous n'avez pas à écrire ces noms : Claude les remplit à partir de votre phrase. S'il manque une valeur obligatoire, il vous la demande.

## Exemple avec `create_qr`

Vous demandez : « Fais un QR code pour https://example.com sous le nom site.png, et un pour le Wi-Fi invités en wifi.svg, dans C:/Documents. »

Paramètres envoyés :

```json
{
  "codes": [
    {
      "text": "https://example.com",
      "output_path": "C:/Documents/site.png"
    },
    {
      "text": "WIFI:T:WPA;S:Guests;P:welcome2026;;",
      "output_path": "C:/Documents/wifi.svg"
    }
  ]
}
```

Réponse de l'outil :

```json
{
  "operation": "create_qr",
  "result": {
    "count": 2,
    "codes": [
      {
        "version": 2,
        "error_correction": "Q",
        "mask": 0,
        "pixels": 330
      },
      {
        "version": 3,
        "error_correction": "M",
        "mask": 4,
        "pixels": 370
      }
    ]
  },
  "outputs": [
    "C:/Documents/site.png",
    "C:/Documents/wifi.svg"
  ]
}
```

Deux fichiers sont créés dans le dossier : un PNG pour le site et un SVG pour le Wi-Fi. La réponse donne la taille, la correction d'erreur et le masque choisis pour chacun.

## À savoir

- Les fichiers sont tous faits, ou aucun ne l'est. Si un code échoue, aucun fichier n'est écrit.
- Un fichier existant n'est jamais remplacé. Choisissez un nouveau nom de fichier.
- Le texte peut contenir au plus 2 953 octets, avec la correction d'erreur la plus basse. Les lettres accentuées et les emojis prennent plus d'un octet.
- Seul le QR code standard est fabriqué. Les Micro QR et rMQR ne le sont pas.
- Le contenu est figé une fois le code imprimé : c'est un code statique. Il ne peut plus être modifié et ne compte pas les scans.

## Questions fréquentes

### Mon texte est-il envoyé à un site web ?

Non, aucun site de QR code n'est utilisé : le code est calculé sur votre ordinateur. Mais le texte que vous tapez passe par votre conversation avec Claude, comme tout ce que vous écrivez là. Tenez-en compte pour un mot de passe Wi-Fi.

### Puis-je changer l'adresse après avoir imprimé le code ?

Non. L'adresse est écrite dans les carrés eux-mêmes : un code imprimé mène toujours au même endroit. Pour changer la destination plus tard, faites pointer le code vers une adresse qui vous appartient et que vous pouvez rediriger.

### Faut-il choisir PNG ou SVG ?

Prenez le PNG pour un document, une diapositive ou une page web. Prenez le SVG pour l'impression, car il reste net à toute taille.

### Puis-je vérifier que le code fonctionne ?

Oui. Demandez à Claude de lire le fichier que vous venez de créer, avec `read_qr`, puis comparez le texte à celui que vous vouliez. Scannez aussi le code imprimé avec un téléphone avant d'en tirer beaucoup d'exemplaires.

## Outils proches

- [Lire ou scanner un QR code depuis une image (PNG ou JPEG)](read-qr-lire-qr-code-image.md) : `read_qr`
- [Vérifier l'empreinte SHA-256 ou MD5 d'un fichier](checksum-file-verifier-empreinte-sha256-md5.md) : `checksum_file`

---

Toolset 2.3.0, mis à jour le 21 décembre 2026. [Installer Toolset](../toolset.md#installer-toolset) · [Tous les outils](../toolset.md#liste-complète-des-129-outils)
