---
title: "Faux jeux de données : personnes, utilisateurs, commandes, logs"
description: "Crée jusqu'à 1 000 lignes d'un faux jeu de données tout fait : personnes, clients, utilisateurs, entreprises, commandes, transactions ou logs. JSON, CSV ou SQL."
lang: fr
---

[English](../../tools/fake-dataset-fake-dataset-people-orders-logs.md)

# Faux jeux de données : personnes, utilisateurs, commandes, logs

`fake_dataset` crée jusqu'à 1 000 lignes d'un tableau tout fait : personnes, clients, utilisateurs, entreprises, adresses, produits, commandes, transactions, articles de blog ou lignes de journal. Les colonnes sont cohérentes entre elles : un e-mail reprend les noms de la personne et le total d'une commande tombe juste. Vous choisissez la langue, et une `seed` redonne les mêmes lignes.

Outil `fake_dataset` de [Toolset](../toolset.md), famille [Fausses données de test](../toolset.md#fausses-données-de-test). Il fonctionne sur votre ordinateur, dans Claude Code.

## Quand utiliser `fake_dataset` ?

- Remplir une base de développement ou de démonstration en une seule demande.
- Obtenir une liste de clients en français, en allemand ou en espagnol pour tester un écran ou un import.
- Écrire de faux journaux de serveur web pour essayer un outil d'analyse de logs.

## Comment lancer `fake_dataset` dans Claude Code ?

Décrivez votre besoin, et Claude choisit l'outil :

```text
/toolset crée 10 faux clients français en tableau
/toolset crée 50 utilisateurs en SQL pour la table app_users
/toolset crée 40 lignes de log d'un serveur web, graine 7
```

Ou appelez cet outil directement par son nom :

```text
/toolset fake_dataset people count=5 locale=fr seed=1
```

## Quels paramètres donner à `fake_dataset` ?

| Paramètre | Valeur | Obligatoire | Description |
|---|---|---|---|
| `preset` | `people`, `customers`, `users`, `companies`, `addresses`, `products`, `orders`, `transactions`, `blog_posts`, `log_lines` | Oui | Le jeu de données. `people` : id, first_name, last_name, email, gender, birth_date, phone, job_title. `customers` : des personnes avec une adresse postale et une date de création. `users` : nom d'utilisateur, e-mail, empreinte de mot de passe, rôle et date de création. `companies` : nom, secteur, site web, e-mail, téléphone, adresse, effectif, année de création. `addresses` : rue, code postal, ville, région, pays, latitude, longitude. `products` : sku, nom, catégorie, description, prix, stock. `orders` : client, statut, date, produit, quantité, prix unitaire, total. `transactions` : date, IBAN, numéro de carte, type, contrepartie, montant, devise. `blog_posts` : titre, slug, auteur, date, statut, étiquettes, extrait, texte. `log_lines` : horodatage, niveau, service, hôte, ip, méthode, chemin, statut, durée en ms, message. |
| `count` | nombre entier | Non | Le nombre de lignes, de 1 à 1 000. Par défaut : 10. |
| `locale` | `en`, `fr`, `de`, `es`, `it`, `nl`, `pt_BR` | Non | La langue des noms, des lieux et des numéros de téléphone : `en`, `fr`, `de`, `es`, `it`, `nl` ou `pt_BR`. Par défaut : `en`. |
| `seed` | nombre entier | Non | Un nombre entier. La même graine, avec les mêmes autres valeurs, donne les mêmes lignes. Sans graine, les lignes changent à chaque appel. |
| `ref_date` | texte | Non | La date à partir de laquelle on compte « dans le passé » et « dans le futur », par exemple `2026-01-31`. Avec une `seed` et sans `ref_date`, c'est le `2026-01-01`. |
| `format` | `json`, `csv`, `sql` | Non | La forme des lignes : `json` pour une liste d'objets, `csv` pour un tableau, `sql` pour des instructions INSERT. Par défaut : `json`. |
| `table` | texte | Non | Seulement avec `format` à `sql` : le nom de la table, par exemple `public.users`. Par défaut : `fake_data`. |
| `output_path` | texte | Non | Le chemin complet d'un nouveau fichier pour les lignes, quand elles ne tiennent pas dans une seule réponse. Un fichier existant n'est jamais remplacé. |

Vous n'avez pas à écrire ces noms : Claude les remplit à partir de votre phrase. S'il manque une valeur obligatoire, il vous la demande.

## Exemple avec `fake_dataset`

Vous demandez : « Crée 5 fausses personnes françaises, avec la graine 1 »

Paramètres envoyés :

```json
{
  "preset": "people",
  "count": 5,
  "locale": "fr",
  "seed": 1
}
```

Réponse de l'outil :

```json
{
  "operation": "fake_dataset",
  "result": {
    "rows": 5,
    "columns": [
      "id",
      "first_name",
      "last_name",
      "email",
      "gender",
      "birth_date",
      "phone",
      "job_title"
    ],
    "format": "json",
    "locale": "fr",
    "seed": 1
  },
  "assumptions": [
    "The same seed, locale, ref_date and columns give the same rows. Dates are relative to 2026-01-01T00:00:00Z, because ref_date was not given.",
    "Names and places come from the fr locale; what it does not have comes from English."
  ],
  "untrusted_content": [
    {
      "id": "6b042125-686a-43e0-8a68-23cf5bee102e",
      "first_name": "Constance",
      "last_name": "Michel",
      "email": "constance.michel@example.net",
      "gender": "Femme",
      "birth_date": "1992-04-05",
      "phone": "0772714922",
      "job_title": "Manager de configuration mondial"
    },
    {
      "id": "3470929b-16b6-408a-b8f9-e22c62e5cbe9",
      "first_name": "Sophie",
      "last_name": "Mercier",
      "email": "sophie.mercier@example.org",
      "gender": "Femme",
      "birth_date": "2004-10-25",
      "phone": "+33 754295063",
      "job_title": "Analyste de l'identité futur"
    },
    {
      "id": "e90ebf22-eb1c-4ceb-b100-03d88d149f80",
      "first_name": "Christelle",
      "last_name": "Lemoine",
      "email": "christelle.lemoine@example.com",
      "gender": "Femme",
      "birth_date": "1952-08-24",
      "phone": "+33 112750095",
      "job_title": "Ingenieur de la réponse national"
    },
    {
      "id": "39fd379d-2017-4995-8f96-8ba415a3c14c",
      "first_name": "Turold",
      "last_name": "Noel",
      "email": "turold.noel@example.net",
      "gender": "Homme",
      "birth_date": "2003-09-18",
      "phone": "+33 126995963",
      "job_title": "Architecte des fonctionnalités interne"
    },
    {
      "id": "ee6f2228-0fd0-4252-9c5f-9ede78c47909",
      "first_name": "Thibert",
      "last_name": "Philippe",
      "email": "thibert.philippe@example.org",
      "gender": "Femme",
      "birth_date": "1971-06-23",
      "phone": "0390939685",
      "job_title": "Technicien de la responsabilité interne"
    }
  ]
}
```

Avec la graine 1, un nouvel appel donne les cinq mêmes personnes.

## À savoir

- Les 10 jeux de données et leurs colonnes sont fixes. Pour d'autres colonnes, utilisez `fake_values`.
- Une réponse tient dans environ 19 700 caractères. Certains jeux sont longs, comme `blog_posts` et `log_lines` : l'outil dit combien de lignes tiennent, ou vous donnez `output_path`.
- Les valeurs sont inventées et ne désignent pas de vraies personnes. Les e-mails finissent par `example.com`, `example.org` ou `example.net`.
- Les IBAN et les numéros de carte ont des clés de contrôle correctes, mais ce ne sont pas de vrais comptes.

## Questions fréquentes

### fake_dataset remplace-t-il random_names ?

Oui. `random_names` n'existe plus. Demandez le jeu `people` pour obtenir prénoms, noms, e-mails et plus, dans la langue de votre choix.

### Les colonnes d'une ligne sont-elles cohérentes ?

Oui. Un e-mail est construit avec le prénom et le nom, un slug de blog avec son titre, le total d'une commande est la quantité fois le prix unitaire, et le statut d'une ligne de log suit son niveau.

### Puis-je obtenir les lignes en SQL ?

Oui. Mettez `format` à `sql`, et donnez un nom de `table` si vous voulez. Sans nom, la table s'appelle `fake_data`.

## Outils proches

- [Générateur de fausses données : vos colonnes, 1 000 lignes](fake-values-generateur-fausses-donnees-colonnes.md) : `fake_values`
- [Transformer du CSV ou du JSON en INSERT ou en listes IN](data-to-sql-csv-json-vers-sql-insert.md) : `data_to_sql`
- [Convertir un JSON imbriqué en CSV pour Excel](json-to-csv-convertir-donnees-excel.md) : `json_to_csv`
- [Générer des UUID v4 ou v7 dans Claude Code](uuid-generer-identifiant-unique-v4-v7.md) : `uuid`

## Notes de version

### Toolset 2.3, 21 décembre 2026

- Plus léger : le programme n'embarque plus que les 7 langues que l'outil parle.

### Toolset 2.2, 21 décembre 2026

- Nouvel outil.

---

Toolset 2.3.0, mis à jour le 21 décembre 2026. [Installer Toolset](../toolset.md#installer-toolset) · [Tous les outils](../toolset.md#liste-complète-des-129-outils)
