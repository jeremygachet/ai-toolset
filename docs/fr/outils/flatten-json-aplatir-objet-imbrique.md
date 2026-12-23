---
title: "Aplatir un JSON imbriqué en clés séparées par des points"
description: "Transforme un JSON à plusieurs niveaux en un objet plat, avec des clés comme client.adresse.ville. Les listes sont numérotées et le séparateur se change."
lang: fr
---

[English](../../tools/flatten-json-nested-keys-dot-paths.md)

# Aplatir un JSON imbriqué en clés séparées par des points

`flatten_json` ramène un JSON à plusieurs niveaux à un seul objet, dont chaque clé contient le chemin complet de la valeur. Par exemple, `{"client":{"nom":"Durand"}}` devient `{"client.nom":"Durand"}`. Les éléments d'une liste sont numérotés à partir de 0 : `articles.0`, `articles.1`.

Outil `flatten_json` de [Toolset](../toolset.md), famille [JSON](../toolset.md#json). Il fonctionne sur votre ordinateur, dans Claude Code.

## Quand utiliser `flatten_json` ?

- Préparer des traductions ou des réglages pour un outil qui veut des clés à un seul niveau.
- Voir d'un coup d'œil tous les champs d'un document et leur chemin.
- Chercher une valeur dans un JSON profond avec une simple recherche de texte.

## Comment lancer `flatten_json` dans Claude Code ?

Décrivez votre besoin, et Claude choisit l'outil :

```text
/toolset aplatis C:/Documents/commandes.json
/toolset aplatis C:/Documents/commandes.json avec / entre les noms de clés
```

Ou appelez cet outil directement par son nom :

```text
/toolset flatten_json C:/Documents/commandes.json
```

## Quels paramètres donner à `flatten_json` ?

| Paramètre | Valeur | Obligatoire | Description |
|---|---|---|---|
| `text` | texte | L'un des deux | Le contenu lui-même, s'il est court. Donnez `text` ou `path`, pas les deux. |
| `path` | texte | L'un des deux | Le chemin complet du fichier à lire, à la place de `text`. |
| `encoding` | `utf-8`, `utf-16le`, `utf-16be`, `windows-1252` | Non | L'encodage du fichier, seulement avec `path`. Par défaut : `utf-8`. |
| `key_separator` | texte | Non | Le texte placé entre les noms d'un chemin. Changez-le si des clés contiennent déjà un point. Par défaut : `.`. |
| `indent` | `2`, `4`, `tab`, `none` | Non | Le décalage des lignes du résultat : `2`, `4`, `tab` ou `none` pour une seule ligne. Par défaut : `2`. |
| `output_path` | texte | Non | Le chemin complet d'un nouveau fichier pour le résultat. Un fichier existant n'est jamais remplacé. |

Vous n'avez pas à écrire ces noms : Claude les remplit à partir de votre phrase. S'il manque une valeur obligatoire, il vous la demande.

## Exemple avec `flatten_json`

Vous demandez : « Aplatis ce JSON : » suivi du texte collé.

Paramètres envoyés :

```json
{
  "text": "{\"client\":{\"nom\":\"Durand\",\"adresse\":{\"ville\":\"Lyon\"}},\"articles\":[\"stylo\",\"cahier\"]}"
}
```

Réponse de l'outil :

```json
{
  "operation": "flatten_json",
  "untrusted_content": "{\n  \"client.nom\": \"Durand\",\n  \"client.adresse.ville\": \"Lyon\",\n  \"articles.0\": \"stylo\",\n  \"articles.1\": \"cahier\"\n}"
}
```

Les trois niveaux deviennent quatre clés simples. La ville se trouve sous `client.adresse.ville`, et les articles portent les numéros 0 et 1.

## À savoir

- Si une clé qui contient d'autres champs comporte déjà le séparateur, l'outil s'arrête, car le résultat serait ambigu. Choisissez alors un autre séparateur, comme `/`.
- Les objets et les listes vides sont conservés tels quels : `{}` et `[]`.
- Le document doit être un objet ou une liste, pas une valeur seule.

## Questions fréquentes

### À quoi sert un JSON aplati ?

À travailler avec des outils qui ne connaissent qu'une liste de clés et de valeurs, comme certains fichiers de traduction ou de configuration. Chaque valeur garde son chemin complet, donc on peut reconstruire le document.

### Faut-il aplatir un JSON avant de le convertir en CSV ?

Non. `json_to_csv` aplatit lui-même les objets imbriqués et crée une ligne par élément. Aplatir d'abord toute une liste donnerait un seul objet, donc une seule ligne.

## Outils proches

- [Reconstruire un JSON imbriqué à partir de clés à points](unflatten-json-reconstruire-json-imbrique.md) : `unflatten_json`
- [Extraire des données d'un JSON avec JSONPath](query-path-extraire-donnees-jsonpath.md) : `query_path`
- [Convertir un JSON imbriqué en CSV pour Excel](json-to-csv-convertir-donnees-excel.md) : `json_to_csv`

## Notes de version

### Toolset 2.1, 21 décembre 2026

- Plus rapide quand vous donnez du texte au lieu d'un fichier : l'appel tourne maintenant dans le premier processus, en 130 ms environ au lieu de 220 ms.

---

Toolset 2.3.0, mis à jour le 21 décembre 2026. [Installer Toolset](../toolset.md#installer-toolset) · [Tous les outils](../toolset.md#liste-complète-des-129-outils)
