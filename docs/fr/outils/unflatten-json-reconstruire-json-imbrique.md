---
title: "Reconstruire un JSON imbriqué à partir de clés à points"
description: "Transforme des clés plates comme client.nom et articles.0 en objets et en listes imbriqués. C'est l'opération inverse de l'aplatissement d'un JSON."
lang: fr
---

[English](../../tools/unflatten-json-dot-keys-to-nested-objects.md)

# Reconstruire un JSON imbriqué à partir de clés à points

`unflatten_json` reconstruit un JSON à plusieurs niveaux à partir d'un objet dont les clés sont des chemins. Par exemple, `{"client.nom":"Durand"}` redevient `{"client":{"nom":"Durand"}}`. Quand les clés sont numérotées 0, 1, 2 sans trou, elles redeviennent une liste. C'est l'inverse de `flatten_json`.

Outil `unflatten_json` de [Toolset](../toolset.md), famille [JSON](../toolset.md#json). Il fonctionne sur votre ordinateur, dans Claude Code.

## Quand utiliser `unflatten_json` ?

- Retrouver la structure d'un fichier de traduction enregistré avec des clés à points.
- Construire le corps d'une requête d'API à partir d'un tableau de champs et de valeurs.
- Revenir au document d'origine après avoir modifié sa version aplatie.

## Comment lancer `unflatten_json` dans Claude Code ?

Décrivez votre besoin, et Claude choisit l'outil :

```text
/toolset rétablis la structure de {"client.nom":"Durand","client.ville":"Lyon"}
/toolset reconstruis le JSON imbriqué de {"a/b":1,"a/c":2}, avec / comme séparateur
```

Ou appelez cet outil directement par son nom :

```text
/toolset unflatten_json {"client.nom":"Durand","client.ville":"Lyon"}
```

## Quels paramètres donner à `unflatten_json` ?

| Paramètre | Valeur | Obligatoire | Description |
|---|---|---|---|
| `text` | texte | L'un des deux | Le contenu lui-même, s'il est court. Donnez `text` ou `path`, pas les deux. |
| `path` | texte | L'un des deux | Le chemin complet du fichier à lire, à la place de `text`. |
| `encoding` | `utf-8`, `utf-16le`, `utf-16be`, `windows-1252` | Non | L'encodage du fichier, seulement avec `path`. Par défaut : `utf-8`. |
| `key_separator` | texte | Non | Le texte qui sépare les niveaux dans les clés. Il doit être celui qui a servi à aplatir le document. Par défaut : `.`. |
| `indent` | `2`, `4`, `tab`, `none` | Non | Le décalage des lignes du résultat : `2`, `4`, `tab` ou `none`. Par défaut : `2`. |
| `output_path` | texte | Non | Le chemin complet d'un nouveau fichier pour le résultat. Un fichier existant n'est jamais remplacé. |

Vous n'avez pas à écrire ces noms : Claude les remplit à partir de votre phrase. S'il manque une valeur obligatoire, il vous la demande.

## Exemple avec `unflatten_json`

Vous demandez : « Rétablis la structure imbriquée de ce JSON : » suivi des clés à points.

Paramètres envoyés :

```json
{
  "text": "{\"client.nom\":\"Durand\",\"client.adresse.ville\":\"Lyon\",\"articles.0\":\"stylo\",\"articles.1\":\"cahier\"}"
}
```

Réponse de l'outil :

```json
{
  "operation": "unflatten_json",
  "assumptions": [
    "Number keys from 0 without a gap were read as a list: \"articles\"."
  ],
  "untrusted_content": "{\n  \"client\": {\n    \"nom\": \"Durand\",\n    \"adresse\": {\n      \"ville\": \"Lyon\"\n    }\n  },\n  \"articles\": [\n    \"stylo\",\n    \"cahier\"\n  ]\n}"
}
```

Le client retrouve son nom et son adresse dans des objets imbriqués. Les clés `articles.0` et `articles.1` forment de nouveau une liste.

## À savoir

- Des clés numérotées qui ne commencent pas à 0 forment un objet, pas une liste : `ventes.2026` donne `{"ventes":{"2026":…}}`, avec un avertissement.
- Une liste avec un trou, comme `a.0` puis `a.2`, est refusée. L'outil indique la position qui manque.
- Une clé ne peut pas être à la fois une valeur et un parent : `a` et `a.b` ensemble provoquent une erreur.

## Questions fréquentes

### Retrouve-t-on toujours le JSON d'origine après l'avoir aplati ?

Presque toujours, si le séparateur est le même. L'exception est un objet dont les clés étaient 0, 1, 2, etc. : il revient sous forme de liste. L'outil nomme les listes qu'il a créées, pour que vous puissiez le vérifier.

### Que faire si mes clés contiennent un point qui n'est pas un niveau ?

Utilisez un autre séparateur pour les niveaux, par exemple `/`, et indiquez-le dans votre demande. Le point reste alors une partie ordinaire du nom.

## Outils proches

- [Aplatir un JSON imbriqué en clés séparées par des points](flatten-json-aplatir-objet-imbrique.md) : `flatten_json`
- [Formater ou minifier un JSON et trier ses clés](format-json-formater-minifier-trier-cles.md) : `format_json`
- [Valider un JSON et trouver l'erreur de syntaxe](validate-syntax-valider-json-trouver-erreur.md) : `validate_syntax`

## Notes de version

### Toolset 2.1, 21 décembre 2026

- Plus rapide quand vous donnez du texte au lieu d'un fichier : l'appel tourne maintenant dans le premier processus, en 130 ms environ au lieu de 220 ms.

---

Toolset 2.3.0, mis à jour le 21 décembre 2026. [Installer Toolset](../toolset.md#installer-toolset) · [Tous les outils](../toolset.md#liste-complète-des-129-outils)
