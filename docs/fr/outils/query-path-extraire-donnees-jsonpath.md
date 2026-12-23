---
title: "Extraire des données d'un JSON avec JSONPath"
description: "Récupère des valeurs précises dans un JSON avec une expression JSONPath : un champ, tous les éléments d'une liste ou ceux qui remplissent une condition."
lang: fr
---

[English](../../tools/query-path-extract-values-jsonpath.md)

# Extraire des données d'un JSON avec JSONPath

`query_path` extrait des valeurs d'un JSON à l'aide d'une expression JSONPath, un langage de chemins normalisé par la RFC 9535. Par exemple, `$[?(@.total > 10)].client.nom` renvoie le nom des clients dont la commande dépasse 10. Le résultat est une liste JSON, avec le nombre de valeurs trouvées.

Outil `query_path` de [Toolset](../toolset.md), famille [JSON](../toolset.md#json). Il fonctionne sur votre ordinateur, dans Claude Code.

## Quand utiliser `query_path` ?

- Sortir quelques champs d'une longue réponse d'API sans la lire en entier.
- Lister toutes les valeurs d'un même champ, quel que soit son niveau.
- Mettre au point une expression JSONPath avant de l'utiliser dans un outil d'automatisation.

## Comment lancer `query_path` dans Claude Code ?

Décrivez votre besoin, et Claude choisit l'outil :

```text
/toolset liste les villes présentes dans C:/Documents/commandes.json
/toolset quels clients ont un total supérieur à 10 dans C:/Documents/commandes.json ?
/toolset applique le JSONPath $[0].articles à C:/Documents/commandes.json
```

Ou appelez cet outil directement par son nom :

```text
/toolset query_path C:/Documents/commandes.json $..ville
```

## Quels paramètres donner à `query_path` ?

| Paramètre | Valeur | Obligatoire | Description |
|---|---|---|---|
| `text` | texte | L'un des deux | Le contenu lui-même, s'il est court. Donnez `text` ou `path`, pas les deux. |
| `path` | texte | L'un des deux | Le chemin complet du fichier à lire, à la place de `text`. |
| `encoding` | `utf-8`, `utf-16le`, `utf-16be`, `windows-1252` | Non | L'encodage du fichier, seulement avec `path`. Par défaut : `utf-8`. |
| `json_path` | texte | Non | L'expression JSONPath. `$` est la racine, `.nom` un champ, `[0]` un élément de liste, `[*]` tous les éléments, `..nom` un champ à tous les niveaux et `[?(@.prix < 30)]` un filtre. Donnez `json_path` ou `json_paths`, pas les deux. |
| `json_paths` | liste : texte | Non | Plusieurs expressions JSONPath pour le même document, de 1 à 100. Le document est lu une fois et chaque expression a sa propre réponse, avec son `count` et ses `matches`. À utiliser à la place de `json_path`. Exemple : `["$..ville", "$[0].client.nom"]`. |
| `indent` | `2`, `4`, `tab`, `none` | Non | La présentation du résultat : `2` ou `4` espaces, `tab` ou `none` pour une seule ligne. Par défaut : `2`. Seulement avec `json_path`. |
| `output_path` | texte | Non | Le chemin complet d'un nouveau fichier pour le résultat. Un fichier existant n'est jamais remplacé. |

Vous n'avez pas à écrire ces noms : Claude les remplit à partir de votre phrase. S'il manque une valeur obligatoire, il vous la demande.

## Exemple avec `query_path`

Vous demandez : « Quels clients ont un total supérieur à 10 dans C:/Documents/commandes.json ? »

Paramètres envoyés :

```json
{
  "path": "C:/Documents/commandes.json",
  "json_path": "$[?(@.total > 10)].client.nom"
}
```

Réponse de l'outil :

```json
{
  "operation": "query_path",
  "result": {
    "count": 1
  },
  "assumptions": [
    "The path follows RFC 9535: a text never equals a number, and != is also true when the field is missing."
  ],
  "untrusted_content": "[\n  \"Durand\"\n]"
}
```

Une seule commande dépasse 10 : celle de Durand, à 12,5.

## À savoir

- Un texte n'est jamais égal à un nombre : le filtre `@.total > 10` ne trouve pas `"12"` écrit entre guillemets.
- Les fonctions comme `length()` ne sont pas acceptées.
- Majuscules et accents comptent dans les noms. Si rien ne correspond, la réponse est une liste vide avec un avertissement.
- Un JSON qui contient un nombre trop grand pour être gardé exactement est refusé, pour ne pas renvoyer une valeur arrondie.
- Avec `json_paths`, un chemin qui ne trouve rien ou qui échoue n'arrête pas les autres : chaque chemin a sa propre réponse.

## Questions fréquentes

### Quelle est la différence entre un point et deux points en JSONPath ?

`$.ville` cherche le champ ville à la racine seulement. `$..ville` le cherche à tous les niveaux du document.

### Comment écrire un nom de champ avec un espace en JSONPath ?

Mettez-le entre crochets et guillemets simples : `$['prix total']`. Cette écriture convient aussi aux noms qui contiennent un point.

### Comment filtrer sur deux conditions en JSONPath ?

Reliez-les par `&&` (et) ou `||` (ou) dans le filtre. Par exemple, `$[?(@.client.nom == 'Durand' && @.total > 10)].id` donne l'identifiant des commandes de Durand de plus de 10.

## Outils proches

- [Aplatir un JSON imbriqué en clés séparées par des points](flatten-json-aplatir-objet-imbrique.md) : `flatten_json`
- [Convertir un JSON imbriqué en CSV pour Excel](json-to-csv-convertir-donnees-excel.md) : `json_to_csv`
- [Trier et filtrer un fichier CSV par colonne](sort-filter-trier-filtrer-lignes-csv.md) : `sort_filter`

## Notes de version

### Toolset 2.1, 21 décembre 2026

- Plus rapide quand vous donnez du texte au lieu d'un fichier : l'appel tourne maintenant dans le premier processus, en 130 ms environ au lieu de 220 ms.

### Toolset 2, 21 décembre 2026

- Nouveau champ `json_paths` : plusieurs chemins dans le même document, lu une seule fois.

---

Toolset 2.3.0, mis à jour le 21 décembre 2026. [Installer Toolset](../toolset.md#installer-toolset) · [Tous les outils](../toolset.md#liste-complète-des-129-outils)
