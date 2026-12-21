---
title: "Valider un JSON avec un schéma JSON Schema"
description: "Contrôle des données JSON avec un schéma draft-07 ou 2020-12 : champs obligatoires, types, valeurs permises et formats, avec le chemin de chaque erreur."
lang: fr
---

[English](../../tools/validate-schema-check-data-json-rules.md)

# Valider un JSON avec un schéma JSON Schema

`validate_schema` vérifie que des données JSON respectent un schéma JSON Schema, dans la version draft-07 ou 2020-12. Il liste chaque erreur avec son chemin et la règle concernée. Par exemple, si le schéma exige le champ `actif` et que le document ne l'a pas, l'outil répond que les données ne sont pas valides et nomme ce champ.

Outil `validate_schema` de [Toolset](../toolset.md), famille [JSON](../toolset.md#json). Il fonctionne sur ton ordinateur, dans Claude Code.

## Quand utiliser `validate_schema` ?

- Contrôler un fichier avant de l'envoyer à une API qui publie son schéma.
- Tester un schéma que tu écris, avec un exemple correct et un exemple faux.
- Vérifier des fichiers de configuration produits par plusieurs personnes.

## Comment lancer `validate_schema` dans Claude Code ?

Décris ce que tu veux, et Claude choisit l'outil :

```text
/toolset valide C:/Documents/produit-nouveau.json avec C:/Documents/produit-schema.json
/toolset vérifie {"age":"x"} avec le schéma 2020-12 {"properties":{"age":{"type":"integer"}}}
```

Ou appelle cet outil directement par son nom :

```text
/toolset validate_schema C:/Documents/produit-nouveau.json C:/Documents/produit-schema.json
```

## Quels paramètres donner à `validate_schema` ?

| Paramètre | Valeur | Obligatoire | Description |
|---|---|---|---|
| `text` | texte | Non | The JSON data itself, if it is short. For the data, give exactly one of `text`, `path`, `texts` and `paths`. |
| `path` | texte | Non | The full path of the file that holds the data, instead of `text`. |
| `texts` | liste : texte | Non | Instead of `text`: from 1 to 100 JSON documents given as text, each checked against the same schema. The schema is compiled once. Each document gets its own answer, in the same order. |
| `paths` | liste : texte | Non | Instead of `path`: from 1 to 100 full paths of JSON files, each checked against the same schema, which is compiled once. A file that cannot be read fails alone and does not stop the others. |
| `encoding` | `utf-8`, `utf-16le`, `utf-16be`, `windows-1252` | Non | The encoding of the data file or files. Default: `utf-8`. |
| `text_b` | texte | Non | The schema itself, if it is short. Give `text_b` or `path_b`, not both. |
| `path_b` | texte | Non | The full path of the file that holds the schema, instead of `text_b`. |
| `encoding_b` | `utf-8`, `utf-16le`, `utf-16be`, `windows-1252` | Non | The encoding of the schema file, only with `path_b`. Default: `utf-8`. |
| `draft` | `draft-07`, `2020-12` | Non | La version de JSON Schema. Obligatoire si le schéma ne la nomme pas dans `$schema`. Si les deux sont donnés, ils doivent être d'accord. |
| `output_path` | texte | Non | Le chemin complet d'un nouveau fichier pour le résultat. Un fichier existant n'est jamais remplacé. |

Tu n'as pas à écrire ces noms : Claude les remplit à partir de ta phrase. S'il manque une valeur obligatoire, il te la demande.

## Exemple avec `validate_schema`

Tu demandes : « Vérifie C:/Documents/produit-nouveau.json avec le schéma C:/Documents/produit-schema.json. »

Paramètres envoyés :

```json
{
  "path": "C:/Documents/produit-nouveau.json",
  "path_b": "C:/Documents/produit-schema.json"
}
```

Réponse de l'outil :

```json
{
  "operation": "validate_schema",
  "result": {
    "valid": false,
    "errors": 1,
    "draft": "2020-12"
  },
  "untrusted_content": {
    "errors": [
      {
        "path": "(top level)",
        "keyword": "required",
        "message": "must have required property 'actif'"
      }
    ]
  }
}
```

Les données ont une erreur : le champ obligatoire `actif` manque à la racine du document. Le nom et le prix respectent le schéma.

## À savoir

- Les données viennent en premier, le schéma en second.
- Un schéma qui renvoie à une adresse web avec `$ref` est refusé, car l'outil ne télécharge rien.
- Une règle inconnue, comme `typ` au lieu de `type`, arrête le contrôle : l'outil ne répond pas « valide » si le schéma n'a pas été appliqué en entier.
- Les formats comme `email` et `date` sont vraiment contrôlés, alors que d'autres programmes peuvent les ignorer.

## Questions fréquentes

### Quelle est la différence entre draft-07 et 2020-12 ?

Ce sont deux versions de la norme JSON Schema. Dans 2020-12, les définitions réutilisables se placent dans `$defs` au lieu de `definitions`, et les listes à positions fixes utilisent `prefixItems`. Prends la version que cite le champ `$schema` de ton schéma.

### Pourquoi un champ en trop n'est-il pas signalé comme une erreur ?

Parce qu'un schéma autorise les champs supplémentaires par défaut. Pour les interdire, ajoute `"additionalProperties": false` à l'objet concerné.

## Outils proches

- [Générer un schéma JSON Schema à partir d'un exemple](infer-schema-generer-schema-depuis-exemple.md) : `infer_schema`
- [Valider un JSON et trouver l'erreur de syntaxe](validate-syntax-valider-json-trouver-erreur.md) : `validate_syntax`
- [Comparer deux fichiers JSON et voir les différences](compare-json-comparer-deux-json-differences.md) : `compare_json`

---

Toolset 0.1.0, mis à jour le 20 décembre 2026. [Installer Toolset](../toolset.md#installer-toolset) · [Tous les outils](../toolset.md#liste-complète-des-128-outils)
