---
title: "Trouver les fichiers en double dans un dossier"
description: "Repère les fichiers au contenu identique dans un ou plusieurs dossiers, même sous des noms différents, et calcule la place à récupérer. Rien n'est effacé."
lang: fr
---

[English](../../tools/find-duplicate-files-identical-content-folder-scan.md)

# Trouver les fichiers en double dans un dossier

`find_duplicate_files` cherche les fichiers au contenu strictement identique dans des dossiers, même s'ils ont des noms ou des dates différents. Il les regroupe, compte les copies en trop et calcule l'espace qu'elles occupent. Par exemple, `compte-rendu.txt` et `copie.txt`, de 238 octets chacun, forment un groupe avec 238 octets à récupérer. L'outil ne supprime rien.

Outil `find_duplicate_files` de [Toolset](../toolset.md), famille [Empreintes et doublons de fichiers](../toolset.md#empreintes-et-doublons-de-fichiers). Il fonctionne sur votre ordinateur, dans Claude Code.

## Quand utiliser `find_duplicate_files` ?

- Faire le tri dans un dossier Téléchargements ou un partage d'équipe rempli de copies.
- Vérifier si des photos ou des documents existent déjà dans une sauvegarde.
- Estimer la place à gagner avant un grand nettoyage.

## Comment lancer `find_duplicate_files` dans Claude Code ?

Décrivez votre besoin, et Claude choisit l'outil :

```text
/toolset trouve les fichiers en double dans C:/Documents/dossier
/toolset cherche les doublons dans C:/Documents et tous ses sous-dossiers
/toolset contrat.pdf et contrat-v2.pdf de C:/Documents ont-ils le même contenu ?
```

Ou appelez cet outil directement par son nom :

```text
/toolset find_duplicate_files C:/Documents/dossier
```

## Quels paramètres donner à `find_duplicate_files` ?

| Paramètre | Valeur | Obligatoire | Description |
|---|---|---|---|
| `paths` | liste : texte | Oui | Les chemins complets des dossiers et des fichiers à comparer. Vous pouvez en donner plusieurs : ils sont comparés tous ensemble. |
| `recursive` | `true` ou `false` | Non | `true` pour chercher aussi dans les sous-dossiers. Par défaut : `false`. |
| `cursor` | nombre entier | Non | La suite d'une longue liste : reprenez la valeur `next_cursor` de la réponse précédente. Claude s'en occupe. |

Vous n'avez pas à écrire ces noms : Claude les remplit à partir de votre phrase. S'il manque une valeur obligatoire, il vous la demande.

## Exemple avec `find_duplicate_files`

Vous demandez : « Trouve les fichiers en double dans C:/Documents/dossier. »

Paramètres envoyés :

```json
{
  "paths": [
    "C:/Documents/dossier"
  ]
}
```

Réponse de l'outil :

```json
{
  "operation": "find_duplicate_files",
  "result": {
    "files_compared": 3,
    "groups_of_duplicates": 1,
    "extra_copies": 1,
    "reclaimable_bytes": 238
  },
  "assumptions": [
    "Files are duplicates when their content is the same (size, then SHA-256). Names and dates do not count."
  ],
  "untrusted_content": {
    "groups": [
      {
        "group": 1,
        "copies": 2,
        "bytes_each": 238,
        "files": [
          "C:/Documents/dossier/compte-rendu.txt",
          "C:/Documents/dossier/copie.txt"
        ]
      }
    ]
  }
}
```

Sur 3 fichiers, deux ont le même contenu : `compte-rendu.txt` et `copie.txt`. En garder un seul libère 238 octets.

## À savoir

- Seul un contenu identique à l'octet près compte. Une photo redimensionnée, ou un document réenregistré dans un autre format, n'est pas un doublon.
- Les fichiers et dossiers dont le nom commence par un point, ainsi que ceux qui peuvent contenir des mots de passe ou des clés, ne sont pas lus. Les liens symboliques ne sont pas suivis.
- Les fichiers vides sont listés à part et ne comptent pas comme des doublons.
- Le calcul s'arrête après 60 secondes. Pour un très gros dossier, procédez par sous-dossier.

## Questions fréquentes

### Comment l'outil sait-il que deux fichiers sont identiques ?

Il compare d'abord leur taille, puis l'empreinte SHA-256 de leur contenu. Les noms et les dates ne comptent pas.

### Quel fichier garder parmi les doublons ?

Leur contenu est le même, donc choisissez selon l'emplacement et le nom. Avant de supprimer une copie, vérifiez qu'aucun logiciel ou raccourci ne l'utilise à cet endroit.

### Comment comparer deux dossiers pour trouver les fichiers communs ?

Donnez les deux dossiers dans la même demande. Les groupes obtenus montrent les fichiers présents des deux côtés, avec leur chemin complet, mais aussi les copies situées dans un même dossier.

## Outils proches

- [Vérifier l'empreinte SHA-256 ou MD5 d'un fichier](checksum-file-verifier-empreinte-sha256-md5.md) : `checksum_file`
- [Supprimer les doublons d'un fichier CSV](handle-duplicates-supprimer-doublons-csv.md) : `handle_duplicates`
- [Comparer deux PDF et trouver les lignes modifiées](compare-text-comparer-deux-versions.md) : `compare_text`

---

Toolset 2.3.0, mis à jour le 21 décembre 2026. [Installer Toolset](../toolset.md#installer-toolset) · [Tous les outils](../toolset.md#liste-complète-des-129-outils)
