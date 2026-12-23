---
title: "Extraire les adresses e-mail et les liens d'un texte"
description: "Relève toutes les adresses e-mail, les liens, les hashtags ou les mentions d'un texte ou d'un fichier, sans doublon, et les enregistre dans une liste."
lang: fr
---

[English](../../tools/extract-items-emails-links-hashtags-mentions.md)

# Extraire les adresses e-mail et les liens d'un texte

`extract_items` relève dans un texte toutes les adresses e-mail, tous les liens, tous les hashtags ou toutes les mentions. Dans un compte rendu où marie.leroy@exemple.fr apparaît deux fois et support@exemple.fr une fois, il trouve 3 adresses, dont 2 différentes. La liste peut être triée et enregistrée dans un nouveau fichier.

Outil `extract_items` de [Toolset](../toolset.md), famille [Compter et analyser un texte](../toolset.md#compter-et-analyser-un-texte). Il fonctionne sur votre ordinateur, dans Claude Code.

## Quand utiliser `extract_items` ?

- Retrouver les contacts cités dans un compte rendu ou un long échange.
- Lister les liens d'un document avant de les vérifier.
- Compter les hashtags ou les comptes cités dans des publications.

## Comment lancer `extract_items` dans Claude Code ?

Décrivez votre besoin, et Claude choisit l'outil :

```text
/toolset relève les e-mails de C:/Documents/compte-rendu.txt, sans doublon
/toolset liste tous les liens de C:/Documents/compte-rendu.txt
/toolset trouve les mentions dans : Merci @anna_b et @paul.r !
```

Ou appelez cet outil directement par son nom :

```text
/toolset extract_items C:/Documents/compte-rendu.txt emails
```

## Quels paramètres donner à `extract_items` ?

| Paramètre | Valeur | Obligatoire | Description |
|---|---|---|---|
| `text` | texte | L'un des deux | Le contenu lui-même, s'il est court. Donnez `text` ou `path`, pas les deux. |
| `path` | texte | L'un des deux | Le chemin complet du fichier à lire, à la place de `text`. |
| `encoding` | `utf-8`, `utf-16le`, `utf-16be`, `windows-1252` | Non | L'encodage du fichier, seulement avec `path`. Par défaut : `utf-8`. |
| `kind` | `emails`, `urls`, `hashtags`, `mentions` | Non | Ce qu'il faut relever : `emails` (adresses e-mail), `urls` (liens), `hashtags` ou `mentions` (comptes précédés de @). |
| `kinds` | liste : `emails`, `urls`, `hashtags`, `mentions` | Non | Plusieurs types d'une seule lecture du texte, sous forme de liste : `["emails", "urls"]` donne les adresses et les liens, et le résultat est donné pour chaque type. Les types sont `emails`, `urls`, `hashtags` et `mentions`. Indiquez `kinds` ou `kind`, pas les deux. Pas de `cursor` ici : pour les longues listes, utilisez `output_path`, où une ligne `[kind]` précède les éléments de chaque type. |
| `deduplicate` | `true` ou `false` | Non | `true` pour lister chaque élément une seule fois, avec son nombre d'apparitions. Par défaut : `false`. |
| `sort` | `appearance`, `asc`, `desc` | Non | L'ordre : `appearance` (celui du texte), `asc` (de A à Z) ou `desc` (de Z à A). Par défaut : `appearance`. |
| `case_sensitive` | `true` ou `false` | Non | `true` pour distinguer majuscules et minuscules. Par défaut : `false`. Refusé pour les liens, où les majuscules comptent toujours. |
| `include_www` | `true` ou `false` | Non | Seulement pour les liens : `false` pour ignorer ceux qui commencent par `www.` sans `http`. Par défaut : `true`. |
| `cursor` | nombre entier | Non | La position où reprendre une longue liste : la valeur `next_cursor` de la réponse précédente. À ne pas donner avec `output_path`. |
| `output_path` | texte | Non | Le chemin complet d'un nouveau fichier texte pour la liste entière, un élément par ligne. Un fichier existant n'est jamais remplacé. |

Vous n'avez pas à écrire ces noms : Claude les remplit à partir de votre phrase. S'il manque une valeur obligatoire, il vous la demande.

## Exemple avec `extract_items`

Vous demandez : « Relève les e-mails de C:/Documents/compte-rendu.txt, sans doublon »

Paramètres envoyés :

```json
{
  "path": "C:/Documents/compte-rendu.txt",
  "kind": "emails",
  "deduplicate": true
}
```

Réponse de l'outil :

```json
{
  "operation": "extract_items",
  "result": {
    "found": 3,
    "unique": 2
  },
  "assumptions": [
    "An address is returned whole or left out, never shortened.",
    "For unique and deduplicate, capital letters make no difference."
  ],
  "untrusted_content": {
    "items": [
      {
        "item": "marie.leroy@exemple.fr",
        "count": 2
      },
      {
        "item": "support@exemple.fr",
        "count": 1
      }
    ]
  }
}
```

Le fichier contient 3 adresses, dont 2 différentes : celle de Marie Leroy, citée deux fois, et celle du support.

## À savoir

- L'outil lit les adresses sans vérifier qu'elles existent ni que les liens fonctionnent.
- Un lien doit commencer par `http://`, `https://` ou `www.`. Un domaine seul, comme exemple.fr, n'est pas relevé.
- Une adresse avec un accent avant le signe @ est laissée de côté et signalée dans une note.
- Un numéro comme #123 est relevé avec les hashtags.

## Questions fréquentes

### Comment extraire les adresses e-mail d'un PDF ?

En deux étapes : `extract_text` enregistre le texte du PDF dans un fichier, puis `extract_items` y relève les adresses. Demandez les deux dans la même phrase, et Claude les enchaîne. Un PDF scanné sans texte ne donnera rien.

### Comment supprimer les doublons d'une liste d'e-mails ?

Mettez votre liste dans un fichier texte et demandez les e-mails « sans doublon ». Les adresses qui ne diffèrent que par les majuscules sont réunies, et l'outil indique combien de fois chacune apparaît.

## Outils proches

- [Extraire le texte d'un PDF, en entier ou page par page](extract-text-extraire-texte-pages.md) : `extract_text`
- [Compter les mots et les caractères d'un texte ou d'un fichier](count-text-compter-mots-caracteres-texte.md) : `count_text`
- [Supprimer les doublons d'un fichier CSV](handle-duplicates-supprimer-doublons-csv.md) : `handle_duplicates`

## Notes de version

### Toolset 2.1, 21 décembre 2026

- Plus rapide quand vous donnez du texte au lieu d'un fichier : l'appel tourne maintenant dans le premier processus, en 130 ms environ au lieu de 220 ms.

### Toolset 2, 21 décembre 2026

- Nouveau champ `kinds` : plusieurs sortes d'éléments en une seule lecture du texte.

---

Toolset 2.3.0, mis à jour le 21 décembre 2026. [Installer Toolset](../toolset.md#installer-toolset) · [Tous les outils](../toolset.md#liste-complète-des-129-outils)
