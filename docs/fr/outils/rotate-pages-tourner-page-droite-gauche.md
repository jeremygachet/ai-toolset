---
title: "Faire pivoter un PDF et enregistrer la rotation"
description: "Tournez une page ou tout un PDF de 90, 180 ou 270 degrés et gardez la rotation dans un nouveau fichier. Les signets et les liens du document sont conservés."
lang: fr
---

[English](../../tools/rotate-pages-turn-clockwise-degrees-save.md)

# Faire pivoter un PDF et enregistrer la rotation

`rotate_pages` tourne des pages d'un PDF de 90, 180 ou 270 degrés et enregistre le résultat dans un nouveau fichier. La rotation va dans le sens des aiguilles d'une montre et s'ajoute à celle de la page. Par exemple, 180 degrés remet droite une page numérisée la tête en bas.

Outil `rotate_pages` de [Toolset](../toolset.md), famille [Pages de PDF](../toolset.md#pages-de-pdf). Il fonctionne sur votre ordinateur, dans Claude Code.

## Quand utiliser `rotate_pages` ?

- Redresser des pages numérisées couchées ou la tête en bas.
- Afficher un tableau en paysage sans pencher la tête.
- Garder une rotation durablement, alors qu'une visionneuse l'oublie souvent à la fermeture.

## Comment lancer `rotate_pages` dans Claude Code ?

Décrivez votre besoin, et Claude choisit l'outil :

```text
/toolset tourne à droite la page 2 de C:/Documents/contrat.pdf, dans C:/Documents/p2.pdf
/toolset retourne toutes les pages de C:/Documents/versos.pdf de 180 degrés dans C:/Documents/versos-droits.pdf
```

Ou appelez cet outil directement par son nom :

```text
/toolset rotate_pages C:/Documents/contrat.pdf 90 2 C:/Documents/droit.pdf
```

## Quels paramètres donner à `rotate_pages` ?

| Paramètre | Valeur | Obligatoire | Description |
|---|---|---|---|
| `path` | texte | Non | Le chemin complet du PDF de départ. |
| `degrees` | `90`, `180`, `270` | Oui | L'angle, dans le sens des aiguilles d'une montre : `90` vers la droite, `270` vers la gauche, `180` pour un demi-tour. Il s'ajoute à la rotation actuelle. |
| `pages` | texte | Non | Les pages à tourner, comme `"1-3,5"`, `odd` (impaires) ou `even` (paires), chacune nommée une fois. Par défaut : toutes les pages. |
| `output_path` | texte | Non | Le chemin complet du nouveau PDF, dont le nom finit par `.pdf`. Un fichier existant n'est jamais remplacé. Seulement avec `path` : avec `paths`, utilisez `output_folder`. |
| `paths` | liste : texte | Non | À la place de `path` et `output_path` : de 2 à 50 chemins complets de fichiers PDF, chacun transformé en son propre nouveau fichier avec les mêmes réglages. Donnez `path` ou `paths`, pas les deux. Un fichier qui échoue n'arrête pas les autres. |
| `output_folder` | texte | Non | Avec `paths` : le chemin complet d'un dossier qui existe déjà. Chaque nouveau fichier porte le nom de son entrée suivi de `suffix`, et ne remplace jamais un fichier. |
| `suffix` | texte | Non | Avec `paths` : le texte ajouté à chaque nom avant `.pdf`. Par défaut : `-out`. Pour `rapport.pdf` et `-p1`, le nouveau fichier est `rapport-p1.pdf`. |

Vous n'avez pas à écrire ces noms : Claude les remplit à partir de votre phrase. S'il manque une valeur obligatoire, il vous la demande.

## Exemple avec `rotate_pages`

Vous demandez : « Tourne la page 2 du contrat d'un quart de tour à droite. »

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
- Plusieurs fichiers à la fois : donnez `paths` avec `output_folder` et, si vous voulez, `suffix`. Chaque fichier devient un nouveau fichier et a sa propre réponse.

## Questions fréquentes

### Comment tourner un PDF vers la gauche ?

Demandez un quart de tour à gauche : l'outil utilise 270 degrés, car il compte toujours dans le sens des aiguilles d'une montre.

### La rotation baisse-t-elle la qualité des pages ?

Non, les images et le texte ne sont pas recalculés. L'outil change seulement le sens d'affichage enregistré dans la page.

## Outils proches

- [Insérer une page blanche et recomposer un PDF page par page](arrange-pages-composer-inserer-page-blanche.md) : `arrange_pages`
- [Connaître le nombre de pages et le format d'un PDF](page-sizes-nombre-pages-dimensions.md) : `page_sizes`
- [Changer l'ordre des pages d'un PDF ou l'inverser](reorder-pages-changer-ordre-inverser.md) : `reorder_pages`

## Notes de version

### Toolset 2, 21 décembre 2026

- Nouveaux champs `paths`, `output_folder` et `suffix` : plusieurs fichiers PDF en un seul appel, avec les nouveaux fichiers dans un dossier ou nommés avec un suffixe.
- Plus rapide : le fichier PDF est ouvert une seule fois et passé au moteur.

---

Toolset 2.3.0, mis à jour le 21 décembre 2026. [Installer Toolset](../toolset.md#installer-toolset) · [Tous les outils](../toolset.md#liste-complète-des-129-outils)
