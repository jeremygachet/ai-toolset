---
title: "Générer des interfaces TypeScript à partir d'un JSON"
description: "Crée les interfaces ou les types TypeScript d'un exemple JSON : objets imbriqués, listes, champs facultatifs et valeurs null sont pris en compte."
lang: fr
---

[English](../../tools/infer-typescript-json-to-interfaces-types.md)

# Générer des interfaces TypeScript à partir d'un JSON

`infer_typescript` écrit les types TypeScript qui correspondent à un exemple JSON. Chaque objet imbriqué reçoit sa propre interface. Par exemple, `{"id":1,"tags":["dev"]}` donne une interface avec `id: number` et `tags: string[]`. Dans une liste d'objets, un champ absent de certains éléments devient facultatif, avec un `?`.

Outil `infer_typescript` de [Toolset](../toolset.md), famille [JSON](../toolset.md#json). Il fonctionne sur votre ordinateur, dans Claude Code.

## Quand utiliser `infer_typescript` ?

- Typer la réponse d'une API dont la documentation ne fournit pas de types.
- Démarrer un projet TypeScript à partir d'un fichier de données existant.
- Voir la structure d'un JSON inconnu sous une forme courte.

## Comment lancer `infer_typescript` dans Claude Code ?

Décrivez votre besoin, et Claude choisit l'outil :

```text
/toolset crée les interfaces TypeScript de C:/Documents/commandes.json
/toolset génère un type TypeScript nommé Produit à partir de C:/Documents/produit-ancien.json
```

Ou appelez cet outil directement par son nom :

```text
/toolset infer_typescript C:/Documents/commandes.json Commandes
```

## Quels paramètres donner à `infer_typescript` ?

| Paramètre | Valeur | Obligatoire | Description |
|---|---|---|---|
| `text` | texte | L'un des deux | Le contenu lui-même, s'il est court. Donnez `text` ou `path`, pas les deux. |
| `path` | texte | L'un des deux | Le chemin complet du fichier à lire, à la place de `text`. |
| `encoding` | `utf-8`, `utf-16le`, `utf-16be`, `windows-1252` | Non | L'encodage du fichier, seulement avec `path`. Par défaut : `utf-8`. |
| `root_name` | texte | Non | Le nom du type principal, sans espace ni tiret. Les types imbriqués en dérivent. Par défaut : `Root`. |
| `declaration_style` | `interface`, `type` | Non | `interface` ou `type`, selon les habitudes de votre projet. Par défaut : `interface`. |
| `optional_nullables` | `true` ou `false` | Non | `true` pour ajouter aussi un `?` aux champs qui peuvent valoir `null`. Par défaut : `false`. |
| `output_path` | texte | Non | Le chemin complet d'un nouveau fichier pour le résultat. Un fichier existant n'est jamais remplacé. |

Vous n'avez pas à écrire ces noms : Claude les remplit à partir de votre phrase. S'il manque une valeur obligatoire, il vous la demande.

## Exemple avec `infer_typescript`

Vous demandez : « Crée les interfaces TypeScript de C:/Documents/commandes.json, avec Commandes comme nom principal. »

Paramètres envoyés :

```json
{
  "path": "C:/Documents/commandes.json",
  "root_name": "Commandes"
}
```

Réponse de l'outil :

```json
{
  "operation": "infer_typescript",
  "assumptions": [
    "The types come from this one sample; other data may have other fields or types."
  ],
  "untrusted_content": "export interface CommandesItemClient {\n  nom: string;\n  ville: string;\n}\n\nexport interface CommandesItem {\n  id: number;\n  client: CommandesItemClient;\n  articles: string[];\n  total: number;\n}\n\nexport type Commandes = CommandesItem[];"
}
```

L'outil crée une interface pour un élément de la liste, une autre pour son client, et le type `Commandes` pour la liste entière.

## À savoir

- Les types viennent de cet exemple seulement. Un champ facultatif absent de l'exemple n'apparaît pas : donnez un échantillon varié.
- Une date reste une `string`, car JSON n'a pas de type date. Une liste vide donne `unknown[]`.
- Un champ toujours `null` dans l'exemple reçoit le type `null`, à compléter à la main.

## Questions fréquentes

### Faut-il choisir interface ou type en TypeScript ?

Pour décrire un objet simple, les deux conviennent. `interface` peut être étendue par plusieurs déclarations ; `type` permet aussi de nommer des unions. Suivez la convention de votre projet.

### Les types TypeScript vérifient-ils les données reçues d'une API ?

Non. Ils disparaissent à la compilation et ne contrôlent rien pendant l'exécution. Pour vérifier des données réelles, créez un schéma avec `infer_schema`, puis utilisez `validate_schema`.

## Outils proches

- [Générer un schéma JSON Schema à partir d'un exemple](infer-schema-generer-schema-depuis-exemple.md) : `infer_schema`
- [Valider un JSON avec un schéma JSON Schema](validate-schema-verifier-donnees-schema.md) : `validate_schema`
- [Formater ou minifier un JSON et trier ses clés](format-json-formater-minifier-trier-cles.md) : `format_json`

## Notes de version

### Toolset 2.1, 21 décembre 2026

- Plus rapide quand vous donnez du texte au lieu d'un fichier : l'appel tourne maintenant dans le premier processus, en 130 ms environ au lieu de 220 ms.

---

Toolset 2.3.0, mis à jour le 21 décembre 2026. [Installer Toolset](../toolset.md#installer-toolset) · [Tous les outils](../toolset.md#liste-complète-des-129-outils)
