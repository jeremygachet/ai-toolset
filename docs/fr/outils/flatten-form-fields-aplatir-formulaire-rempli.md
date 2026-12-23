---
title: "Aplatir un formulaire PDF pour le rendre non modifiable"
description: "Transformez les champs remplis d'un formulaire PDF en contenu fixe de la page : les réponses restent visibles et les champs ne peuvent plus être changés."
lang: fr
---

[English](../../tools/flatten-form-fields-lock-filled-answers-read-only.md)

# Aplatir un formulaire PDF pour le rendre non modifiable

`flatten_form_fields` aplatit un formulaire PDF : la valeur de chaque champ est dessinée sur la page, puis le champ est supprimé. Le résultat se lit comme avant, mais on ne peut plus cliquer dans une case pour changer la réponse. La copie est un nouveau fichier, et le formulaire d'origine reste modifiable.

Outil `flatten_form_fields` de [Toolset](../toolset.md), famille [Pages de PDF](../toolset.md#pages-de-pdf). Il fonctionne sur votre ordinateur, dans Claude Code.

## Quand utiliser `flatten_form_fields` ?

- Envoyer un formulaire rempli sans que les réponses soient changées par mégarde.
- Archiver une inscription ou une demande dans son état final.
- Préparer un formulaire avant de changer son format ou d'en mettre plusieurs pages par feuille.

## Comment lancer `flatten_form_fields` dans Claude Code ?

Décrivez votre besoin, et Claude choisit l'outil :

```text
/toolset fige le formulaire C:/Documents/formulaire.pdf dans C:/Documents/inscription.pdf
/toolset aplatis C:/Documents/formulaire.pdf pour que les réponses ne soient plus modifiables, dans C:/Documents/formulaire-final.pdf
```

Ou appelez cet outil directement par son nom :

```text
/toolset flatten_form_fields C:/Documents/formulaire.pdf C:/Documents/inscription.pdf
```

## Quels paramètres donner à `flatten_form_fields` ?

| Paramètre | Valeur | Obligatoire | Description |
|---|---|---|---|
| `path` | texte | Non | Le chemin complet du formulaire PDF, déjà rempli. |
| `output_path` | texte | Non | Le chemin complet du nouveau PDF, dont le nom finit par `.pdf`. Un fichier existant n'est jamais remplacé. Seulement avec `path` : avec `paths`, utilisez `output_folder`. |
| `paths` | liste : texte | Non | À la place de `path` et `output_path` : de 2 à 50 chemins complets de fichiers PDF, chacun transformé en son propre nouveau fichier avec les mêmes réglages. Donnez `path` ou `paths`, pas les deux. Un fichier qui échoue n'arrête pas les autres. |
| `output_folder` | texte | Non | Avec `paths` : le chemin complet d'un dossier qui existe déjà. Chaque nouveau fichier porte le nom de son entrée suivi de `suffix`, et ne remplace jamais un fichier. |
| `suffix` | texte | Non | Avec `paths` : le texte ajouté à chaque nom avant `.pdf`. Par défaut : `-out`. Pour `rapport.pdf` et `-p1`, le nouveau fichier est `rapport-p1.pdf`. |

Vous n'avez pas à écrire ces noms : Claude les remplit à partir de votre phrase. S'il manque une valeur obligatoire, il vous la demande.

## Exemple avec `flatten_form_fields`

Vous demandez : « Fige ce formulaire pour que personne ne change les réponses. »

Paramètres envoyés :

```json
{
  "path": "C:/Documents/formulaire.pdf",
  "output_path": "C:/Documents/formulaire-fige.pdf"
}
```

Réponse de l'outil :

```json
{
  "operation": "flatten_form_fields",
  "result": {
    "page_count": 1,
    "flattened_field_count": 1,
    "left_out_count": 0
  },
  "outputs": [
    "C:/Documents/formulaire-fige.pdf"
  ],
  "assumptions": [
    "Comments are not flattened: they stay as they are."
  ],
  "warnings": [
    "Signatures in the file are no longer valid."
  ]
}
```

Le formulaire avait un seul champ, rempli avec « Marie Leroy ». Ce nom fait maintenant partie de la page, et aucun champ n'a été laissé de côté.

## À savoir

- Figer n'est pas protéger : un logiciel d'édition peut encore modifier la page elle-même.
- Les champs cachés, les mots de passe et les signatures vides ne sont pas dessinés. L'outil donne leur nom et la raison.
- Les commentaires restent des commentaires. Une signature électronique n'est plus valide dans la copie.
- Plusieurs fichiers à la fois : donnez `paths` avec `output_folder` et, si vous voulez, `suffix`. Chaque fichier devient un nouveau fichier et a sa propre réponse.

## Questions fréquentes

### Comment rendre un formulaire PDF non modifiable ?

Aplatissez-le : les réponses deviennent du contenu fixe et les champs disparaissent. Gardez l'original si vous devez le corriger plus tard, car l'opération ne s'annule pas dans la copie.

### Cet outil peut-il remplir un formulaire PDF ?

Non, il fige seulement les valeurs déjà saisies. Remplissez le formulaire dans votre lecteur PDF, enregistrez-le, puis lancez `flatten_form_fields`.

## Outils proches

- [Lister les signets d'un PDF, ses champs et pièces jointes](show-structure-signets-pieces-jointes-balisage.md) : `show_structure`
- [Convertir un PDF en A4, A5, A3 ou Letter](resize-pages-convertir-format-a4-letter.md) : `resize_pages`
- [Mettre 2, 4, 6 ou 9 pages par feuille dans un PDF](tile-pages-on-sheets-plusieurs-pages-par-feuille.md) : `tile_pages_on_sheets`

## Notes de version

### Toolset 2, 21 décembre 2026

- Nouveaux champs `paths`, `output_folder` et `suffix` : plusieurs fichiers PDF en un seul appel, avec les nouveaux fichiers dans un dossier ou nommés avec un suffixe.
- Plus rapide : le fichier PDF est ouvert une seule fois et passé au moteur.

---

Toolset 2.3.0, mis à jour le 21 décembre 2026. [Installer Toolset](../toolset.md#installer-toolset) · [Tous les outils](../toolset.md#liste-complète-des-129-outils)
