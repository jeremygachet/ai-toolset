---
title: "Générateur de fausses données : vos colonnes, 1 000 lignes"
description: "Crée jusqu'à 1 000 lignes de fausses données de test avec vos colonnes : noms, e-mails, adresses, dates, prix. Même graine, mêmes lignes. JSON, CSV ou SQL."
lang: fr
---

[English](../../tools/fake-values-fake-data-generator-columns.md)

# Générateur de fausses données : vos colonnes, 1 000 lignes

`fake_values` crée jusqu'à 1 000 lignes de fausses données, avec les colonnes que vous décrivez. Chaque colonne utilise un générateur de Faker comme `person.fullName`, un gabarit comme `{{person.firstName}}.{{person.lastName}}@example.com`, une liste où piocher ou des choix pondérés. Avec une `seed`, les lignes sont les mêmes à chaque fois. Le résultat est en JSON, CSV ou SQL.

Outil `fake_values` de [Toolset](../toolset.md), famille [Fausses données de test](../toolset.md#fausses-données-de-test). Il fonctionne sur votre ordinateur, dans Claude Code.

## Quand utiliser `fake_values` ?

- Remplir une base de test avec des lignes réalistes, dans la langue de vos utilisateurs.
- Préparer un tableau de démonstration ou une réponse d'API factice sans utiliser de vrais clients.
- Refaire les mêmes lignes pour un rapport de bogue ou un test, grâce à la graine.

## Comment lancer `fake_values` dans Claude Code ?

Décrivez votre besoin, et Claude choisit l'outil :

```text
/toolset crée 20 lignes avec id, nom complet et e-mail, en français
/toolset donne-moi 50 utilisateurs de test en INSERT SQL pour la table users
/toolset crée 100 commandes dont 70 % sont payées, en CSV
```

Ou appelez cet outil directement par son nom :

```text
/toolset fake_values '{"id":"string.uuid","name":"person.fullName","email":{"template":"{{person.firstName}}.{{person.lastName}}@example.com"}}' count=3 seed=1
```

## Quels paramètres donner à `fake_values` ?

| Paramètre | Valeur | Obligatoire | Description |
|---|---|---|---|
| `columns` | objet | Oui | Les colonnes, de 1 à 30, sous la forme `{"nom de colonne": comment la remplir}`. Une colonne est `"module.méthode"` comme `"internet.email"`, ou `{"method": "number.int", "options": {"min": 1, "max": 9}}`, ou `{"template": "{{person.firstName}} {{person.lastName}}"}`, ou `{"pick": ["a", "b"]}`, ou `{"weighted": [{"value": "payée", "weight": 7}, {"value": "ouverte", "weight": 3}]}`. |
| `count` | nombre entier | Non | Le nombre de lignes, de 1 à 1 000. Par défaut : 10. |
| `locale` | `en`, `fr`, `de`, `es`, `it`, `nl`, `pt_BR` | Non | La langue des noms, des lieux et des numéros de téléphone : `en`, `fr`, `de`, `es`, `it`, `nl` ou `pt_BR`. Par défaut : `en`. |
| `seed` | nombre entier | Non | Un nombre entier. La même graine, avec les mêmes autres valeurs, donne les mêmes lignes. Sans graine, les lignes changent à chaque appel. |
| `ref_date` | texte | Non | La date à partir de laquelle on compte « dans le passé » et « dans le futur », par exemple `2026-01-31`. Avec une `seed` et sans `ref_date`, c'est le `2026-01-01`. |
| `format` | `json`, `csv`, `sql` | Non | La forme des lignes : `json` pour une liste d'objets, `csv` pour un tableau, `sql` pour des instructions INSERT. Par défaut : `json`. |
| `table` | texte | Non | Seulement avec `format` à `sql` : le nom de la table, par exemple `public.users`. Par défaut : `fake_data`. |
| `output_path` | texte | Non | Le chemin complet d'un nouveau fichier pour les lignes, quand elles ne tiennent pas dans une seule réponse. Un fichier existant n'est jamais remplacé. |
| `unique` | liste : texte | Non | Les noms des colonnes dont les valeurs doivent toutes différer. Si une colonne ne peut pas donner autant de valeurs, l'outil le dit au lieu d'en répéter une. |

Vous n'avez pas à écrire ces noms : Claude les remplit à partir de votre phrase. S'il manque une valeur obligatoire, il vous la demande.

## Exemple avec `fake_values`

Vous demandez : « Crée 3 lignes avec un id, un nom complet et un e-mail, avec la graine 1 »

Paramètres envoyés :

```json
{
  "columns": {
    "id": "string.uuid",
    "name": "person.fullName",
    "email": {
      "template": "{{person.firstName}}.{{person.lastName}}@example.com"
    }
  },
  "count": 3,
  "seed": 1
}
```

Réponse de l'outil :

```json
{
  "operation": "fake_values",
  "result": {
    "rows": 3,
    "columns": [
      "id",
      "name",
      "email"
    ],
    "format": "json",
    "locale": "en",
    "seed": 1
  },
  "assumptions": [
    "The same seed, locale, ref_date and columns give the same rows. Dates are relative to 2026-01-01T00:00:00Z, because ref_date was not given."
  ],
  "untrusted_content": [
    {
      "id": "6b042125-686a-43e0-8a68-23cf5bee102e",
      "name": "Kenyatta Halvorson",
      "email": "Olaf.Goyette@example.com"
    },
    {
      "id": "c17e4420-a347-4092-b9b1-6b608a8f9e22",
      "name": "Tess Rolfson",
      "email": "Ole.Tremblay@example.com"
    },
    {
      "id": "6fa91f79-63e9-4095-b8e5-e90ebf22eb1c",
      "name": "Buck Balistreri",
      "email": "Kiara.Casper@example.com"
    }
  ]
}
```

Avec la graine 1, un nouvel appel donne les trois mêmes lignes.

## À savoir

- Seuls les générateurs de données de Faker sont permis, comme person, internet, location, company, finance, commerce, date, lorem, phone et number. Tout autre nom est refusé, et la réponse dit comment voir ceux qui sont permis.
- Une réponse tient dans environ 19 700 caractères. Si les lignes sont trop nombreuses, l'outil dit combien tiennent, ou vous donnez `output_path` pour les écrire dans un nouveau fichier.
- Les valeurs sont inventées. Un nom, un e-mail ou un numéro de téléphone peut ressembler à un vrai : ne les utilisez pas comme de vraies données.
- Les IBAN et les numéros de carte ont des clés de contrôle correctes, mais ce ne sont pas de vrais comptes.

## Questions fréquentes

### Comment obtenir toujours les mêmes fausses données ?

Donnez une `seed`, un nombre entier. Avec la même graine, les mêmes colonnes et la même `ref_date`, les lignes sont identiques. Sans `ref_date`, les dates sont comptées à partir du 1er janvier 2026.

### En quoi est-ce différent de fake_dataset ?

`fake_dataset` donne un tableau tout fait, comme des utilisateurs ou des commandes, avec des colonnes cohérentes entre elles. `fake_values` sert pour votre propre tableau : vous choisissez chaque colonne.

### Puis-je choisir la langue des noms ?

Oui. `locale` accepte `en`, `fr`, `de`, `es`, `it`, `nl` et `pt_BR`. Elle change les noms, les rues, les villes et les numéros de téléphone.

## Outils proches

- [Faux jeux de données : personnes, utilisateurs, commandes, logs](fake-dataset-faux-jeux-de-donnees-clients-commandes.md) : `fake_dataset`
- [Transformer du CSV ou du JSON en INSERT ou en listes IN](data-to-sql-csv-json-vers-sql-insert.md) : `data_to_sql`
- [Convertir un JSON imbriqué en CSV pour Excel](json-to-csv-convertir-donnees-excel.md) : `json_to_csv`
- [Générateur de nombres aléatoires entre deux bornes](random-numbers-tirer-nombres-hasard.md) : `random_numbers`

## Notes de version

### Toolset 2.3, 21 décembre 2026

- Plus léger : le programme n'embarque plus que les 7 langues que l'outil parle.

### Toolset 2.2, 21 décembre 2026

- Nouvel outil.

---

Toolset 2.3.0, mis à jour le 21 décembre 2026. [Installer Toolset](../toolset.md#installer-toolset) · [Tous les outils](../toolset.md#liste-complète-des-129-outils)
