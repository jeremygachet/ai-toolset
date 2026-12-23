---
title: "Créer des identifiants courts et uniques avec NanoID"
description: "Crée des identifiants aléatoires compacts pour des liens, codes ou références : longueur de 1 à 128 et alphabet au choix, dont un sans 0/O ni 1/l."
lang: fr
---

[English](../../tools/nanoid-short-unique-ids-url-safe.md)

# Créer des identifiants courts et uniques avec NanoID

`nanoid` crée des identifiants aléatoires courts, utilisables dans une adresse web, comme SxeJZHVMUu2y4tuZOxLzZ. Par défaut, chacun a 21 caractères pris parmi les lettres, les chiffres, le tiret et le trait bas. Vous pouvez changer la longueur et l'alphabet, par exemple pour éviter les caractères qui se ressemblent.

Outil `nanoid` de [Toolset](../toolset.md), famille [Tirages et identifiants](../toolset.md#tirages-et-identifiants). Il fonctionne sur votre ordinateur, dans Claude Code.

## Quand utiliser `nanoid` ?

- Créer des liens de partage ou des noms de fichiers courts.
- Donner des références faciles à recopier, sans confusion entre 0 et O.
- Remplacer un UUID quand 36 caractères sont trop longs.

## Comment lancer `nanoid` dans Claude Code ?

Décrivez votre besoin, et Claude choisit l'outil :

```text
/toolset crée 3 codes de 10 caractères sans lettres qui se ressemblent
/toolset génère 2 NanoID
/toolset crée 5 identifiants de 12 caractères avec seulement des lettres minuscules
```

Ou appelez cet outil directement par son nom :

```text
/toolset nanoid 3 10 no_lookalikes
```

## Quels paramètres donner à `nanoid` ?

| Paramètre | Valeur | Obligatoire | Description |
|---|---|---|---|
| `count` | nombre entier | Non | Le nombre d'identifiants, de 1 à 500. Par défaut : 1. |
| `size` | nombre entier | Non | Le nombre de caractères de chacun, de 1 à 128. Par défaut : 21. |
| `alphabet` | `url_safe`, `alphanumeric`, `no_lookalikes`, `hex_lower`, `hex_upper`, `lowercase`, `numbers`, `custom` | Non | Les caractères permis : `url_safe` (lettres, chiffres, _ et -), `alphanumeric` (lettres et chiffres), `no_lookalikes` (sans caractères ressemblants), `hex_lower` et `hex_upper` (hexadécimal), `lowercase` (minuscules), `numbers` (chiffres) ou `custom` (votre liste). Par défaut : `url_safe`. |
| `custom_alphabet` | texte | Non | Votre liste d'au moins 2 caractères ASCII différents. Elle est nécessaire avec `alphabet` à `custom`, et refusée sinon. |

Vous n'avez pas à écrire ces noms : Claude les remplit à partir de votre phrase. S'il manque une valeur obligatoire, il vous la demande.

## Exemple avec `nanoid`

Vous demandez : « Crée 3 codes de 10 caractères sans lettres qui se ressemblent »

Paramètres envoyés :

```json
{
  "count": 3,
  "size": 10,
  "alphabet": "no_lookalikes"
}
```

Réponse de l'outil :

```json
{
  "operation": "nanoid",
  "result": {
    "ids": [
      "mBXHQYJgaU",
      "FVXjbNnehr",
      "ARCnRbarrP"
    ],
    "entropy_bits": 56.1
  }
}
```

Trois codes obtenus lors d'un essai, sans 0, O, 1, I ni l. Un nouvel appel en crée d'autres.

## À savoir

- Plus un identifiant est court, plus le risque de doublon augmente. L'outil avertit si la même valeur sort deux fois dans un appel, mais il ne connaît pas vos identifiants existants.
- Les codes s'affichent dans votre conversation. Pour un mot de passe, utilisez plutôt un gestionnaire de mots de passe.
- Une longue série d'identifiants longs peut dépasser la taille d'une réponse. L'outil dit alors combien en demander.

## Questions fréquentes

### Quelle est la différence entre un NanoID et un UUID ?

Un NanoID est plus court : 21 caractères au lieu de 36, pour un hasard comparable (126 bits contre 122 pour un UUID v4). Le UUID a l'avantage d'un format normalisé, reconnu par beaucoup de bases de données.

### Quelle longueur choisir pour un NanoID ?

Gardez 21 caractères si rien ne vous oblige à raccourcir. Regardez `entropy_bits` pour comparer : 10 caractères de l'alphabet par défaut donnent 60 bits, contre 126 pour 21 caractères. Pour un code court, vérifiez les doublons avant de l'enregistrer.

## Outils proches

- [Générer des UUID v4 ou v7 dans Claude Code](uuid-generer-identifiant-unique-v4-v7.md) : `uuid`
- [Générateur de nombres aléatoires entre deux bornes](random-numbers-tirer-nombres-hasard.md) : `random_numbers`
- [Calculer l'empreinte SHA-256 ou MD5 d'un texte](hash-text-empreinte-sha256-md5-texte.md) : `hash_text`

---

Toolset 2.3.0, mis à jour le 21 décembre 2026. [Installer Toolset](../toolset.md#installer-toolset) · [Tous les outils](../toolset.md#liste-complète-des-129-outils)
