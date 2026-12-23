---
title: "Décoder un JWT : lire l'en-tête, le contenu et les dates"
description: "Affiche l'en-tête et le contenu d'un jeton JWT, avec ses dates de création et d'expiration lisibles. La signature n'est pas vérifiée, et l'outil le rappelle."
lang: fr
---

[English](../../tools/decode-jwt-json-web-token-payload.md)

# Décoder un JWT : lire l'en-tête, le contenu et les dates

`decode_jwt` lit un jeton JWT et affiche son en-tête, son contenu et ses dates sous une forme lisible. Par exemple, la valeur `iat` 1764576000 devient le 1er décembre 2025 à 8 h UTC. L'outil ne vérifie pas la signature : il montre ce que le jeton déclare, sans prouver que c'est vrai.

Outil `decode_jwt` de [Toolset](../toolset.md), famille [Empreintes et encodages de texte](../toolset.md#empreintes-et-encodages-de-texte). Il fonctionne sur votre ordinateur, dans Claude Code.

## Quand utiliser `decode_jwt` ?

- Comprendre pourquoi une API refuse un jeton : date dépassée, mauvais destinataire ou droit absent.
- Contrôler les informations que votre application place dans ses jetons de test.
- Lire l'algorithme de signature annoncé dans l'en-tête.

## Comment lancer `decode_jwt` dans Claude Code ?

Décrivez votre besoin, et Claude choisit l'outil :

```text
/toolset décode ce JWT de test : eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiI0MiJ9.c2ln
/toolset quel algorithme de signature annonce ce JWT de test ? eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiI0MiJ9.c2ln
```

Ou appelez cet outil directement par son nom :

```text
/toolset decode_jwt eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiI0MiJ9.c2ln
```

## Quels paramètres donner à `decode_jwt` ?

| Paramètre | Valeur | Obligatoire | Description |
|---|---|---|---|
| `token` | texte | Oui | Le jeton entier, avec ses trois parties séparées par des points. |

Vous n'avez pas à écrire ces noms : Claude les remplit à partir de votre phrase. S'il manque une valeur obligatoire, il vous la demande.

## Exemple avec `decode_jwt`

Vous demandez : « Que contient ce jeton JWT de test ? »

Paramètres envoyés :

```json
{
  "token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiI0MiIsIm5hbWUiOiJNYXJpZSBMZXJveSIsImlhdCI6MTc2NDU3NjAwMH0.c2lnbmF0dXJl"
}
```

Réponse de l'outil :

```json
{
  "operation": "decode_jwt",
  "result": {
    "signature_verified": false,
    "issued_at": "2025-12-01T08:00:00.000Z"
  },
  "warnings": [
    "Signature not verified: anyone can write a token with this content."
  ],
  "untrusted_content": {
    "header": {
      "alg": "HS256",
      "typ": "JWT"
    },
    "payload": {
      "sub": "42",
      "name": "Marie Leroy",
      "iat": 1764576000
    }
  }
}
```

Ce jeton fictif concerne l'utilisateur 42, Marie Leroy. Il déclare avoir été créé le 1er décembre 2025 à 8 h UTC. Sa signature n'a pas été contrôlée.

## À savoir

- Ne vous fiez pas au contenu pour accorder un accès : sans contrôle de la signature, n'importe qui peut écrire un jeton semblable.
- Un jeton valide ouvre un accès. Évitez de coller un jeton de production encore actif dans une conversation.
- Les dates sont données en UTC.

## Questions fréquentes

### Le contenu d'un JWT est-il chiffré ?

Non, pas dans un JWT signé ordinaire. Son contenu est seulement encodé en Base64 et se lit sans clé. N'y placez donc ni mot de passe ni donnée confidentielle.

### Que veulent dire iat, nbf et exp dans un JWT ?

`iat` est la date de création, `nbf` la date avant laquelle le jeton n'est pas valable, et `exp` sa date d'expiration. Ce sont des heures Unix en secondes. L'outil les traduit dans `issued_at`, `valid_from` et `expires_at`.

### Comment vérifier la signature d'un JWT ?

Utilisez la bibliothèque JWT de votre serveur, avec la clé attendue et l'algorithme que vous avez choisi. `decode_jwt` ne demande aucune clé et renvoie toujours `signature_verified` à `false`.

## Outils proches

- [Convertir un timestamp Unix en date lisible](unix-timestamp-to-date-lire-heure-unix.md) : `unix_timestamp_to_date`
- [Encoder et décoder en Base64, URL, HTML, hexa ou Morse](convert-encoding-encoder-decoder-base64-url-html.md) : `convert_encoding`
- [Formater ou minifier un JSON et trier ses clés](format-json-formater-minifier-trier-cles.md) : `format_json`

---

Toolset 2.3.0, mis à jour le 21 décembre 2026. [Installer Toolset](../toolset.md#installer-toolset) · [Tous les outils](../toolset.md#liste-complète-des-129-outils)
