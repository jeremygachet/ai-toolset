---
title: "Valider un JSON et trouver l'erreur de syntaxe"
description: "Vérifie si un JSON est correct et donne la ligne et la colonne de la première erreur. Signale aussi les clés répétées, que beaucoup de programmes ignorent."
lang: fr
---

[English](../../tools/validate-syntax-json-error-line-column.md)

# Valider un JSON et trouver l'erreur de syntaxe

`validate_syntax` dit si un texte est un JSON correct. Sinon, il donne la ligne et la colonne de la première erreur, avec le passage concerné. Par exemple, `"prix": 12,5` est refusé, car JSON écrit les décimales avec un point : 12.5. Si le JSON est correct, il compte les clés et les niveaux, et repère les clés en double.

Outil `validate_syntax` de [Toolset](../toolset.md), famille [JSON](../toolset.md#json). Il fonctionne sur votre ordinateur, dans Claude Code.

## Quand utiliser `validate_syntax` ?

- Comprendre pourquoi une application refuse un fichier de configuration.
- Contrôler un JSON modifié à la main avant de l'envoyer à une API.
- Repérer une clé écrite deux fois, dont une valeur serait perdue sans avertissement.

## Comment lancer `validate_syntax` dans Claude Code ?

Décrivez votre besoin, et Claude choisit l'outil :

```text
/toolset vérifie que C:/Documents/commandes.json est un JSON correct
/toolset où est l'erreur dans ce JSON : {"nom":"Café","prix":12,5}
/toolset vérifie C:/Documents/produit-ancien.json en acceptant les commentaires
```

Ou appelez cet outil directement par son nom :

```text
/toolset validate_syntax C:/Documents/commandes.json
```

## Quels paramètres donner à `validate_syntax` ?

| Paramètre | Valeur | Obligatoire | Description |
|---|---|---|---|
| `text` | texte | L'un des deux | Le contenu lui-même, s'il est court. Donnez `text` ou `path`, pas les deux. |
| `path` | texte | L'un des deux | Le chemin complet du fichier à lire, à la place de `text`. |
| `encoding` | `utf-8`, `utf-16le`, `utf-16be`, `windows-1252` | Non | L'encodage du fichier, seulement avec `path`. Par défaut : `utf-8`. |
| `allow_comments` | `true` ou `false` | Non | `true` pour accepter les commentaires `//` et `/* */`, que certains fichiers de configuration utilisent. Par défaut : `false`. |
| `allow_trailing_commas` | `true` ou `false` | Non | `true` pour accepter une virgule après le dernier élément d'une liste ou d'un objet. Par défaut : `false`. |
| `output_path` | texte | Non | Le chemin complet d'un nouveau fichier pour le résultat. Un fichier existant n'est jamais remplacé. |

Vous n'avez pas à écrire ces noms : Claude les remplit à partir de votre phrase. S'il manque une valeur obligatoire, il vous la demande.

## Exemple avec `validate_syntax`

Vous demandez : « Où est l'erreur dans ce JSON ? » suivi du texte collé.

Paramètres envoyés :

```json
{
  "text": "{\n  \"nom\": \"Café\",\n  \"prix\": 12,5\n}"
}
```

Réponse de l'outil :

```json
{
  "operation": "validate_syntax",
  "result": {
    "valid": false,
    "line": 3,
    "column": 14
  },
  "untrusted_content": {
    "error": "Expected double-quoted property name in JSON at position 32 (line 3 column 14)",
    "near": "{\n  \"nom\": \"Café\",\n  \"prix\": 12,5\n}"
  }
}
```

L'erreur est à la ligne 3, colonne 14, sur le 5 qui suit la virgule. Le prix doit s'écrire 12.5, avec un point.

## À savoir

- L'outil donne la première erreur seulement. Corrigez-la, puis relancez le contrôle.
- La position est l'endroit où la lecture échoue. La cause peut se trouver juste avant, comme une virgule ou un guillemet oublié.
- Il contrôle l'écriture, pas le sens. Pour vérifier les champs obligatoires et leurs types, utilisez `validate_schema`.

## Questions fréquentes

### Quelles sont les erreurs les plus courantes dans un JSON ?

Une virgule après le dernier élément, des guillemets simples au lieu de doubles, une clé sans guillemets, un commentaire et une décimale à virgule. Le format JSON standard refuse tous ces cas.

### Peut-on mettre des commentaires dans un fichier JSON ?

Non, le format standard les interdit. Certains logiciels acceptent une variante avec commentaires, souvent appelée JSONC. Avec `allow_comments`, l'outil contrôle ce type de fichier.

### Un JSON avec deux fois la même clé est-il valide ?

Oui pour la syntaxe, mais c'est risqué : la plupart des programmes gardent seulement la dernière valeur. L'outil répond donc que le JSON est valide, et donne la ligne et la colonne de chaque répétition.

## Outils proches

- [Formater ou minifier un JSON et trier ses clés](format-json-formater-minifier-trier-cles.md) : `format_json`
- [Valider un JSON avec un schéma JSON Schema](validate-schema-verifier-donnees-schema.md) : `validate_schema`
- [Vérifier un fichier CSV et trouver les lignes mal formées](validate-csv-verifier-fichier-erreurs-lignes.md) : `validate_csv`

## Notes de version

### Toolset 2.1, 21 décembre 2026

- Plus rapide quand vous donnez du texte au lieu d'un fichier : l'appel tourne maintenant dans le premier processus, en 130 ms environ au lieu de 220 ms.

---

Toolset 2.3.0, mis à jour le 21 décembre 2026. [Installer Toolset](../toolset.md#installer-toolset) · [Tous les outils](../toolset.md#liste-complète-des-129-outils)
