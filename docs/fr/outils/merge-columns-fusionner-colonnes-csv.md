---
title: "Fusionner des colonnes CSV : nom et prénom, adresse, date"
description: "Réunissez deux colonnes ou plus d'un CSV dans une nouvelle, avec le séparateur de votre choix : nom complet, adresse sur une ligne, date AAAA-MM-JJ."
lang: fr
---

[English](../../tools/merge-columns-join-fields-full-name-date.md)

# Fusionner des colonnes CSV : nom et prénom, adresse, date

`merge_columns` réunit plusieurs colonnes d'un fichier CSV dans une nouvelle colonne, dans l'ordre choisi et avec le texte de liaison voulu. Par exemple, Prénom « Élodie » et Nom « Martin » donnent « Élodie Martin ». Si une des cellules est vide, l'outil ne laisse pas de séparateur en trop, sauf si vous le demandez.

Outil `merge_columns` de [Toolset](../toolset.md), famille [Tableaux CSV](../toolset.md#tableaux-csv). Il fonctionne sur votre ordinateur, dans Claude Code.

## Quand utiliser `merge_columns` ?

- Créer un nom complet à partir du prénom et du nom pour un publipostage.
- Composer une adresse sur une seule ligne avec la rue, le code postal et la ville.
- Former une date AAAA-MM-JJ à partir de trois colonnes, pour pouvoir la trier.
- Construire un identifiant unique avec un code client et un numéro de commande.

## Comment lancer `merge_columns` dans Claude Code ?

Décrivez votre besoin, et Claude choisit l'outil :

```text
/toolset réunis Client et Ville en Libellé, avec un tiret, dans C:/Documents/ventes.csv
/toolset fusionne Facture et Date avec un tiret dans la colonne Clé de C:/Documents/factures-dates-francaises.csv
```

Ou appelez cet outil directement par son nom :

```text
/toolset merge_columns C:/Documents/ventes.csv semicolon Client,Ville " - " Libellé
```

## Quels paramètres donner à `merge_columns` ?

| Paramètre | Valeur | Obligatoire | Description |
|---|---|---|---|
| `text` | texte | L'un des deux | Le contenu lui-même, s'il est court. Donnez `text` ou `path`, pas les deux. |
| `path` | texte | L'un des deux | Le chemin complet du fichier à lire, à la place de `text`. |
| `encoding` | `utf-8`, `utf-16le`, `utf-16be`, `windows-1252` | Non | L'encodage du fichier, seulement avec `path`. Par défaut : `utf-8`. |
| `delimiter` | `comma`, `semicolon`, `tab`, `pipe`, `colon`, `space`, `auto` | Oui | Le séparateur des cellules du fichier. La première ligne est toujours lue comme celle des titres. |
| `columns` | liste : texte | Oui | Au moins deux colonnes à réunir, dans l'ordre voulu, avec leur nom exact. Une colonne ne peut pas être donnée deux fois. |
| `separator` | texte | Oui | Le texte placé entre les valeurs : un espace, un tiret, une virgule suivie d'un espace. Il peut être vide pour les coller. |
| `new_column` | texte | Oui | Le nom de la nouvelle colonne, ajoutée à la fin du tableau. Il doit être différent des noms existants. |
| `drop_originals` | `true` ou `false` | Non | `true` pour retirer les colonnes d'origine. Par défaut : `false`, elles restent. |
| `skip_empty` | `true` ou `false` | Non | `true` pour ignorer les cellules vides et leur séparateur. Avec `false`, « Ada » et une cellule vide donnent « Ada- » si le séparateur est un tiret. Par défaut : `true`. |
| `output_path` | texte | Non | Le chemin complet d'un nouveau fichier pour le résultat. Un fichier existant n'est jamais remplacé. |

Vous n'avez pas à écrire ces noms : Claude les remplit à partir de votre phrase. S'il manque une valeur obligatoire, il vous la demande.

## Exemple avec `merge_columns`

Vous demandez : « Crée une colonne Nom complet à partir de Prénom et Nom, et retire les deux colonnes : » suivi d'un petit tableau collé.

Paramètres envoyés :

```json
{
  "text": "Prénom;Nom;Ville\nÉlodie;Martin;Nantes\nKarim;;Lille",
  "delimiter": "semicolon",
  "columns": [
    "Prénom",
    "Nom"
  ],
  "separator": " ",
  "new_column": "Nom complet",
  "drop_originals": true
}
```

Réponse de l'outil :

```json
{
  "operation": "merge_columns",
  "result": {
    "rows": 2,
    "columns": 2
  },
  "assumptions": [
    "The first record was read as the column names.",
    "Empty values are left out together with their separator.",
    "A file saved with output_path is UTF-8 without BOM. In Excel, import it as \"65001: Unicode (UTF-8)\", or accents will be wrong."
  ],
  "untrusted_content": "Ville;Nom complet\nNantes;Élodie Martin\nLille;Karim"
}
```

La colonne « Nom complet » remplace Prénom et Nom. Karim n'a pas de nom de famille : son prénom reste seul, sans espace à la fin.

## À savoir

- Les valeurs sont réunies telles quelles. Le jour 3 ne devient pas 03 : pour une date AAAA-MM-JJ, le mois et le jour doivent déjà avoir deux chiffres.
- L'outil réunit des colonnes d'un même fichier. Il ne rapproche pas deux fichiers CSV différents.
- Si la nouvelle colonne contient le séparateur du fichier, elle est mise entre guillemets : c'est normal et les tableurs la lisent bien.

## Questions fréquentes

### Comment réunir le prénom et le nom dans un fichier CSV ?

Donnez les deux colonnes dans l'ordre voulu, un espace comme séparateur et le nom de la nouvelle colonne. Pour obtenir « Martin, Élodie », inversez l'ordre et utilisez une virgule suivie d'un espace.

### Comment transformer des colonnes jour, mois et année en date triable ?

Réunissez-les dans l'ordre année, mois, jour avec un tiret. 2026, 02 et 03 donnent 2026-02-03, un format que `sort_filter` trie comme une date.

## Outils proches

- [Séparer une colonne CSV en plusieurs : nom, date, référence](split-column-separer-colonne-csv.md) : `split_column`
- [Trier et filtrer un fichier CSV par colonne](sort-filter-trier-filtrer-lignes-csv.md) : `sort_filter`
- [Nettoyer un fichier CSV : espaces en trop, lignes vides, N/A](clean-cells-nettoyer-espaces-lignes-vides.md) : `clean_cells`

## Notes de version

### Toolset 2.1, 21 décembre 2026

- Plus rapide quand vous donnez du texte au lieu d'un fichier : l'appel tourne maintenant dans le premier processus, en 130 ms environ au lieu de 220 ms.

---

Toolset 2.3.0, mis à jour le 21 décembre 2026. [Installer Toolset](../toolset.md#installer-toolset) · [Tous les outils](../toolset.md#liste-complète-des-129-outils)
