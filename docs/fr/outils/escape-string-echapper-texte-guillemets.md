---
title: "Échapper un texte pour JSON : guillemets, retours à la ligne"
description: "Prépare un texte pour le placer dans une chaîne JSON : guillemets, barres obliques inverses, tabulations et retours à la ligne sont échappés."
lang: fr
---

[English](../../tools/escape-string-json-text-quotes-backslashes.md)

# Échapper un texte pour JSON : guillemets, retours à la ligne

`escape_string` transforme un texte ordinaire pour qu'il puisse être placé dans une chaîne JSON sans la casser. Un guillemet devient `\"`, une barre oblique inverse devient `\\` et un retour à la ligne devient `\n`. Par exemple, le chemin `C:\Temp` s'écrit `C:\\Temp` dans un JSON.

Outil `escape_string` de [Toolset](../toolset.md), famille [JSON](../toolset.md#json). Il fonctionne sur votre ordinateur, dans Claude Code.

## Quand utiliser `escape_string` ?

- Placer un message de plusieurs lignes dans le corps d'une requête d'API.
- Écrire un chemin Windows dans un fichier de configuration JSON.
- Insérer du HTML, du SQL ou du code dans une valeur JSON.

## Comment lancer `escape_string` dans Claude Code ?

Décrivez votre besoin, et Claude choisit l'outil :

```text
/toolset échappe ce texte pour JSON : Il a dit "oui"
/toolset échappe C:/Documents/compte-rendu.txt pour JSON, avec les guillemets autour
```

Ou appelez cet outil directement par son nom :

```text
/toolset escape_string C:/Documents/compte-rendu.txt
```

## Quels paramètres donner à `escape_string` ?

| Paramètre | Valeur | Obligatoire | Description |
|---|---|---|---|
| `text` | texte | L'un des deux | Le contenu lui-même, s'il est court. Donnez `text` ou `path`, pas les deux. |
| `path` | texte | L'un des deux | Le chemin complet du fichier à lire, à la place de `text`. |
| `encoding` | `utf-8`, `utf-16le`, `utf-16be`, `windows-1252` | Non | L'encodage du fichier, seulement avec `path`. Par défaut : `utf-8`. |
| `wrap_quotes` | `true` ou `false` | Non | `true` pour ajouter les guillemets au début et à la fin, et obtenir une valeur JSON complète. Par défaut : `false`. |
| `output_path` | texte | Non | Le chemin complet d'un nouveau fichier pour le résultat. Un fichier existant n'est jamais remplacé. |

Vous n'avez pas à écrire ces noms : Claude les remplit à partir de votre phrase. S'il manque une valeur obligatoire, il vous la demande.

## Exemple avec `escape_string`

Vous demandez : « Échappe ce texte pour JSON, avec les guillemets autour : » suivi de deux lignes de texte.

Paramètres envoyés :

```json
{
  "text": "Il dit : \"Oui\"\nDossier : C:\\Temp",
  "wrap_quotes": true
}
```

Réponse de l'outil :

```json
{
  "operation": "escape_string",
  "untrusted_content": "\"Il dit : \\\"Oui\\\"\\nDossier : C:\\\\Temp\""
}
```

Le résultat est une valeur JSON prête à coller. La réponse brute est elle-même en JSON, donc les signes `\` y apparaissent deux fois ; Claude vous montre le texte simple.

## À savoir

- Les accents, le signe € et les émojis ne changent pas : JSON les accepte tels quels en UTF-8.
- N'échappe pas un texte déjà échappé, sinon chaque `\` sera doublé.
- Un retour à la ligne à la fin du fichier est échappé aussi, et l'outil le signale.

## Questions fréquentes

### Quels caractères faut-il échapper dans une chaîne JSON ?

Le guillemet double, la barre oblique inverse et les caractères de contrôle, comme la tabulation et le retour à la ligne. La barre oblique `/` et l'apostrophe n'ont pas besoin d'être échappées.

### Comment écrire un retour à la ligne dans un JSON ?

Avec les deux caractères `\n` à l'intérieur de la chaîne. Un vrai retour à la ligne entre les guillemets rend le JSON incorrect.

## Outils proches

- [Décoder une chaîne JSON échappée en texte lisible](unescape-string-decoder-chaine-echappee.md) : `unescape_string`
- [Encoder et décoder en Base64, URL, HTML, hexa ou Morse](convert-encoding-encoder-decoder-base64-url-html.md) : `convert_encoding`
- [Valider un JSON et trouver l'erreur de syntaxe](validate-syntax-valider-json-trouver-erreur.md) : `validate_syntax`

## Notes de version

### Toolset 2.1, 21 décembre 2026

- Plus rapide quand vous donnez du texte au lieu d'un fichier : l'appel tourne maintenant dans le premier processus, en 130 ms environ au lieu de 220 ms.

---

Toolset 2.3.0, mis à jour le 21 décembre 2026. [Installer Toolset](../toolset.md#installer-toolset) · [Tous les outils](../toolset.md#liste-complète-des-129-outils)
