---
title: "Comparer deux PDF et trouver les lignes modifiées"
description: "Comparez le texte de deux versions d'un PDF et listez les lignes supprimées et ajoutées, avec leur page. Pour relire un contrat ou un devis renvoyé."
lang: fr
---

[English](../../tools/compare-text-pdf-changed-lines-versions.md)

# Comparer deux PDF et trouver les lignes modifiées

`compare_text` compare le texte de deux PDF ligne par ligne et donne chaque différence avec son numéro de page. Entre deux versions d'un contrat, il montre par exemple que « 1200 euros HT » est devenu « 1350 euros HT » à la page 3. Il ne compare ni les images ni la mise en page.

Outil `compare_text` de [Toolset](../toolset.md), famille [Lire un PDF](../toolset.md#lire-un-pdf). Il fonctionne sur votre ordinateur, dans Claude Code.

## Quand utiliser `compare_text` ?

- Vérifier ce qu'un partenaire a changé dans un contrat avant de le signer.
- Comparer deux versions d'un devis ou de conditions générales.
- Contrôler qu'un PDF exporté à nouveau contient toujours le même texte.

## Comment lancer `compare_text` dans Claude Code ?

Décrivez votre besoin, et Claude choisit l'outil :

```text
/toolset compare C:/Documents/contrat.pdf et C:/Documents/contrat-v2.pdf
/toolset quelles lignes changent entre C:/Documents/contrat.pdf et C:/Documents/contrat-v2.pdf ? Enregistre la liste dans C:/Documents/ecarts.json
```

Ou appelez cet outil directement par son nom :

```text
/toolset compare_text C:/Documents/contrat.pdf C:/Documents/contrat-v2.pdf
```

## Quels paramètres donner à `compare_text` ?

| Paramètre | Valeur | Obligatoire | Description |
|---|---|---|---|
| `path` | texte | Oui | Le chemin complet du premier PDF, en général la version la plus ancienne. |
| `path_b` | texte | Oui | Le chemin complet du second PDF, en général la version la plus récente. |
| `output_path` | texte | Non | Le chemin complet d'un nouveau fichier pour le résultat. Un fichier existant n'est jamais remplacé. |

Vous n'avez pas à écrire ces noms : Claude les remplit à partir de votre phrase. S'il manque une valeur obligatoire, il vous la demande.

## Exemple avec `compare_text`

Vous demandez : « Qu'est-ce qui a changé entre ces deux contrats ? »

Paramètres envoyés :

```json
{
  "path": "C:/Documents/contrat.pdf",
  "path_b": "C:/Documents/contrat-v2.pdf"
}
```

Réponse de l'outil :

```json
{
  "operation": "compare_text",
  "result": {
    "same_text": false,
    "removed_lines": 1,
    "added_lines": 1,
    "page_count": 6,
    "page_count_b": 6
  },
  "assumptions": [
    "Only text is compared, line by line: not layout, pictures, page breaks or empty lines. A changed line counts as one removed and one added."
  ],
  "untrusted_content": {
    "changes": [
      {
        "page_a": 3,
        "removed": [
          "Le prix est de 1200 euros HT."
        ],
        "page_b": 3,
        "added": [
          "Le prix est de 1350 euros HT."
        ]
      }
    ]
  }
}
```

Une seule ligne a changé, à la page 3 : le prix passe de 1200 à 1350 euros HT. L'ancienne ligne est dans `removed`, la nouvelle dans `added`.

## À savoir

- Seul le texte compte. Une image, un logo ou une signature dessinée qui change n'est pas signalé.
- Une ligne modifiée compte comme une ligne supprimée et une ligne ajoutée. Un paragraphe dont les coupures de ligne ont bougé peut donc apparaître en entier.
- Si l'un des fichiers n'a aucun texte, comme un scan, la comparaison est refusée au lieu de conclure qu'ils sont identiques.

## Questions fréquentes

### Comment savoir si deux contrats PDF sont identiques ?

Regardez `same_text` : `true` veut dire que le texte est le même, ligne par ligne. Pour savoir si les deux fichiers sont identiques à l'octet près, comparez leurs empreintes avec `checksum_file`.

### Peut-on comparer un PDF signé et scanné avec l'original ?

Non, pas directement, car un scan ne contient pas de texte. Il faut d'abord le passer dans un logiciel d'OCR, dont les erreurs de lecture apparaîtront aussi comme des différences.

## Outils proches

- [Extraire le texte d'un PDF, en entier ou page par page](extract-text-extraire-texte-pages.md) : `extract_text`
- [Vérifier l'empreinte SHA-256 ou MD5 d'un fichier](checksum-file-verifier-empreinte-sha256-md5.md) : `checksum_file`
- [Comparer deux fichiers JSON et voir les différences](compare-json-comparer-deux-json-differences.md) : `compare_json`

## Notes de version

### Toolset 2, 21 décembre 2026

- Plus rapide : chaque fichier est lu une seule fois.

---

Toolset 2.3.0, mis à jour le 21 décembre 2026. [Installer Toolset](../toolset.md#installer-toolset) · [Tous les outils](../toolset.md#liste-complète-des-129-outils)
