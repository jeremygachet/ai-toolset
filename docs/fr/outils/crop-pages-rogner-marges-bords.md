---
title: "Rogner un PDF : couper les bords des pages en mm"
description: "Coupez les bords d'un PDF en millimètres, en pouces ou en points, sur toutes les pages ou quelques-unes, et lisez la nouvelle taille des pages dans la réponse."
lang: fr
---

[English](../../tools/crop-pages-trim-edges-remove-borders.md)

# Rogner un PDF : couper les bords des pages en mm

`crop_pages` rogne les bords des pages d'un PDF, avec une mesure pour chaque côté : haut, droite, bas et gauche. Retirer 10 mm de chaque côté d'une page A4 donne une page de 190 × 277 mm. La partie coupée est masquée, mais elle reste dans le fichier.

Outil `crop_pages` de [Toolset](../toolset.md), famille [Pages de PDF](../toolset.md#pages-de-pdf). Il fonctionne sur votre ordinateur, dans Claude Code.

## Quand utiliser `crop_pages` ?

- Réduire de grandes marges blanches pour lire plus confortablement sur une tablette.
- Cacher un bord noir laissé par un scanner.
- Enlever des traits de coupe avant un affichage à l'écran.

## Comment lancer `crop_pages` dans Claude Code ?

Décrivez votre besoin, et Claude choisit l'outil :

```text
/toolset rogne de 10 mm chaque bord de C:/Documents/contrat.pdf dans C:/Documents/net.pdf
/toolset coupe 2 cm en haut de la page 1 de C:/Documents/rapport.pdf et rien ailleurs, dans C:/Documents/rapport-rogne.pdf
```

Ou appelez cet outil directement par son nom :

```text
/toolset crop_pages C:/Documents/contrat.pdf 10 10 10 10 mm C:/Documents/net.pdf
```

## Quels paramètres donner à `crop_pages` ?

| Paramètre | Valeur | Obligatoire | Description |
|---|---|---|---|
| `path` | texte | Non | Le chemin complet du PDF de départ. |
| `top` | nombre | Oui | La hauteur à couper en haut de la page, telle qu'elle s'affiche. `0` pour ne rien couper. |
| `right` | nombre | Oui | La largeur à couper à droite. |
| `bottom` | nombre | Oui | La hauteur à couper en bas. |
| `left` | nombre | Oui | La largeur à couper à gauche. |
| `unit` | `pt`, `mm`, `in` | Oui | L'unité des quatre mesures : `mm`, `in` (pouce, 25,4 mm) ou `pt` (point, 1/72 de pouce). |
| `pages` | texte | Non | Les pages à rogner, comme `"1-3,5"`, `odd` (impaires) ou `even` (paires), chacune nommée une fois. Par défaut : toutes les pages. |
| `keep_page_box` | `true` ou `false` | Non | `true` réduit seulement la zone visible et garde la taille d'origine enregistrée dans la page. Par défaut : `false`, les deux rétrécissent. |
| `output_path` | texte | Non | Le chemin complet du nouveau PDF, dont le nom finit par `.pdf`. Un fichier existant n'est jamais remplacé. Seulement avec `path` : avec `paths`, utilisez `output_folder`. |
| `paths` | liste : texte | Non | À la place de `path` et `output_path` : de 2 à 50 chemins complets de fichiers PDF, chacun transformé en son propre nouveau fichier avec les mêmes réglages. Donnez `path` ou `paths`, pas les deux. Un fichier qui échoue n'arrête pas les autres. |
| `output_folder` | texte | Non | Avec `paths` : le chemin complet d'un dossier qui existe déjà. Chaque nouveau fichier porte le nom de son entrée suivi de `suffix`, et ne remplace jamais un fichier. |
| `suffix` | texte | Non | Avec `paths` : le texte ajouté à chaque nom avant `.pdf`. Par défaut : `-out`. Pour `rapport.pdf` et `-p1`, le nouveau fichier est `rapport-p1.pdf`. |

Vous n'avez pas à écrire ces noms : Claude les remplit à partir de votre phrase. S'il manque une valeur obligatoire, il vous la demande.

## Exemple avec `crop_pages`

Vous demandez : « Rogne 10 mm de chaque côté du contrat. »

Paramètres envoyés :

```json
{
  "path": "C:/Documents/contrat.pdf",
  "top": 10,
  "right": 10,
  "bottom": 10,
  "left": 10,
  "unit": "mm",
  "output_path": "C:/Documents/contrat-rogne.pdf"
}
```

Réponse de l'outil :

```json
{
  "operation": "crop_pages",
  "result": {
    "page_count": 6,
    "cropped_pages": "1-6",
    "page_sizes": [
      {
        "pages": "1-6",
        "size": "190 x 277 mm"
      }
    ]
  },
  "outputs": [
    "C:/Documents/contrat-rogne.pdf"
  ],
  "assumptions": [
    "Every page changes, because pages was not given.",
    "Top, right, bottom and left are those of the page as it is shown."
  ],
  "warnings": [
    "What is cut off is hidden, not removed: it stays in the file. Do not crop to hide confidential content.",
    "Signatures in the file are no longer valid."
  ]
}
```

Les 6 pages passent de 210 × 297 mm à 190 × 277 mm. Le texte garde sa taille.

## À savoir

- Ce qui est coupé est seulement masqué. Ne rognez jamais une page pour cacher une information confidentielle : elle peut être retrouvée.
- L'outil ne cherche pas les marges tout seul : vous donnez la mesure de chaque côté.
- La signature électronique d'un fichier signé n'est plus valide dans la copie.
- Plusieurs fichiers à la fois : donnez `paths` avec `output_folder` et, si vous voulez, `suffix`. Chaque fichier devient un nouveau fichier et a sa propre réponse.

## Questions fréquentes

### Rogner un PDF réduit-il son poids ?

Non, car le contenu masqué reste dans le fichier. Pour savoir ce qui pèse dans un document, utilisez `analyze_file_size`.

### Quelle est la différence entre rogner et redimensionner un PDF ?

Rogner coupe les bords et garde la taille du texte. Redimensionner change le format de la page et met tout son contenu à l'échelle : c'est le rôle de `resize_pages`.

## Outils proches

- [Ajouter des marges à un PDF, par exemple pour la reliure](add-margins-ajouter-marge-reliure.md) : `add_margins`
- [Convertir un PDF en A4, A5, A3 ou Letter](resize-pages-convertir-format-a4-letter.md) : `resize_pages`
- [Connaître le nombre de pages et le format d'un PDF](page-sizes-nombre-pages-dimensions.md) : `page_sizes`

## Notes de version

### Toolset 2, 21 décembre 2026

- Nouveaux champs `paths`, `output_folder` et `suffix` : plusieurs fichiers PDF en un seul appel, avec les nouveaux fichiers dans un dossier ou nommés avec un suffixe.
- Plus rapide : le fichier PDF est ouvert une seule fois et passé au moteur.

---

Toolset 2.3.0, mis à jour le 21 décembre 2026. [Installer Toolset](../toolset.md#installer-toolset) · [Tous les outils](../toolset.md#liste-complète-des-129-outils)
