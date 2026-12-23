---
title: "Comparer deux fichiers JSON et voir les différences"
description: "Liste les champs ajoutés, supprimés ou modifiés entre deux JSON, avec leur chemin, l'ancienne valeur et la nouvelle, sans tenir compte de l'ordre des clés."
lang: fr
---

[English](../../tools/compare-json-diff-two-files-changes.md)

# Comparer deux fichiers JSON et voir les différences

`compare_json` compare deux documents JSON et liste les valeurs ajoutées, supprimées ou modifiées, avec leur chemin exact. Il compare les données, pas le texte : l'ordre des clés, les espaces et l'écriture `1.0` ou `1` ne comptent pas. Par exemple, il indique que `$.prix` est passé de 12.5 à 13.

Outil `compare_json` de [Toolset](../toolset.md), famille [JSON](../toolset.md#json). Il fonctionne sur votre ordinateur, dans Claude Code.

## Quand utiliser `compare_json` ?

- Voir ce qui a changé entre deux versions d'un fichier de configuration.
- Comparer la réponse d'une API avant et après une mise à jour.
- Vérifier qu'un export et un import contiennent les mêmes données.

## Comment lancer `compare_json` dans Claude Code ?

Décrivez votre besoin, et Claude choisit l'outil :

```text
/toolset compare C:/Documents/produit-ancien.json et C:/Documents/produit-nouveau.json
/toolset {"a":[1,2]} et {"a":[2,1]} sont-ils égaux si on ignore l'ordre des listes ?
```

Ou appelez cet outil directement par son nom :

```text
/toolset compare_json C:/Documents/produit-ancien.json C:/Documents/produit-nouveau.json
```

## Quels paramètres donner à `compare_json` ?

| Paramètre | Valeur | Obligatoire | Description |
|---|---|---|---|
| `text` | texte | L'un des deux | Le contenu lui-même, s'il est court. Donnez `text` ou `path`, pas les deux. |
| `path` | texte | L'un des deux | Le chemin complet du fichier à lire, à la place de `text`. |
| `encoding` | `utf-8`, `utf-16le`, `utf-16be`, `windows-1252` | Non | L'encodage du fichier, seulement avec `path`. Par défaut : `utf-8`. |
| `text_b` | texte | L'un des deux | Le second contenu, s'il est court. Donnez `text_b` ou `path_b`, pas les deux. |
| `path_b` | texte | L'un des deux | Le chemin complet du second fichier, à la place de `text_b`. |
| `encoding_b` | `utf-8`, `utf-16le`, `utf-16be`, `windows-1252` | Non | L'encodage du second fichier, seulement avec `path_b`. Par défaut : `utf-8`. |
| `ignore_array_order` | `true` ou `false` | Non | `true` pour que deux listes aux mêmes éléments dans un ordre différent soient égales. Par défaut : `false`, les listes sont comparées position par position. |
| `output_path` | texte | Non | Le chemin complet d'un nouveau fichier pour le résultat. Un fichier existant n'est jamais remplacé. |

Vous n'avez pas à écrire ces noms : Claude les remplit à partir de votre phrase. S'il manque une valeur obligatoire, il vous la demande.

## Exemple avec `compare_json`

Vous demandez : « Qu'est-ce qui a changé entre C:/Documents/produit-ancien.json et C:/Documents/produit-nouveau.json ? »

Paramètres envoyés :

```json
{
  "path": "C:/Documents/produit-ancien.json",
  "path_b": "C:/Documents/produit-nouveau.json"
}
```

Réponse de l'outil :

```json
{
  "operation": "compare_json",
  "result": {
    "identical": false,
    "differences": 3,
    "added": 1,
    "removed": 1,
    "changed": 1
  },
  "assumptions": [
    "The order of keys and the way a number is written (1.0 or 1) do not count as differences.",
    "Lists are compared position by position, so one item added at the start changes every later position."
  ],
  "untrusted_content": {
    "differences": [
      {
        "path": "$.actif",
        "change": "removed",
        "old": true
      },
      {
        "path": "$.prix",
        "change": "changed",
        "old": 12.5,
        "new": 13
      },
      {
        "path": "$.stock[2]",
        "change": "added",
        "new": 3
      }
    ]
  }
}
```

Il y a trois différences : le champ `actif` a disparu, le prix passe de 12,5 à 13 et une troisième valeur, 3, s'ajoute à la liste `stock`.

## À savoir

- Le premier document est l'ancien, le second le nouveau. Si vous les inversez, les ajouts deviennent des suppressions.
- Un élément inséré au début d'une liste décale tous les suivants : l'outil peut alors signaler beaucoup de changements pour un seul ajout.
- Avec `ignore_array_order`, les positions affichées sont celles des listes triées, pas celles de vos fichiers.

## Questions fréquentes

### L'ordre des clés compte-t-il quand on compare deux JSON ?

Non. Un objet JSON est un ensemble de clés sans ordre, donc `{"a":1,"b":2}` et `{"b":2,"a":1}` sont identiques. L'ordre d'une liste, lui, compte par défaut.

### Un champ null est-il égal à un champ absent ?

Non. Si le champ vaut `null` d'un côté et n'existe pas de l'autre, l'outil le signale comme ajouté ou supprimé.

### Le nombre 1 et le texte "1" sont-ils considérés comme identiques ?

Non. L'outil signale un changement de type (`type_changed`), avec les deux valeurs. C'est utile quand une API commence à renvoyer un nombre sous forme de texte.

## Outils proches

- [Formater ou minifier un JSON et trier ses clés](format-json-formater-minifier-trier-cles.md) : `format_json`
- [Valider un JSON avec un schéma JSON Schema](validate-schema-verifier-donnees-schema.md) : `validate_schema`
- [Comparer deux PDF et trouver les lignes modifiées](compare-text-comparer-deux-versions.md) : `compare_text`

## Notes de version

### Toolset 2.1, 21 décembre 2026

- Plus rapide quand vous donnez du texte au lieu d'un fichier : l'appel tourne maintenant dans le premier processus, en 130 ms environ au lieu de 220 ms.

---

Toolset 2.3.0, mis à jour le 21 décembre 2026. [Installer Toolset](../toolset.md#installer-toolset) · [Tous les outils](../toolset.md#liste-complète-des-129-outils)
