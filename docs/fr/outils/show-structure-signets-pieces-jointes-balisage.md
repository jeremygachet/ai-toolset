---
title: "Lister les signets d'un PDF, ses champs et pièces jointes"
description: "Affichez les titres des signets d'un PDF, comptez ses champs de formulaire et vérifiez s'il est balisé pour l'accessibilité ou s'il contient des pièces jointes."
lang: fr
---

[English](../../tools/show-structure-pdf-bookmarks-attachments-tags.md)

# Lister les signets d'un PDF, ses champs et pièces jointes

`show_structure` décrit ce qu'un PDF contient en plus de ses pages : signets, champs de formulaire, balisage et pièces jointes. Pour un rapport de 4 pages, il donne par exemple trois signets principaux, « Résumé », « Ventes » et « Conclusion », et signale un fichier joint. Il ne modifie rien.

Outil `show_structure` de [Toolset](../toolset.md), famille [Lire un PDF](../toolset.md#lire-un-pdf). Il fonctionne sur votre ordinateur, dans Claude Code.

## Quand utiliser `show_structure` ?

- Lire le plan d'un long document par ses signets.
- Savoir si un PDF est un formulaire à remplir ou une simple page imprimée.
- Vérifier ce qu'une fusion ou un découpage ferait perdre.

## Comment lancer `show_structure` dans Claude Code ?

Décrivez votre besoin, et Claude choisit l'outil :

```text
/toolset quels sont les signets de C:/Documents/rapport.pdf ?
/toolset combien de champs à remplir dans C:/Documents/formulaire.pdf ?
```

Ou appelez cet outil directement par son nom :

```text
/toolset show_structure C:/Documents/rapport.pdf
```

## Quels paramètres donner à `show_structure` ?

| Paramètre | Valeur | Obligatoire | Description |
|---|---|---|---|
| `path` | texte | Oui | Le chemin complet du PDF. |
| `output_path` | texte | Non | Le chemin complet d'un nouveau fichier pour le résultat. Un fichier existant n'est jamais remplacé. |

Vous n'avez pas à écrire ces noms : Claude les remplit à partir de votre phrase. S'il manque une valeur obligatoire, il vous la demande.

## Exemple avec `show_structure`

Vous demandez : « Ce rapport a-t-il un sommaire et des fichiers joints ? »

Paramètres envoyés :

```json
{
  "path": "C:/Documents/rapport.pdf"
}
```

Réponse de l'outil :

```json
{
  "operation": "show_structure",
  "result": {
    "page_count": 4,
    "top_level_bookmark_count": 3,
    "lower_bookmark_count": 1,
    "form_field_count": 0,
    "is_tagged": false,
    "has_attached_files": true
  },
  "assumptions": [
    "Only the titles of top-level bookmarks are given; those below them are counted."
  ],
  "untrusted_content": {
    "bookmarks": [
      "Résumé",
      "Ventes",
      "Conclusion"
    ]
  }
}
```

Oui : il a trois signets principaux, un signet de niveau inférieur et au moins un fichier joint. Il n'a pas de champ à remplir et n'est pas balisé.

## À savoir

- Seuls les titres des signets principaux sont donnés. Ceux des niveaux inférieurs sont comptés.
- `is_tagged` indique que le fichier se déclare balisé, pas que son balisage est bon. Ce n'est pas un contrôle d'accessibilité.
- L'outil dit s'il y a des pièces jointes, sans les nommer. Leur liste est dans `inspect_all`.

## Questions fréquentes

### Qu'est-ce qu'un PDF balisé ?

C'est un PDF qui décrit le rôle de ses contenus : titres, paragraphes, listes, images. Un lecteur d'écran s'en sert pour lire le document dans le bon ordre.

### Comment savoir si un PDF contient une pièce jointe ?

Regardez `has_attached_files` : `true` veut dire qu'au moins un fichier est joint au document. C'est par exemple le cas d'une facture Factur-X, qui contient un fichier XML.

## Outils proches

- [Lire les métadonnées d'un PDF : auteur, dates, polices, poids](inspect-all-metadonnees-proprietes-completes.md) : `inspect_all`
- [Aplatir un formulaire PDF pour le rendre non modifiable](flatten-form-fields-aplatir-formulaire-rempli.md) : `flatten_form_fields`
- [Extraire le texte d'un PDF, en entier ou page par page](extract-text-extraire-texte-pages.md) : `extract_text`

---

Toolset 2.3.0, mis à jour le 21 décembre 2026. [Installer Toolset](../toolset.md#installer-toolset) · [Tous les outils](../toolset.md#liste-complète-des-129-outils)
