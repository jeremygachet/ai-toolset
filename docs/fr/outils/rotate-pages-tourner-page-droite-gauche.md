---
title: "Faire pivoter un PDF et enregistrer la rotation"
description: "Tourne une page ou tout un PDF de 90, 180 ou 270 degrés et garde la rotation dans un nouveau fichier. Les signets et les liens du document sont conservés."
lang: fr
---

[English](../../tools/rotate-pages-turn-clockwise-degrees-save.md)

# Faire pivoter un PDF et enregistrer la rotation

`rotate_pages` tourne des pages d'un PDF de 90, 180 ou 270 degrés et enregistre le résultat dans un nouveau fichier. La rotation va dans le sens des aiguilles d'une montre et s'ajoute à celle de la page. Par exemple, 180 degrés remet droite une page numérisée la tête en bas.

Outil `rotate_pages` de [Toolset](../toolset.md), famille [Pages de PDF](../toolset.md#pages-de-pdf). Il fonctionne sur ton ordinateur, dans Claude Code.

## Quand utiliser `rotate_pages` ?

- Redresser des pages numérisées couchées ou la tête en bas.
- Afficher un tableau en paysage sans pencher la tête.
- Garder une rotation pour de bon, alors qu'une visionneuse l'oublie souvent à la fermeture.

## Comment lancer `rotate_pages` dans Claude Code ?

Décris ce que tu veux, et Claude choisit l'outil :

```text
/toolset tourne à droite la page 2 de C:/Documents/contrat.pdf, dans C:/Documents/p2.pdf
/toolset retourne toutes les pages de C:/Documents/versos.pdf de 180 degrés dans C:/Documents/versos-droits.pdf
```

Ou appelle cet outil directement par son nom :

```text
/toolset rotate_pages C:/Documents/contrat.pdf 90 2 C:/Documents/droit.pdf
```

## Quels paramètres donner à `rotate_pages` ?

| Paramètre | Valeur | Obligatoire | Description |
|---|---|---|---|
| `path` | texte | Non | Le chemin complet du PDF de départ. |
| `degrees` | `90`, `180`, `270` | Oui | L'angle, dans le sens des aiguilles d'une montre : `90` vers la droite, `270` vers la gauche, `180` pour un demi-tour. Il s'ajoute à la rotation actuelle. |
| `pages` | texte | Non | Les pages à tourner, comme `"1-3,5"`, `odd` (impaires) ou `even` (paires), chacune nommée une fois. Par défaut : toutes les pages. |
| `output_path` | texte | Non | Le chemin complet du nouveau PDF, dont le nom finit par `.pdf`. Un fichier existant n'est jamais remplacé. |
| `paths` | liste : texte | Non | Instead of `path` and `output_path`: from 2 to 50 full paths of PDF files, each made into its own new file with the same settings. Give `path` or `paths`, not both. A file that fails does not stop the others. |
| `output_folder` | texte | Non | With `paths`: the full path of a folder that already exists. Each new file has the name of its input plus `suffix`, and never replaces a file. |
| `suffix` | texte | Non | With `paths`: the text added to each name before `.pdf`. Default: `-out`. For `rapport.pdf` and `-p1`, the new file is `rapport-p1.pdf`. |

Tu n'as pas à écrire ces noms : Claude les remplit à partir de ta phrase. S'il manque une valeur obligatoire, il te la demande.

## Exemple avec `rotate_pages`

Tu demandes : « Tourne la page 2 du contrat d'un quart de tour à droite. »

Paramètres envoyés :

```json
{
  "path": "C:/Documents/contrat.pdf",
  "degrees": 90,
  "pages": "2",
  "output_path": "C:/Documents/contrat-page-2-tournee.pdf"
}
```

Réponse de l'outil :

```json
{
  "operation": "rotate_pages",
  "result": {
    "page_count": 6,
    "rotated_pages": "2"
  },
  "outputs": [
    "C:/Documents/contrat-page-2-tournee.pdf"
  ],
  "assumptions": [
    "Pages turn clockwise from the way they are shown now."
  ],
  "warnings": [
    "Signatures in the file are no longer valid."
  ]
}
```

Seule la page 2 a tourné. Les 5 autres pages gardent leur sens.

## À savoir

- Seuls les quarts de tour sont possibles : l'outil ne redresse pas une page penchée de quelques degrés.
- Sans numéro de page, tout le document tourne, et la réponse le rappelle.
- La signature électronique d'un fichier signé n'est plus valide dans la copie.

## Questions fréquentes

### Comment tourner un PDF vers la gauche ?

Demande un quart de tour à gauche : l'outil utilise 270 degrés, car il compte toujours dans le sens des aiguilles d'une montre.

### La rotation baisse-t-elle la qualité des pages ?

Non, les images et le texte ne sont pas recalculés. L'outil change seulement le sens d'affichage enregistré dans la page.

## Outils proches

- [Insérer une page blanche et recomposer un PDF page par page](arrange-pages-composer-inserer-page-blanche.md) : `arrange_pages`
- [Connaître le nombre de pages et le format d'un PDF](page-sizes-nombre-pages-dimensions.md) : `page_sizes`
- [Changer l'ordre des pages d'un PDF ou l'inverser](reorder-pages-changer-ordre-inverser.md) : `reorder_pages`

---

Toolset 0.1.0, mis à jour le 20 décembre 2026. [Installer Toolset](../toolset.md#installer-toolset) · [Tous les outils](../toolset.md#liste-complète-des-128-outils)
