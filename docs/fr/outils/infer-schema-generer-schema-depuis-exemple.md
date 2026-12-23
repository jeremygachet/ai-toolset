---
title: "Générer un schéma JSON Schema à partir d'un exemple"
description: "Crée un schéma JSON Schema draft-07 ou 2020-12 à partir d'un exemple de données : types, champs obligatoires et formats e-mail, date, URL ou UUID."
lang: fr
---

[English](../../tools/infer-schema-generate-from-sample-data.md)

# Générer un schéma JSON Schema à partir d'un exemple

`infer_schema` écrit un schéma JSON Schema à partir d'un exemple de données JSON. Il note le type de chaque champ, rend obligatoires ceux qui sont toujours présents et reconnaît les formats e-mail, adresse web, UUID et date. Par exemple, `{"id":1}` donne un objet dont le champ `id` est un entier obligatoire.

Outil `infer_schema` de [Toolset](../toolset.md), famille [JSON](../toolset.md#json). Il fonctionne sur votre ordinateur, dans Claude Code.

## Quand utiliser `infer_schema` ?

- Obtenir une première version de schéma au lieu de l'écrire à la main.
- Documenter le format d'un fichier échangé avec un partenaire.
- Contrôler ensuite de nouveaux fichiers, avec `validate_schema`, par rapport à un exemple correct.

## Comment lancer `infer_schema` dans Claude Code ?

Décrivez votre besoin, et Claude choisit l'outil :

```text
/toolset crée un schéma JSON Schema 2020-12 à partir de C:/Documents/commandes.json
/toolset génère un schéma draft-07 pour {"id":1,"email":"ada@exemple.fr"}
```

Ou appelez cet outil directement par son nom :

```text
/toolset infer_schema C:/Documents/commandes.json 2020-12
```

## Quels paramètres donner à `infer_schema` ?

| Paramètre | Valeur | Obligatoire | Description |
|---|---|---|---|
| `text` | texte | L'un des deux | Le contenu lui-même, s'il est court. Donnez `text` ou `path`, pas les deux. |
| `path` | texte | L'un des deux | Le chemin complet du fichier à lire, à la place de `text`. |
| `encoding` | `utf-8`, `utf-16le`, `utf-16be`, `windows-1252` | Non | L'encodage du fichier, seulement avec `path`. Par défaut : `utf-8`. |
| `draft` | `draft-07`, `2020-12` | Oui | La version de JSON Schema à produire : `2020-12` pour un nouveau projet, `draft-07` si votre logiciel ne lit que cette version plus ancienne. |
| `output_path` | texte | Non | Le chemin complet d'un nouveau fichier pour le résultat. Un fichier existant n'est jamais remplacé. |

Vous n'avez pas à écrire ces noms : Claude les remplit à partir de votre phrase. S'il manque une valeur obligatoire, il vous la demande.

## Exemple avec `infer_schema`

Vous demandez : « Crée un schéma 2020-12 à partir de cet exemple : » suivi d'une fiche client.

Paramètres envoyés :

```json
{
  "text": "{\"id\":1,\"email\":\"contact@exemple.fr\",\"inscrit\":\"2026-12-03\"}",
  "draft": "2020-12"
}
```

Réponse de l'outil :

```json
{
  "operation": "infer_schema",
  "assumptions": [
    "The schema comes from this one sample: a field that is always present is required, and other fields are allowed."
  ],
  "untrusted_content": "{\n  \"$schema\": \"https://json-schema.org/draft/2020-12/schema\",\n  \"type\": \"object\",\n  \"properties\": {\n    \"id\": {\n      \"type\": \"integer\"\n    },\n    \"email\": {\n      \"type\": \"string\",\n      \"format\": \"email\"\n    },\n    \"inscrit\": {\n      \"type\": \"string\",\n      \"format\": \"date\"\n    }\n  },\n  \"required\": [\n    \"id\",\n    \"email\",\n    \"inscrit\"\n  ]\n}"
}
```

Le schéma décrit trois champs obligatoires : un entier, un texte au format e-mail et un texte au format date.

## À savoir

- Un seul exemple ne dit pas ce qui est facultatif. Donnez une liste de plusieurs éléments : un champ absent d'un élément ne sera pas obligatoire.
- L'outil ne devine ni les valeurs minimales, ni les longueurs, ni les listes de valeurs permises. Ajoutez-les vous-même.
- Une date JJ/MM/AAAA est décrite comme un simple texte. Le format `date` attend AAAA-MM-JJ.
- Les champs en plus restent autorisés dans le schéma créé.

## Questions fréquentes

### À quoi sert un schéma JSON ?

À décrire la forme attendue de données JSON : champs, types et règles. Un programme peut alors refuser automatiquement des données incorrectes, et une équipe dispose d'une description précise du format.

### Comment rendre un champ facultatif dans un schéma JSON Schema ?

Retirez son nom de la liste `required` de l'objet. Le champ reste décrit dans `properties` : s'il est présent, son type est contrôlé.

## Outils proches

- [Valider un JSON avec un schéma JSON Schema](validate-schema-verifier-donnees-schema.md) : `validate_schema`
- [Générer des interfaces TypeScript à partir d'un JSON](infer-typescript-generer-interfaces-types.md) : `infer_typescript`
- [Convertir un CSV en JSON sans perdre les zéros des codes](csv-to-json-convertir-tableau-objets.md) : `csv_to_json`

## Notes de version

### Toolset 2.1, 21 décembre 2026

- Plus rapide quand vous donnez du texte au lieu d'un fichier : l'appel tourne maintenant dans le premier processus, en 130 ms environ au lieu de 220 ms.

---

Toolset 2.3.0, mis à jour le 21 décembre 2026. [Installer Toolset](../toolset.md#installer-toolset) · [Tous les outils](../toolset.md#liste-complète-des-129-outils)
