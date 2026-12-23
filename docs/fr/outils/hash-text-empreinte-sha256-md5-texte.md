---
title: "Calculer l'empreinte SHA-256 ou MD5 d'un texte"
description: "Calcule l'empreinte exacte d'un texte en SHA-256, SHA-384, SHA-512, SHA-1 ou MD5, en hexadécimal ou en Base64, et signale un espace oublié."
lang: fr
---

[English](../../tools/hash-text-sha256-md5-checksum-digest.md)

# Calculer l'empreinte SHA-256 ou MD5 d'un texte

`hash_text` calcule l'empreinte d'un texte, aussi appelée hash ou condensat, avec SHA-256, SHA-384, SHA-512, SHA-1 ou MD5. Le même texte donne toujours la même empreinte, et une seule lettre changée la transforme. MD5 et SHA-1 ne conviennent pas à la sécurité : gardez-les pour repérer une modification accidentelle.

Outil `hash_text` de [Toolset](../toolset.md), famille [Empreintes et encodages de texte](../toolset.md#empreintes-et-encodages-de-texte). Il fonctionne sur votre ordinateur, dans Claude Code.

## Quand utiliser `hash_text` ?

- Comparer deux textes sans les relire : des empreintes SHA-256 différentes prouvent qu'ils diffèrent.
- Vérifier la valeur attendue par une API, un cache ou un test.
- Reproduire une empreinte MD5 demandée par un ancien système, sans lui confier de rôle de sécurité.

## Comment lancer `hash_text` dans Claude Code ?

Décrivez votre besoin, et Claude choisit l'outil :

```text
/toolset calcule le SHA-256 du texte « Bonjour »
/toolset donne l'empreinte MD5 de « Bonjour » pour un ancien système
```

Ou appelez cet outil directement par son nom :

```text
/toolset hash_text Bonjour sha256
```

## Quels paramètres donner à `hash_text` ?

| Paramètre | Valeur | Obligatoire | Description |
|---|---|---|---|
| `text` | texte | Oui | Le texte exact, lu en UTF-8. Chaque espace et chaque majuscule comptent. |
| `algorithm` | `md5`, `sha1`, `sha256`, `sha384`, `sha512` | Non | La méthode : `sha256`, `sha384` ou `sha512`. `sha1` et `md5` existent pour d'anciens systèmes et ne sont pas sûrs. |
| `algorithms` | liste : `md5`, `sha1`, `sha256`, `sha384`, `sha512` | Non | Plusieurs méthodes pour le même texte, sous forme de liste : `["sha256", "md5"]` donne les deux empreintes. Les méthodes sont `sha256`, `sha384`, `sha512`, `sha1` et `md5`. Donnez `algorithms` ou `algorithm`, pas les deux. Le résultat donne une empreinte pour chaque méthode. |
| `digest_format` | `hex`, `base64` | Non | L'écriture du résultat : `hex` (hexadécimal) ou `base64`. Par défaut : `hex`. |

Vous n'avez pas à écrire ces noms : Claude les remplit à partir de votre phrase. S'il manque une valeur obligatoire, il vous la demande.

## Exemple avec `hash_text`

Vous demandez : « Calcule le SHA-256 du texte “Bonjour” »

Paramètres envoyés :

```json
{
  "text": "Bonjour",
  "algorithm": "sha256"
}
```

Réponse de l'outil :

```json
{
  "operation": "hash_text",
  "result": {
    "algorithm": "sha256",
    "digest_format": "hex",
    "digest": "9172e8eec99f144f72eca9a568759580edadb2cfd154857f07e657569493bc44"
  }
}
```

L'empreinte de « Bonjour » a 64 caractères hexadécimaux. Avec « bonjour » en minuscules, elle serait entièrement différente.

## À savoir

- MD5 et SHA-1 sont cassés pour la sécurité : on sait fabriquer deux contenus différents avec la même empreinte. N'en faites ni une signature ni une protection.
- Pour enregistrer des mots de passe, même SHA-256 seul ne suffit pas. Utilisez une méthode prévue pour cela, comme Argon2 ou bcrypt.
- Le texte que vous écrivez reste visible dans votre conversation. N'y mettez pas de vrai mot de passe.
- Pour un fichier, utilisez `checksum_file`, qui lit ses octets exacts.

## Questions fréquentes

### MD5 est-il encore sûr ?

Non, MD5 n'est plus sûr, et SHA-1 non plus. On peut créer volontairement deux contenus qui ont la même empreinte. Ils restent utilisables pour détecter une erreur de copie, mais choisissez SHA-256 dès qu'une personne malveillante pourrait intervenir.

### Peut-on retrouver un texte à partir de son empreinte SHA-256 ?

Pas par un calcul inverse. En revanche, un texte court ou courant peut être deviné en essayant beaucoup de possibilités. Une empreinte ne suffit donc pas à cacher un prénom, une date ou un mot de passe faible.

### Pourquoi mon empreinte est-elle différente de celle d'un autre outil ?

Le plus souvent, un caractère invisible change tout : un retour à la ligne à la fin, un espace ou un autre encodage. `hash_text` n'ajoute rien au texte et avertit s'il commence ou finit par un espace ou un retour à la ligne.

## Outils proches

- [Vérifier l'empreinte SHA-256 ou MD5 d'un fichier](checksum-file-verifier-empreinte-sha256-md5.md) : `checksum_file`
- [Encoder et décoder en Base64, URL, HTML, hexa ou Morse](convert-encoding-encoder-decoder-base64-url-html.md) : `convert_encoding`
- [Voir les espaces insécables et caractères invisibles](show-whitespace-afficher-espaces-insecables-tabulations.md) : `show_whitespace`

## Notes de version

### Toolset 2, 21 décembre 2026

- Nouveau champ `algorithms` : plusieurs empreintes du même texte en un seul appel.

---

Toolset 2.3.0, mis à jour le 21 décembre 2026. [Installer Toolset](../toolset.md#installer-toolset) · [Tous les outils](../toolset.md#liste-complète-des-129-outils)
