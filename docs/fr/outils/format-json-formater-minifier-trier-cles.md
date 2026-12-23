---
title: "Formater ou minifier un JSON et trier ses clés"
description: "Indentez un JSON pour le lire, compactez-le sur une ligne ou triez ses clés. Les valeurs restent écrites à l'identique, même les très grands nombres."
lang: fr
---

[English](../../tools/format-json-indent-minify-sort-keys.md)

# Formater ou minifier un JSON et trier ses clés

`format_json` réécrit un JSON avec une indentation lisible, ou sur une seule ligne pour le rendre plus court. Il peut aussi trier les clés par ordre croissant ou décroissant. Les valeurs ne changent pas : `2.50` reste `2.50`, et un identifiant de 20 chiffres garde tous ses chiffres.

Outil `format_json` de [Toolset](../toolset.md), famille [JSON](../toolset.md#json). Il fonctionne sur votre ordinateur, dans Claude Code.

## Quand utiliser `format_json` ?

- Rendre lisible la réponse d'une API reçue sur une seule ligne.
- Compacter un JSON avant de le placer dans une requête ou une variable d'environnement.
- Trier les clés de deux fichiers de configuration pour les relire côte à côte.

## Comment lancer `format_json` dans Claude Code ?

Décrivez votre besoin, et Claude choisit l'outil :

```text
/toolset formate C:/Documents/produit-ancien.json avec 2 espaces
/toolset mets C:/Documents/commandes.json sur une seule ligne
/toolset trie les clés de C:/Documents/produit-ancien.json par ordre alphabétique, avec 4 espaces
```

Ou appelez cet outil directement par son nom :

```text
/toolset format_json C:/Documents/produit-ancien.json 2
```

## Quels paramètres donner à `format_json` ?

| Paramètre | Valeur | Obligatoire | Description |
|---|---|---|---|
| `text` | texte | L'un des deux | Le contenu lui-même, s'il est court. Donnez `text` ou `path`, pas les deux. |
| `path` | texte | L'un des deux | Le chemin complet du fichier à lire, à la place de `text`. |
| `encoding` | `utf-8`, `utf-16le`, `utf-16be`, `windows-1252` | Non | L'encodage du fichier, seulement avec `path`. Par défaut : `utf-8`. |
| `indent` | `2`, `4`, `tab`, `none` | Oui | Le décalage de chaque niveau : `2` ou `4` espaces, `tab` pour une tabulation, `none` pour un JSON compact sur une ligne. |
| `sort_keys` | `asc`, `desc` | Non | Trie les clés : `asc` pour l'ordre croissant, `desc` pour l'ordre décroissant. Par défaut, l'ordre d'origine est conservé. |
| `sort_depth` | `all`, `top` | Non | Seulement avec `sort_keys` : `all` trie tous les niveaux, `top` seulement le premier. Par défaut : `all`. |
| `trailing_newline` | `true` ou `false` | Non | `true` pour finir par un retour à la ligne, comme le demandent certains projets de code. Par défaut : `false`. |
| `output_path` | texte | Non | Le chemin complet d'un nouveau fichier pour le résultat. Un fichier existant n'est jamais remplacé. |

Vous n'avez pas à écrire ces noms : Claude les remplit à partir de votre phrase. S'il manque une valeur obligatoire, il vous la demande.

## Exemple avec `format_json`

Vous demandez : « Formate C:/Documents/produit-ancien.json avec 2 espaces et trie les clés. »

Paramètres envoyés :

```json
{
  "path": "C:/Documents/produit-ancien.json",
  "indent": "2",
  "sort_keys": "asc"
}
```

Réponse de l'outil :

```json
{
  "operation": "format_json",
  "assumptions": [
    "Keys are sorted by character code: capitals come before small letters, and accented letters after z."
  ],
  "untrusted_content": "{\n  \"actif\": true,\n  \"nom\": \"Café\",\n  \"prix\": 12.5,\n  \"stock\": [\n    1,\n    2\n  ]\n}"
}
```

Le JSON tient maintenant sur plusieurs lignes et ses clés suivent l'ordre alphabétique : actif, nom, prix, stock. Dans la réponse brute, `\n` marque chaque retour à la ligne.

## À savoir

- Le JSON doit être correct : l'outil ne répare pas une virgule en trop, un commentaire ou une clé répétée. Il s'arrête et donne la ligne et la colonne.
- Le tri suit le code des caractères : les majuscules passent avant les minuscules, et les lettres accentuées après le z.
- Seules les clés sont triées. L'ordre des éléments d'une liste ne change jamais.

## Questions fréquentes

### Quelle est la différence entre un JSON formaté et un JSON minifié ?

Seule la présentation change : le JSON minifié n'a ni espaces ni retours à la ligne entre les valeurs. Les programmes lisent les deux de la même façon. Le premier est fait pour être lu, le second pour prendre moins de place.

### Pourquoi certains outils changent-ils la fin de mes grands identifiants JSON ?

Parce qu'ils lisent les nombres avec une précision limitée. En JavaScript, les entiers ne sont plus tous exacts au-delà de 9 007 199 254 740 991. `format_json` recopie chaque nombre tel qu'il est écrit.

## Outils proches

- [Valider un JSON et trouver l'erreur de syntaxe](validate-syntax-valider-json-trouver-erreur.md) : `validate_syntax`
- [Comparer deux fichiers JSON et voir les différences](compare-json-comparer-deux-json-differences.md) : `compare_json`
- [Mettre des guillemets dans un CSV ou l'afficher en tableau](format-layout-guillemets-tableau-aligne.md) : `format_layout`

## Notes de version

### Toolset 2.1, 21 décembre 2026

- Plus rapide quand vous donnez du texte au lieu d'un fichier : l'appel tourne maintenant dans le premier processus, en 130 ms environ au lieu de 220 ms.

---

Toolset 2.3.0, mis à jour le 21 décembre 2026. [Installer Toolset](../toolset.md#installer-toolset) · [Tous les outils](../toolset.md#liste-complète-des-129-outils)
