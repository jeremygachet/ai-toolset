---
title: "Vérifier l'empreinte SHA-256 ou MD5 d'un fichier"
description: "Calculez l'empreinte SHA-256, SHA-512, SHA-1 ou MD5 d'un fichier et comparez-la à celle publiée par l'éditeur pour contrôler un téléchargement."
lang: fr
---

[English](../../tools/checksum-file-verify-download-hash-sha256-md5.md)

# Vérifier l'empreinte SHA-256 ou MD5 d'un fichier

`checksum_file` calcule l'empreinte d'un fichier (checksum) en SHA-256, SHA-384, SHA-512, SHA-1 ou MD5, et dit si elle correspond à celle que vous attendez. Deux fichiers identiques ont la même empreinte ; un seul octet différent la change. En SHA-256, elle s'écrit avec 64 caractères hexadécimaux, quelle que soit la taille du fichier.

Outil `checksum_file` de [Toolset](../toolset.md), famille [Empreintes et doublons de fichiers](../toolset.md#empreintes-et-doublons-de-fichiers). Il fonctionne sur votre ordinateur, dans Claude Code.

## Quand utiliser `checksum_file` ?

- Contrôler qu'un logiciel téléchargé est complet et conforme à l'empreinte publiée par son éditeur.
- Vérifier qu'une copie ou une sauvegarde est identique à l'original.
- Noter l'empreinte d'un document livré, pour savoir plus tard si un fichier est bien le même.

## Comment lancer `checksum_file` dans Claude Code ?

Décrivez votre besoin, et Claude choisit l'outil :

```text
/toolset calcule le SHA-256 de C:/Documents/contrat.pdf
/toolset le MD5 de C:/Documents/contrat.pdf est-il 9b60b542e95272b935b53e180aafd1ef ?
```

Ou appelez cet outil directement par son nom :

```text
/toolset checksum_file C:/Documents/contrat.pdf sha256
```

## Quels paramètres donner à `checksum_file` ?

| Paramètre | Valeur | Obligatoire | Description |
|---|---|---|---|
| `path` | texte | Oui | Le chemin complet du fichier à contrôler. Tous les types de fichiers conviennent. |
| `algorithm` | `md5`, `sha1`, `sha256`, `sha384`, `sha512` | Non | La méthode de calcul, la même que celle de l'empreinte attendue. Sans consigne particulière, prenez `sha256`. |
| `algorithms` | liste : `md5`, `sha1`, `sha256`, `sha384`, `sha512` | Non | Plusieurs méthodes à partir d'une seule lecture du fichier, sous forme de liste : `["sha256", "sha1"]` donne les deux sommes. Les méthodes sont `sha256`, `sha384`, `sha512`, `sha1` et `md5`. Donnez `algorithms` ou `algorithm`, pas les deux, et pas avec `expected_hash`. Le résultat donne une somme pour chaque méthode. |
| `expected_hash` | texte | Non | L'empreinte attendue, en hexadécimal, en majuscules ou en minuscules. La réponse contient alors `match` : `true` si elle correspond, `false` sinon. |

Vous n'avez pas à écrire ces noms : Claude les remplit à partir de votre phrase. S'il manque une valeur obligatoire, il vous la demande.

## Exemple avec `checksum_file`

Vous demandez : « Le SHA-256 de C:/Documents/contrat.pdf est-il 9ef2cca5b62c38fd1adfaf226acf595531fd27be49d82baa0099e562be234189 ? »

Paramètres envoyés :

```json
{
  "path": "C:/Documents/contrat.pdf",
  "algorithm": "sha256",
  "expected_hash": "9ef2cca5b62c38fd1adfaf226acf595531fd27be49d82baa0099e562be234189"
}
```

Réponse de l'outil :

```json
{
  "operation": "checksum_file",
  "result": {
    "algorithm": "sha256",
    "hash": "9ef2cca5b62c38fd1adfaf226acf595531fd27be49d82baa0099e562be234189",
    "bytes": 4037,
    "match": true
  }
}
```

`match` vaut `true` : le fichier de 4 037 octets a exactement l'empreinte attendue.

## À savoir

- MD5 et SHA-1 ne sont plus sûrs contre une falsification volontaire. Utilisez-les seulement pour détecter une erreur de copie, ou si c'est la seule empreinte publiée.
- Une empreinte correcte prouve que le fichier est celui décrit, pas qu'il est sans danger. Prenez l'empreinte attendue sur le site officiel.
- L'empreinte attendue doit avoir la longueur de la méthode choisie : 32 caractères en MD5, 40 en SHA-1, 64 en SHA-256, 96 en SHA-384, 128 en SHA-512.

## Questions fréquentes

### Comment savoir quel algorithme a servi pour une empreinte ?

Comptez ses caractères hexadécimaux : 32 correspondent à MD5, 40 à SHA-1, 64 à SHA-256 et 128 à SHA-512 dans la plupart des cas. La page de téléchargement l'indique en général.

### Renommer un fichier change-t-il son empreinte ?

Non. L'empreinte dépend seulement du contenu. Le nom, le dossier et la date de modification n'ont aucun effet.

### Que faire si l'empreinte ne correspond pas ?

N'ouvrez pas le fichier. Vérifiez que vous comparez la bonne version et la bonne méthode, puis téléchargez-le de nouveau depuis le site officiel. Si l'écart persiste, contactez l'éditeur.

## Outils proches

- [Trouver les fichiers en double dans un dossier](find-duplicate-files-trouver-fichiers-en-double.md) : `find_duplicate_files`
- [Calculer l'empreinte SHA-256 ou MD5 d'un texte](hash-text-empreinte-sha256-md5-texte.md) : `hash_text`

## Notes de version

### Toolset 2, 21 décembre 2026

- Nouveau champ `algorithms` : plusieurs empreintes du même fichier, lu une seule fois.

---

Toolset 2.3.0, mis à jour le 21 décembre 2026. [Installer Toolset](../toolset.md#installer-toolset) · [Tous les outils](../toolset.md#liste-complète-des-129-outils)
