---
title: "Valider un JSON avec un schéma JSON Schema"
description: "Contrôle des données JSON avec un schéma draft-07 ou 2020-12 : champs obligatoires, types, valeurs permises et formats, avec le chemin de chaque erreur."
lang: fr
---

[English](../../tools/validate-schema-check-data-json-rules.md)

# Valider un JSON avec un schéma JSON Schema

`validate_schema` vérifie que des données JSON respectent un schéma JSON Schema, dans la version draft-07 ou 2020-12. Il liste chaque erreur avec son chemin et la règle concernée. Par exemple, si le schéma exige le champ `actif` et que le document ne l'a pas, l'outil répond que les données ne sont pas valides et nomme ce champ.

Outil `validate_schema` de [Toolset](../toolset.md), famille [JSON](../toolset.md#json). Il fonctionne sur votre ordinateur, dans Claude Code.

## Quand utiliser `validate_schema` ?

- Contrôler un fichier avant de l'envoyer à une API qui publie son schéma.
- Tester un schéma que vous écrivez, avec un exemple correct et un exemple faux.
- Vérifier des fichiers de configuration produits par plusieurs personnes.

## Comment lancer `validate_schema` dans Claude Code ?

Décrivez votre besoin, et Claude choisit l'outil :

```text
/toolset valide C:/Documents/produit-nouveau.json avec C:/Documents/produit-schema.json
/toolset vérifie {"age":"x"} avec le schéma 2020-12 {"properties":{"age":{"type":"integer"}}}
```

Ou appelez cet outil directement par son nom :

```text
/toolset validate_schema C:/Documents/produit-nouveau.json C:/Documents/produit-schema.json
```

## Quels paramètres donner à `validate_schema` ?

| Paramètre | Valeur | Obligatoire | Description |
|---|---|---|---|
| `text` | texte | Non | Les données JSON elles-mêmes, si elles sont courtes. Donnez exactement un seul de `text`, `path`, `texts` et `paths`. |
| `path` | texte | Non | Le chemin complet du fichier qui contient les données, à la place de `text`. |
| `texts` | liste : texte | Non | À la place de `text` : de 1 à 100 documents JSON donnés sous forme de texte, chacun contrôlé avec le même schéma. Le schéma est compilé une seule fois. Chaque document a sa propre réponse, dans le même ordre. |
| `paths` | liste : texte | Non | À la place de `path` : de 1 à 100 chemins complets de fichiers JSON, chacun contrôlé avec le même schéma, compilé une seule fois. Un fichier qui ne peut pas être lu échoue seul et n'arrête pas les autres. |
| `encoding` | `utf-8`, `utf-16le`, `utf-16be`, `windows-1252` | Non | L'encodage du ou des fichiers de données. Par défaut : `utf-8`. |
| `text_b` | texte | Non | Le schéma lui-même, s'il est court. Donnez `text_b` ou `path_b`, pas les deux. |
| `path_b` | texte | Non | Le chemin complet du fichier qui contient le schéma, à la place de `text_b`. |
| `encoding_b` | `utf-8`, `utf-16le`, `utf-16be`, `windows-1252` | Non | L'encodage du fichier de schéma, seulement avec `path_b`. Par défaut : `utf-8`. |
| `draft` | `draft-07`, `2020-12` | Non | La version de JSON Schema. Obligatoire si le schéma ne la nomme pas dans `$schema`. Si les deux sont donnés, ils doivent être d'accord. |
| `output_path` | texte | Non | Le chemin complet d'un nouveau fichier pour le résultat. Un fichier existant n'est jamais remplacé. |

Vous n'avez pas à écrire ces noms : Claude les remplit à partir de votre phrase. S'il manque une valeur obligatoire, il vous la demande.

## Exemple avec `validate_schema`

Vous demandez : « Vérifie C:/Documents/produit-nouveau.json avec le schéma C:/Documents/produit-schema.json. »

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
- Avec `texts` ou `paths`, la réponse compte les documents contrôlés, valides, invalides et ceux qui n'ont pas pu être contrôlés, puis donne les premières erreurs de chaque document.

## Questions fréquentes

### Quelle est la différence entre draft-07 et 2020-12 ?

Ce sont deux versions de la norme JSON Schema. Dans 2020-12, les définitions réutilisables se placent dans `$defs` au lieu de `definitions`, et les listes à positions fixes utilisent `prefixItems`. Prenez la version que cite le champ `$schema` de votre schéma.

### Pourquoi un champ en trop n'est-il pas signalé comme une erreur ?

Parce qu'un schéma autorise les champs supplémentaires par défaut. Pour les interdire, ajoutez `"additionalProperties": false` à l'objet concerné.

## Outils proches

- [Générer un schéma JSON Schema à partir d'un exemple](infer-schema-generer-schema-depuis-exemple.md) : `infer_schema`
- [Valider un JSON et trouver l'erreur de syntaxe](validate-syntax-valider-json-trouver-erreur.md) : `validate_syntax`
- [Comparer deux fichiers JSON et voir les différences](compare-json-comparer-deux-json-differences.md) : `compare_json`

## Notes de version

### Toolset 2.1, 21 décembre 2026

- Plus rapide quand vous donnez du texte au lieu d'un fichier : l'appel tourne maintenant dans le premier processus, en 130 ms environ au lieu de 220 ms.

### Toolset 2, 21 décembre 2026

- Nouveaux champs `texts` et `paths` : plusieurs documents comparés au même schéma en un seul appel.

---

Toolset 2.3.0, mis à jour le 21 décembre 2026. [Installer Toolset](../toolset.md#installer-toolset) · [Tous les outils](../toolset.md#liste-complète-des-129-outils)
