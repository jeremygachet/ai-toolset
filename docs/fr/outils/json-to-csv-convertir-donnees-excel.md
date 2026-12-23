---
title: "Convertir un JSON imbriqué en CSV pour Excel"
description: "Transformez un JSON, par exemple la réponse d'une API, en tableau CSV. Les objets imbriqués deviennent des colonnes comme client.nom et client.ville."
lang: fr
---

[English](../../tools/json-to-csv-api-data-spreadsheet-excel.md)

# Convertir un JSON imbriqué en CSV pour Excel

`json_to_csv` convertit une liste d'objets JSON en tableau CSV : une ligne par objet, une colonne par champ. Les objets imbriqués sont aplatis, donc `{"client":{"nom":"Durand"}}` donne une colonne `client.nom`. Une liste simple comme « stylo », « cahier » tient dans une seule cellule : `stylo; cahier`.

Outil `json_to_csv` de [Toolset](../toolset.md), famille [Tableaux CSV](../toolset.md#tableaux-csv). Il fonctionne sur votre ordinateur, dans Claude Code.

## Quand utiliser `json_to_csv` ?

- Ouvrir dans un tableur la réponse d'une API ou l'export d'une application.
- Transmettre des données à une personne qui travaille avec Excel.
- Préparer un fichier d'import pour un logiciel qui n'accepte que le CSV.

## Comment lancer `json_to_csv` dans Claude Code ?

Décrivez votre besoin, et Claude choisit l'outil :

```text
/toolset convertis C:/Documents/commandes.json en CSV pour Excel français
/toolset convertis C:/Documents/commandes.json en CSV à virgules dans C:/Documents/commandes.csv
```

Ou appelez cet outil directement par son nom :

```text
/toolset json_to_csv C:/Documents/commandes.json semicolon
```

## Quels paramètres donner à `json_to_csv` ?

| Paramètre | Valeur | Obligatoire | Description |
|---|---|---|---|
| `text` | texte | L'un des deux | Le contenu lui-même, s'il est court. Donnez `text` ou `path`, pas les deux. |
| `path` | texte | L'un des deux | Le chemin complet du fichier à lire, à la place de `text`. |
| `encoding` | `utf-8`, `utf-16le`, `utf-16be`, `windows-1252` | Non | L'encodage du fichier, seulement avec `path`. Par défaut : `utf-8`. |
| `to_delimiter` | `comma`, `semicolon`, `tab`, `pipe`, `colon`, `space` | Oui | Le séparateur du CSV créé. Choisissez `semicolon` pour Excel en français, `comma` pour la plupart des services en ligne, `tab` pour un TSV. |
| `flatten_nested` | `true` ou `false` | Non | `true` pour donner une colonne à chaque champ imbriqué. Avec `false`, l'objet entier est écrit en JSON dans une cellule. Par défaut : `true`. |
| `key_separator` | texte | Non | Le texte placé entre les noms d'un champ imbriqué, comme le point de `client.nom`. Seulement avec `flatten_nested`. Par défaut : `.`. |
| `array_mode` | `join`, `json` | Non | L'écriture des listes simples : `join` les réunit avec « ; », `json` les garde en JSON. Seulement avec `flatten_nested`. Par défaut : `join`. |
| `include_header` | `true` ou `false` | Non | `false` pour ne pas écrire la ligne des titres. Par défaut : `true`. |
| `output_path` | texte | Non | Le chemin complet d'un nouveau fichier pour le résultat. Un fichier existant n'est jamais remplacé. |

Vous n'avez pas à écrire ces noms : Claude les remplit à partir de votre phrase. S'il manque une valeur obligatoire, il vous la demande.

## Exemple avec `json_to_csv`

Vous demandez : « Convertis C:/Documents/commandes.json en CSV pour Excel français. »

Paramètres envoyés :

```json
{
  "path": "C:/Documents/commandes.json",
  "to_delimiter": "semicolon"
}
```

Réponse de l'outil :

```json
{
  "operation": "json_to_csv",
  "result": {
    "rows": 2,
    "columns": 5
  },
  "assumptions": [
    "Nested fields become columns such as user.name. Lists of simple values are joined with \"; \".",
    "Decimal numbers keep their point; French Excel expects a comma.",
    "A file saved with output_path is UTF-8 without BOM. In Excel, import it as \"65001: Unicode (UTF-8)\", or accents will be wrong."
  ],
  "untrusted_content": "id;client.nom;client.ville;articles;total\n1;Durand;Lyon;\"stylo; cahier\";12.5\n2;Lefèvre;Orléans;classeur;8"
}
```

Les 2 commandes donnent 2 lignes et 5 colonnes, dont `client.nom` et `client.ville`. Les deux articles de la première commande sont réunis dans une cellule entre guillemets.

## À savoir

- Les nombres gardent leur point décimal (12.5). Un Excel français attend une virgule : réglez le séparateur décimal pendant l'import, sinon ces valeurs peuvent être mal lues.
- Une liste d'objets placée dans un champ, comme les lignes d'une facture, reste en JSON dans une seule cellule. L'outil ne crée pas une ligne par élément.
- `null`, un champ absent et une liste vide donnent tous une cellule vide : la différence est perdue dans le CSV.
- Le fichier enregistré est en UTF-8 sans marque de début. Importez-le en UTF-8 dans Excel pour garder les accents.

## Questions fréquentes

### Comment ouvrir un fichier JSON dans Excel ?

Convertissez-le en CSV avec le point-virgule comme séparateur, puis importez le résultat dans Excel en choisissant l'encodage UTF-8. Les objets imbriqués deviennent des colonnes ordinaires.

### Que devient un JSON dont la liste est placée sous un nom, comme « data » ?

L'outil trouve la liste et crée une ligne par élément. Il prévient que ce nom n'apparaît pas dans le CSV, et liste les autres champs laissés de côté, comme un total.

## Outils proches

- [Convertir un CSV en JSON sans perdre les zéros des codes](csv-to-json-convertir-tableau-objets.md) : `csv_to_json`
- [Aplatir un JSON imbriqué en clés séparées par des points](flatten-json-aplatir-objet-imbrique.md) : `flatten_json`
- [Extraire des données d'un JSON avec JSONPath](query-path-extraire-donnees-jsonpath.md) : `query_path`

## Notes de version

### Toolset 2.1, 21 décembre 2026

- Plus rapide quand vous donnez du texte au lieu d'un fichier : l'appel tourne maintenant dans le premier processus, en 130 ms environ au lieu de 220 ms.

---

Toolset 2.3.0, mis à jour le 21 décembre 2026. [Installer Toolset](../toolset.md#installer-toolset) · [Tous les outils](../toolset.md#liste-complète-des-129-outils)
