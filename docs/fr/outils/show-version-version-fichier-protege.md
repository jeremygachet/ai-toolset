---
title: "Connaître la version d'un PDF et savoir s'il est protégé"
description: "Lisez la version d'un fichier PDF (1.4, 1.7, 2.0), vérifiez s'il est chiffré, s'il semble coupé et s'il est préparé pour un affichage rapide sur le web."
lang: fr
---

[English](../../tools/show-version-pdf-format-encryption-check.md)

# Connaître la version d'un PDF et savoir s'il est protégé

`show_version` lit la version du format PDF d'un fichier et dit s'il est chiffré, c'est-à-dire protégé. Il contrôle aussi la marque de fin et donne la taille en octets. Par exemple, un contrat peut être en version 1.7, non chiffré, avec un poids de 4 037 octets.

Outil `show_version` de [Toolset](../toolset.md), famille [Lire un PDF](../toolset.md#lire-un-pdf). Il fonctionne sur votre ordinateur, dans Claude Code.

## Quand utiliser `show_version` ?

- Vérifier qu'un fichier respecte la version demandée par un portail ou un imprimeur.
- Savoir pourquoi un autre outil refuse un PDF : chiffrement ou fichier coupé.
- Contrôler un téléchargement qui semble incomplet.

## Comment lancer `show_version` dans Claude Code ?

Décrivez votre besoin, et Claude choisit l'outil :

```text
/toolset quelle est la version de C:/Documents/contrat.pdf ?
/toolset C:/Documents/contrat.pdf est-il protégé ?
```

Ou appelez cet outil directement par son nom :

```text
/toolset show_version C:/Documents/contrat.pdf
```

## Quels paramètres donner à `show_version` ?

| Paramètre | Valeur | Obligatoire | Description |
|---|---|---|---|
| `path` | texte | Oui | Le chemin complet du PDF. Un fichier protégé par un mot de passe est accepté, et ce mot de passe n'est pas demandé. |

Vous n'avez pas à écrire ces noms : Claude les remplit à partir de votre phrase. S'il manque une valeur obligatoire, il vous la demande.

## Exemple avec `show_version`

Vous demandez : « Ce contrat est-il protégé, et quelle est sa version ? »

Paramètres envoyés :

```json
{
  "path": "C:/Documents/contrat.pdf"
}
```

Réponse de l'outil :

```json
{
  "operation": "show_version",
  "result": {
    "header_version": "1.7",
    "effective_version": "1.7",
    "is_encrypted": false,
    "has_eof_marker": true,
    "is_linearized": false,
    "has_xref_stream": false,
    "file_size_bytes": 4037
  }
}
```

Le fichier est en version 1.7 et n'est pas chiffré. Sa marque de fin est présente.

## À savoir

- `is_encrypted` peut valoir `true` pour un fichier qui s'ouvre sans mot de passe, mais dont l'impression ou la copie est limitée.
- `header_version` est la version écrite au début du fichier. `effective_version` est celle qui compte, car un PDF peut en déclarer une plus récente à l'intérieur.
- L'outil ne contrôle pas la conformité à PDF/A, et ne retire aucune protection.

## Questions fréquentes

### Quelle est la dernière version du format PDF ?

C'est PDF 2.0, décrit par la norme ISO 32000-2. La version 1.7, décrite par la norme ISO 32000-1, reste très courante.

### Que veut dire « linéarisé » pour un PDF ?

Un PDF linéarisé est organisé pour afficher sa première page dans un navigateur avant la fin du téléchargement. `is_linearized` indique si c'est le cas.

## Outils proches

- [Lire les métadonnées d'un PDF : auteur, dates, polices, poids](inspect-all-metadonnees-proprietes-completes.md) : `inspect_all`
- [Lister les signets d'un PDF, ses champs et pièces jointes](show-structure-signets-pieces-jointes-balisage.md) : `show_structure`
- [Vérifier l'empreinte SHA-256 ou MD5 d'un fichier](checksum-file-verifier-empreinte-sha256-md5.md) : `checksum_file`

---

Toolset 2.3.0, mis à jour le 21 décembre 2026. [Installer Toolset](../toolset.md#installer-toolset) · [Tous les outils](../toolset.md#liste-complète-des-129-outils)
