---
title: "Extraire le texte d'un PDF, en entier ou page par page"
description: "Récupérez le texte d'un PDF ou de quelques pages, avec le numéro de chaque page, et enregistrez-le au besoin dans un fichier. Les pages scannées sont signalées."
lang: fr
---

[English](../../tools/extract-text-read-pdf-pages.md)

# Extraire le texte d'un PDF, en entier ou page par page

`extract_text` lit le texte enregistré dans un PDF, pour tout le document ou pour les pages choisies. Il le donne tel quel, sans le résumer ni le corriger. Par exemple, la page 4 d'un contrat peut donner « Le préavis est de 45 jours. » Une page scannée n'a pas de texte à lire, et l'outil le dit.

Outil `extract_text` de [Toolset](../toolset.md), famille [Lire un PDF](../toolset.md#lire-un-pdf). Il fonctionne sur votre ordinateur, dans Claude Code.

## Quand utiliser `extract_text` ?

- Retrouver une clause dans un contrat sans le relire en entier.
- Copier le texte d'un rapport dans un fichier pour le réutiliser.
- Donner à Claude le contenu exact d'une page avant de lui poser une question.

## Comment lancer `extract_text` dans Claude Code ?

Décrivez votre besoin, et Claude choisit l'outil :

```text
/toolset extrais le texte de la page 4 de C:/Documents/contrat.pdf
/toolset enregistre tout le texte de C:/Documents/contrat.pdf dans C:/Documents/contrat.txt
```

Ou appelez cet outil directement par son nom :

```text
/toolset extract_text C:/Documents/contrat.pdf 4
```

## Quels paramètres donner à `extract_text` ?

| Paramètre | Valeur | Obligatoire | Description |
|---|---|---|---|
| `path` | texte | Oui | Le chemin complet du PDF à lire. |
| `pages` | texte | Non | Les pages à lire : `"1-3,5,8-last"`, `odd` (impaires) ou `even` (paires). Par défaut : toutes les pages. |
| `output_path` | texte | Non | Le chemin complet d'un nouveau fichier pour le résultat. Un fichier existant n'est jamais remplacé. |

Vous n'avez pas à écrire ces noms : Claude les remplit à partir de votre phrase. S'il manque une valeur obligatoire, il vous la demande.

## Exemple avec `extract_text`

Vous demandez : « Que dit la page 4 du contrat ? »

Paramètres envoyés :

```json
{
  "path": "C:/Documents/contrat.pdf",
  "pages": "4"
}
```

Réponse de l'outil :

```json
{
  "operation": "extract_text",
  "result": {
    "page_count": 6,
    "pages_read": "4"
  },
  "untrusted_content": "Article 3 : préavis\nLe préavis est de 45 jours."
}
```

L'outil rend le texte de la page 4, avec ses retours à la ligne. Le préavis du contrat est de 45 jours.

## À savoir

- Il n'y a pas de reconnaissance de caractères (OCR) : une page scannée est une image, et l'outil n'y trouve aucun mot.
- Les images et la mise en page ne sont pas rendues. Avec plusieurs pages, une ligne comme `--- Page 1 ---` précède chacune.
- Au-delà de 20 000 caractères, la réponse est trop longue et l'outil la refuse. Demandez moins de pages, ou un enregistrement dans un fichier.
- Le PDF est lu sur votre ordinateur, mais le texte demandé arrive dans la conversation avec Claude. Il n'y est pas affiché si vous l'enregistrez dans un fichier.

## Questions fréquentes

### Pourquoi l'extraction de texte d'un PDF ne donne-t-elle rien ?

Le plus souvent, le PDF vient d'un scanner : ses pages sont des images, sans texte enregistré. L'outil signale ces pages. Il faut d'abord passer le document dans un logiciel d'OCR.

### Comment convertir un PDF en fichier texte ?

Demandez à Claude d'enregistrer le texte dans un nouveau fichier `.txt` et donnez son chemin. L'outil écrit tout le texte, même s'il est trop long pour s'afficher dans la conversation.

## Outils proches

- [Compter les mots d'un PDF, au total et par page](count-words-compter-mots-caracteres.md) : `count_words`
- [Comparer deux PDF et trouver les lignes modifiées](compare-text-comparer-deux-versions.md) : `compare_text`
- [Extraire les adresses e-mail et les liens d'un texte](extract-items-extraire-emails-liens-hashtags.md) : `extract_items`

---

Toolset 2.3.0, mis à jour le 21 décembre 2026. [Installer Toolset](../toolset.md#installer-toolset) · [Tous les outils](../toolset.md#liste-complète-des-129-outils)
