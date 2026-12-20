---
title: "Générer des UUID v4 ou v7 dans Claude Code"
description: "Crée jusqu'à 500 identifiants UUID d'un coup, au hasard (v4) ou classés par date de création (v7), avec ou sans tirets, en majuscules ou en URN."
lang: fr
---

[English](../../tools/uuid-unique-identifiers-v4-v7.md)

# Générer des UUID v4 ou v7 dans Claude Code

`uuid` crée des identifiants uniques au format UUID, comme 8cc7ac65-c632-4d54-a92f-d8b1bc68520b. Il fait des UUID v4, entièrement aléatoires, des UUID v7, qui se classent dans l'ordre de leur création, et l'UUID nul, rempli de zéros. Tu peux en demander jusqu'à 500 et choisir leur présentation.

Outil `uuid` de [Toolset](../toolset.md), famille [Tirages et identifiants](../toolset.md#tirages-et-identifiants). Il fonctionne sur ton ordinateur, dans Claude Code.

## Quand utiliser `uuid` ?

- Donner une clé à des lignes de base de données ou à des fichiers d'import.
- Préparer des identifiants pour des tests ou une documentation d'API.
- Nommer un fichier ou une ressource sans risque pratique de doublon.

## Comment lancer `uuid` dans Claude Code ?

Décris ce que tu veux, et Claude choisit l'outil :

```text
/toolset crée 2 UUID v4
/toolset donne-moi 10 UUID v7 pour une table
/toolset génère un UUID en majuscules
```

Ou appelle cet outil directement par son nom :

```text
/toolset uuid v4 2
```

## Quels paramètres donner à `uuid` ?

| Paramètre | Valeur | Obligatoire | Description |
|---|---|---|---|
| `version` | `v4`, `v7`, `nil` | Non | `v4` pour un identifiant au hasard, `v7` pour un identifiant qui commence par la date de création, `nil` pour l'UUID rempli de zéros. Par défaut : `v4`. |
| `count` | nombre entier | Non | Le nombre d'identifiants, de 1 à 500. Par défaut : 1. |
| `format` | `standard`, `uppercase`, `no_hyphens`, `braces`, `urn` | Non | La présentation : `standard`, `uppercase` (majuscules), `no_hyphens` (sans tirets), `braces` (entre accolades) ou `urn` (avec `urn:uuid:` devant). Par défaut : `standard`. |

Tu n'as pas à écrire ces noms : Claude les remplit à partir de ta phrase. S'il manque une valeur obligatoire, il te la demande.

## Exemple avec `uuid`

Tu demandes : « Crée 2 UUID v4 »

Paramètres envoyés :

```json
{
  "version": "v4",
  "count": 2
}
```

Réponse de l'outil :

```json
{
  "operation": "uuid",
  "result": {
    "uuids": [
      "8cc7ac65-c632-4d54-a92f-d8b1bc68520b",
      "3ac4c1ed-233a-4ea0-8e3a-5b6263dad00b"
    ]
  }
}
```

Deux identifiants différents, obtenus lors d'un essai. Un nouvel appel en crée d'autres : ne recopie pas ceux-ci.

## À savoir

- Un UUID v7 révèle le moment de sa création. Choisis v4 si cette information doit rester cachée.
- Un UUID sert à identifier, pas à protéger un accès. Ne l'utilise pas comme mot de passe.
- Les versions 1, 3, 5 et 6 ne sont pas proposées.
- Avec le format `urn`, 500 identifiants dépassent la taille d'une réponse. L'outil indique alors combien en demander.

## Questions fréquentes

### Faut-il choisir un UUID v4 ou v7 pour une base de données ?

Choisis v7 si l'ordre de création t'est utile : ses valeurs augmentent avec le temps, ce qui aide souvent les index. Choisis v4 si l'identifiant ne doit rien dire de sa date.

### Deux UUID peuvent-ils être identiques ?

En théorie oui, en pratique presque jamais. Un UUID v4 contient 122 bits tirés au hasard, ce qui rend un doublon extrêmement improbable.

## Outils proches

- [Créer des identifiants courts et uniques avec NanoID](nanoid-identifiants-courts-url.md) : `nanoid`
- [Calculer l'empreinte SHA-256 ou MD5 d'un texte](hash-text-empreinte-sha256-md5-texte.md) : `hash_text`
- [Générer des noms fictifs pour des tests ou des maquettes](random-names-noms-fictifs-personnes.md) : `random_names`

---

Toolset 0.1.0, mis à jour le 20 décembre 2026. [Installer Toolset](../toolset.md#installer-toolset) · [Tous les outils](../toolset.md#liste-complète-des-118-outils)
