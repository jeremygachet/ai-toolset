---
title: "Décoder une chaîne JSON échappée en texte lisible"
description: "Rendez lisible un texte rempli de \\n, de guillemets échappés et de codes comme \\u00e9, copié d'un journal, d'une API ou d'un fichier JSON."
lang: fr
---

[English](../../tools/unescape-string-decode-escaped-text-unicode.md)

# Décoder une chaîne JSON échappée en texte lisible

`unescape_string` retrouve le texte normal d'une chaîne JSON échappée. Les `\n` redeviennent des retours à la ligne, les `\"` des guillemets et les codes Unicode des lettres : `caf\u00e9` donne « café ». Les guillemets placés autour du texte, s'il y en a, sont retirés.

Outil `unescape_string` de [Toolset](../toolset.md), famille [JSON](../toolset.md#json). Il fonctionne sur votre ordinateur, dans Claude Code.

## Quand utiliser `unescape_string` ?

- Lire un message d'erreur copié d'un journal, écrit sur une seule ligne avec des `\n`.
- Récupérer un texte long stocké dans un champ JSON.
- Comprendre des codes comme `\u00e9` ou `\u20ac` dans un export.

## Comment lancer `unescape_string` dans Claude Code ?

Décrivez votre besoin, et Claude choisit l'outil :

```text
/toolset décode cette chaîne JSON : Bonjour\nvoici le caf\u00e9
/toolset rends lisible ce message : "Erreur \"disque plein\"\nFichier C:\\Temp\\a.log"
```

Ou appelez cet outil directement par son nom :

```text
/toolset unescape_string "caf\u00e9 \u00e0 3 \u20ac"
```

## Quels paramètres donner à `unescape_string` ?

| Paramètre | Valeur | Obligatoire | Description |
|---|---|---|---|
| `text` | texte | L'un des deux | Le contenu lui-même, s'il est court. Donnez `text` ou `path`, pas les deux. |
| `path` | texte | L'un des deux | Le chemin complet du fichier à lire, à la place de `text`. |
| `encoding` | `utf-8`, `utf-16le`, `utf-16be`, `windows-1252` | Non | L'encodage du fichier, seulement avec `path`. Par défaut : `utf-8`. |
| `output_path` | texte | Non | Le chemin complet d'un nouveau fichier pour le résultat. Un fichier existant n'est jamais remplacé. |

Vous n'avez pas à écrire ces noms : Claude les remplit à partir de votre phrase. S'il manque une valeur obligatoire, il vous la demande.

## Exemple avec `unescape_string`

Vous demandez : « Décode cette chaîne JSON : » suivi de `Ligne 1\nLigne 2 : \"caf\u00e9\"`

Paramètres envoyés :

```json
{
  "text": "Ligne 1\\nLigne 2 : \\\"caf\\u00e9\\\""
}
```

Réponse de l'outil :

```json
{
  "operation": "unescape_string",
  "untrusted_content": "Ligne 1\nLigne 2 : \"café\""
}
```

Le texte a deux lignes, et la seconde contient le mot « café » entre guillemets. Dans les blocs ci-dessus, qui sont en JSON, chaque `\` du texte d'origine est écrit deux fois.

## À savoir

- L'outil décode une chaîne, pas un document JSON entier. Pour extraire un champ d'un document, utilisez `query_path`.
- Une séquence inconnue de JSON, comme `\q`, ou un guillemet non échappé au milieu du texte provoque une erreur avec sa position.
- Un seul niveau est décodé à chaque appel. Un texte échappé deux fois demande deux passages.

## Questions fréquentes

### Que veut dire \u00e9 dans un texte ?

C'est le code Unicode de la lettre « é », écrit avec des caractères simples. De même, `\u00e0` est « à » et `\u20ac` est le signe « € ».

### Pourquoi vois-je des doubles barres obliques inverses dans un JSON ?

Parce que la barre oblique inverse annonce un caractère spécial et doit donc être doublée pour être lue telle quelle. `C:\\Temp` dans un JSON représente le chemin `C:\Temp`.

## Outils proches

- [Échapper un texte pour JSON : guillemets, retours à la ligne](escape-string-echapper-texte-guillemets.md) : `escape_string`
- [Encoder et décoder en Base64, URL, HTML, hexa ou Morse](convert-encoding-encoder-decoder-base64-url-html.md) : `convert_encoding`
- [Identifier un caractère Unicode, même invisible](inspect-unicode-caracteres-invisibles-code-point.md) : `inspect_unicode`

## Notes de version

### Toolset 2.1, 21 décembre 2026

- Plus rapide quand vous donnez du texte au lieu d'un fichier : l'appel tourne maintenant dans le premier processus, en 130 ms environ au lieu de 220 ms.

---

Toolset 2.3.0, mis à jour le 21 décembre 2026. [Installer Toolset](../toolset.md#installer-toolset) · [Tous les outils](../toolset.md#liste-complète-des-129-outils)
