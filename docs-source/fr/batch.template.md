---
title: "Lancer plusieurs appels Toolset d'un coup : lot et liste des outils"
description: "Envoyez de 1 à 100 appels Toolset dans une seule demande, recevez une réponse pour chacun et lisez la liste complète des outils en JSON avec list --json ou tools.json."
lang: fr
---

# Lancer plusieurs appels Toolset d'un coup

[Toolset](toolset.md) lance de 1 à 100 appels dans une seule demande. C'est le **lot** (batch). Chaque appel est vérifié et lancé seul, dans l'ordre, et un appel qui échoue n'arrête aucun autre. Cette même page explique comment d'autres programmes peuvent lire la liste des {{COUNT}} outils.

**Sur cette page :** [Le formulaire du lot](#le-formulaire-du-lot) · [La réponse](#la-réponse) · [Délais](#délais) · [Réponses longues](#réponses-longues-et-output_path) · [La liste des outils en JSON](#la-liste-des-outils-en-json)

## Quand utiliser un lot ?

- Vous avez beaucoup de petits appels : une TVA pour 40 montants, les mots de 30 textes, la somme de contrôle de 20 fichiers.
- Vous voulez une seule réponse et un seul démarrage du programme, et non 40.
- Vous voulez que les échecs soient signalés un par un, sans s'arrêter au premier.

Pour un tableau, un document ou un texte, un outil reçoit souvent plusieurs valeurs à lui seul : `transform_csv` (étapes sur un même tableau), `query_path` (`json_paths`), `count_text` (`units`), `hash_text` (`algorithms`), les outils de pages de PDF (`paths`) et d'autres. Ils lisent le contenu une seule fois. Utilisez un lot pour enchaîner des outils différents.

## Le formulaire du lot

La demande est un objet JSON avec une liste `batch`. Il remplace le `{"operation": ..., "args": ...}` d'un appel unique :

```json
{
  "batch": [
    { "id": "tva", "operation": "percentage", "args": { "percent": 15, "whole": 240 } },
    { "operation": "count_text", "args": { "text": "one two three", "unit": "words" } },
    { "operation": "nope", "args": {} }
  ],
  "output_path": "C:/Documents/answers.json"
}
```

| Champ | Obligatoire | Sens |
|---|---|---|
| `batch` | Oui | La liste des appels, de 1 à 100. |
| `batch[].operation` | Oui | Le nom de l'outil. |
| `batch[].args` | Oui | Les champs de cet outil, exactement comme dans un appel unique. |
| `batch[].id` | Non | Un texte de votre choix, renvoyé avec la réponse, pour retrouver un appel. |
| `output_path` | Non | Le chemin complet d'un nouveau fichier pour la réponse entière. Voir [réponses longues](#réponses-longues-et-output_path). |

Rien d'autre n'est permis dans la demande. Dans Claude Code, vous ne l'écrivez pas vous-même : vous demandez le travail, et Claude envoie un seul lot quand c'est utile. Un lot passe par les mêmes commandes qu'un appel unique. Il lit les fichiers du dossier courant, et un fichier ailleurs ou un nouveau fichier demande votre accord, comme d'habitude.

## La réponse

La réponse compte les appels et donne un résultat pour chacun, dans l'ordre de la demande, avec son `index` (à partir de 0) et son `id` si vous l'avez donné. Un résultat est la réponse d'un appel seul, ou son erreur. Voici la vraie réponse à la demande ci-dessus, sans `output_path` :

```json
{
  "batch": 3,
  "ok": 2,
  "failed": 1,
  "results": [
    {
      "id": "tva",
      "index": 0,
      "operation": "percentage",
      "result": { "percent": 15, "part": 36, "whole": 240, "whole_plus_part": 276, "whole_minus_part": 204 }
    },
    {
      "index": 1,
      "operation": "count_text",
      "result": { "words": 3, "different_words": 3, "average_length": 3.67 },
      "assumptions": ["Words are cut as in the Unicode standard: \"porte-monnaie\" is 2 words, and \"l'été\" is 1 that differs from \"été\". Microsoft Word can give another count. Straight and curved apostrophes are taken as the same."]
    },
    {
      "index": 2,
      "error": { "code": "UNKNOWN_OPERATION", "message": "There is no operation \"nope\"", "fix": "Use a name from the list." }
    }
  ]
}
```

- `batch` est le nombre d'appels, `ok` le nombre de ceux qui ont réussi et `failed` le nombre de ceux qui ont donné une erreur.
- Un appel mal formé, par exemple sans `operation`, échoue seul avec sa propre erreur.
- `assumptions` et `warnings` restent avec l'appel qui les a donnés. Lisez-les : ils peuvent changer le sens d'un résultat.
- Si la demande elle-même est fausse (plus de 100 appels, un `batch` vide, un autre champ que `batch` et `output_path`), il y a une seule erreur et rien ne s'exécute.
- Les messages d'erreur et les avertissements sont ceux du programme, en anglais.

## Délais

Chaque appel a son propre délai : 10 secondes, et 60 secondes pour les outils qui peuvent être longs, comme ceux qui travaillent sur des fichiers, des images, des PDF ou de grands tableaux. Un appel qui dure trop est arrêté seul, et son résultat est une erreur de code `TIMEOUT`. Les autres appels continuent, et l'appel suivant démarre un programme neuf. Envoyez à nouveau l'appel avec une entrée plus petite.

## Réponses longues et output_path

Une réponse est limitée à 20 000 caractères. Si la réponse d'un lot est plus longue, elle est refusée avec l'erreur `TOO_LARGE` et le conseil d'ajouter `output_path` :

```json
{ "error": { "code": "TOO_LARGE", "message": "The answer has 34225 characters; the limit is 20000", "fix": "Add output_path to write it to a new file." } }
```

Avec `output_path`, la réponse entière est écrite dans ce nouveau fichier, qui ne doit pas exister. Si elle dépasse la limite, la réponse affichée ne garde que les comptes et les résultats en échec, et `outputs` nomme le fichier :

```json
{ "batch": 100, "ok": 100, "failed": 0, "results": [], "outputs": ["C:\\Documents\\answers.json"] }
```

Lisez le fichier pour les résultats. Un fichier existant n'est jamais remplacé : choisissez un nouveau nom pour chaque lot.

## La liste des outils en JSON

D'autres programmes, comme un agent d'IA, peuvent lire les outils et leurs champs sans analyser du texte. Deux moyens donnent le même format, celui que lisent les programmes d'IA : une liste de `name`, `description` et `input_schema`, un JSON Schema des champs.

| Moyen | Ce qu'on obtient |
|---|---|
| `toolset.mjs list --json` | Les {{COUNT}} outils en JSON, sur la sortie standard. |
| `toolset.mjs list --json finance` | Seulement les outils d'une famille, désignée par son identifiant. |
| `program/tools.json` | La même liste sous forme de fichier, dans le dossier de la skill installée. |

```powershell
node "$HOME/.claude/skills/toolset/program/toolset.mjs" list --json math
```

`list` seul donne la liste lisible. Les pages des outils sont liées depuis la [liste complète](toolset.md#liste-complète-des-{{COUNT}}-outils).

---

Toolset {{VERSION}}, mis à jour le {{DATE}}. [Retour au guide](toolset.md) · [Retour à la page d'accueil du projet](../../README.fr.md)
