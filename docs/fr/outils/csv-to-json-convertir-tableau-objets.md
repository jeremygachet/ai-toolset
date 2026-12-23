---
title: "Convertir un CSV en JSON sans perdre les zéros des codes"
description: "Transformez un CSV en JSON : liste d'objets, listes simples, objet à clés ou NDJSON. Les codes postaux et les références gardent leurs zéros au début."
lang: fr
---

[English](../../tools/csv-to-json-table-rows-as-objects-ndjson.md)

# Convertir un CSV en JSON sans perdre les zéros des codes

`csv_to_json` convertit un fichier CSV en JSON. Chaque ligne devient un objet dont les clés sont les titres des colonnes : `Ville;CP` et `Bourg-en-Bresse;01000` donnent `{"Ville":"Bourg-en-Bresse","CP":"01000"}`. Par défaut, toutes les valeurs restent du texte, ce qui protège les codes postaux et les références. Trois autres présentations sont possibles, dont NDJSON.

Outil `csv_to_json` de [Toolset](../toolset.md), famille [Tableaux CSV](../toolset.md#tableaux-csv). Il fonctionne sur votre ordinateur, dans Claude Code.

## Quand utiliser `csv_to_json` ?

- Envoyer à une API les données d'un tableau Excel enregistré en CSV.
- Créer un fichier de données pour un site ou une application.
- Produire du NDJSON, un objet par ligne, pour un import en masse.

## Comment lancer `csv_to_json` dans Claude Code ?

Décrivez votre besoin, et Claude choisit l'outil :

```text
/toolset convertis C:/Documents/ventes.csv en JSON
/toolset convertis C:/Documents/ventes.csv en NDJSON dans C:/Documents/ventes.ndjson
/toolset convertis C:/Documents/export-virgules.csv en JSON avec Client comme clé
```

Ou appelez cet outil directement par son nom :

```text
/toolset csv_to_json C:/Documents/ventes.csv semicolon true
```

## Quels paramètres donner à `csv_to_json` ?

| Paramètre | Valeur | Obligatoire | Description |
|---|---|---|---|
| `text` | texte | L'un des deux | Le contenu lui-même, s'il est court. Donnez `text` ou `path`, pas les deux. |
| `path` | texte | L'un des deux | Le chemin complet du fichier à lire, à la place de `text`. |
| `encoding` | `utf-8`, `utf-16le`, `utf-16be`, `windows-1252` | Non | L'encodage du fichier, seulement avec `path`. Par défaut : `utf-8`. |
| `delimiter` | `comma`, `semicolon`, `tab`, `pipe`, `colon`, `space`, `auto` | Oui | Le séparateur des cellules. `auto` cherche la virgule, le point-virgule, la tabulation ou la barre verticale. |
| `has_header` | `true` ou `false` | Oui | `true` si la première ligne contient les titres, qui deviennent les clés. Avec `false`, les clés sont `col_1`, `col_2`, etc. |
| `layout` | `array_of_objects`, `rows`, `keyed_object`, `ndjson` | Non | La forme du résultat : `array_of_objects` (liste d'objets), `rows` (liste de listes, titres en premier), `keyed_object` (un objet par clé) ou `ndjson` (un objet par ligne). Par défaut : `array_of_objects`. |
| `key_column` | texte | Non | La colonne dont les valeurs servent de clés. Obligatoire avec `keyed_object`, refusée sinon. Ses valeurs doivent être toutes différentes. |
| `parse_types` | `true` ou `false` | Non | `true` pour convertir les nombres à point décimal, `true`, `false` et `null` en valeurs JSON. Par défaut : `false`, tout reste du texte. |
| `indent` | `2`, `4`, `tab`, `none` | Non | Le décalage des lignes : `2` ou `4` espaces, `tab` pour une tabulation, `none` pour tout écrire sur une ligne. Par défaut : `2`. Refusé avec `ndjson`. |
| `output_path` | texte | Non | Le chemin complet d'un nouveau fichier pour le résultat. Un fichier existant n'est jamais remplacé. |

Vous n'avez pas à écrire ces noms : Claude les remplit à partir de votre phrase. S'il manque une valeur obligatoire, il vous la demande.

## Exemple avec `csv_to_json`

Vous demandez : « Convertis en JSON ce tableau : » suivi de deux villes et de leur code postal.

Paramètres envoyés :

```json
{
  "text": "Ville;CP\nBourg-en-Bresse;01000\nLyon;69001",
  "delimiter": "semicolon",
  "has_header": true
}
```

Réponse de l'outil :

```json
{
  "operation": "csv_to_json",
  "result": {
    "rows": 2
  },
  "assumptions": [
    "All values stay text, numbers too, so codes keep their leading zeros."
  ],
  "untrusted_content": "[\n  {\n    \"Ville\": \"Bourg-en-Bresse\",\n    \"CP\": \"01000\"\n  },\n  {\n    \"Ville\": \"Lyon\",\n    \"CP\": \"69001\"\n  }\n]"
}
```

Vous obtenez une liste de deux objets. Le code postal 01000 garde son zéro, car il reste un texte.

## À savoir

- Même avec `parse_types`, un nombre à virgule comme 1200,50 reste du texte. Il faut un point décimal pour obtenir un nombre JSON.
- Une cellule vide donne un texte vide `""`, pas `null`.
- Un titre de colonne répété est renommé, par exemple `E-mail_2`, et l'outil l'indique.

## Questions fréquentes

### Pourquoi les nombres sont-ils entre guillemets dans le JSON obtenu ?

Parce qu'un CSV ne dit pas si 01000 est un nombre ou un code. Par défaut, l'outil garde donc tout en texte. Demandez la conversion des types pour obtenir 1200.50 sans guillemets ; les codes à zéro initial restent alors du texte.

### Qu'est-ce que le format NDJSON ?

C'est un fichier où chaque ligne est un objet JSON complet, sans crochets autour ni virgules entre les lignes. Un programme peut ainsi le lire ligne par ligne, sans charger tout le fichier.

### Peut-on convertir directement un fichier Excel en JSON ?

Pas avec cet outil : il lit du CSV, pas du XLSX. Enregistrez d'abord la feuille au format « CSV UTF-8 » dans Excel, puis convertissez ce fichier.

## Outils proches

- [Convertir un JSON imbriqué en CSV pour Excel](json-to-csv-convertir-donnees-excel.md) : `json_to_csv`
- [Formater ou minifier un JSON et trier ses clés](format-json-formater-minifier-trier-cles.md) : `format_json`
- [Générer un schéma JSON Schema à partir d'un exemple](infer-schema-generer-schema-depuis-exemple.md) : `infer_schema`

## Notes de version

### Toolset 2.1, 21 décembre 2026

- Plus rapide quand vous donnez du texte au lieu d'un fichier : l'appel tourne maintenant dans le premier processus, en 130 ms environ au lieu de 220 ms.

---

Toolset 2.3.0, mis à jour le 21 décembre 2026. [Installer Toolset](../toolset.md#installer-toolset) · [Tous les outils](../toolset.md#liste-complète-des-129-outils)
