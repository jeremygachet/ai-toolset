---
title: "Voir les polices d'un PDF et si elles sont incorporées"
description: "Listez les polices utilisées dans un PDF, leur type et leurs pages, et repérez celles qui ne sont pas incorporées avant un envoi à l'imprimeur."
lang: fr
---

[English](../../tools/list-fonts-pdf-typefaces-embedded-check.md)

# Voir les polices d'un PDF et si elles sont incorporées

`list_fonts` dresse la liste des polices d'un PDF, avec leur type, les pages où elles servent et leur présence dans le fichier. Une police non incorporée peut être remplacée par une autre sur un ordinateur qui ne l'a pas. Par exemple, il signale qu'une police Helvetica n'est pas incorporée et sert aux pages 1 à 6.

Outil `list_fonts` de [Toolset](../toolset.md), famille [Lire un PDF](../toolset.md#lire-un-pdf). Il fonctionne sur votre ordinateur, dans Claude Code.

## Quand utiliser `list_fonts` ?

- Contrôler un document avant de l'envoyer à un imprimeur qui demande des polices incorporées.
- Comprendre pourquoi un PDF s'affiche autrement sur un autre ordinateur.
- Retrouver la police employée dans une plaquette.

## Comment lancer `list_fonts` dans Claude Code ?

Décrivez votre besoin, et Claude choisit l'outil :

```text
/toolset quelles polices dans C:/Documents/contrat.pdf, et sont-elles incorporées ?
/toolset liste les polices de C:/Documents/rapport.pdf avec leurs pages
```

Ou appelez cet outil directement par son nom :

```text
/toolset list_fonts C:/Documents/contrat.pdf
```

## Quels paramètres donner à `list_fonts` ?

| Paramètre | Valeur | Obligatoire | Description |
|---|---|---|---|
| `path` | texte | Oui | Le chemin complet du PDF. Toutes ses pages sont examinées. |
| `output_path` | texte | Non | Le chemin complet d'un nouveau fichier pour le résultat. Un fichier existant n'est jamais remplacé. |

Vous n'avez pas à écrire ces noms : Claude les remplit à partir de votre phrase. S'il manque une valeur obligatoire, il vous la demande.

## Exemple avec `list_fonts`

Vous demandez : « Les polices de ce contrat sont-elles incorporées ? »

Paramètres envoyés :

```json
{
  "path": "C:/Documents/contrat.pdf"
}
```

Réponse de l'outil :

```json
{
  "operation": "list_fonts",
  "result": {
    "font_count": 1,
    "not_embedded_count": 1
  },
  "assumptions": [
    "Fonts that only form fields or comments use are not listed."
  ],
  "untrusted_content": {
    "fonts": [
      {
        "name": "Helvetica",
        "type": "Type1",
        "embedded": false,
        "subset": false,
        "pages": "1-6"
      }
    ]
  }
}
```

Non. Le contrat utilise une seule police, Helvetica, et elle n'est pas dans le fichier (`embedded` vaut `false`).

## À savoir

- Les polices qui servent seulement dans des champs de formulaire ou des commentaires ne sont pas listées.
- Un texte numérisé ou transformé en dessin n'a pas de police : elle n'apparaît donc pas.
- L'outil constate, mais n'incorpore pas les polices manquantes. Cela se fait à l'export, dans le logiciel d'origine.

## Questions fréquentes

### Que veut dire « police incorporée » dans un PDF ?

Les dessins des lettres sont enregistrés dans le fichier. Le document s'affiche alors de la même façon partout, même si la police n'est pas installée.

### Que signifie `subset` dans la liste des polices ?

`subset` indique que seuls les caractères utilisés dans le document sont incorporés, pas la police entière. C'est courant, et cela allège le fichier.

## Outils proches

- [Vérifier si un PDF est en CMJN ou en RVB](list-color-spaces-verifier-couleurs-cmjn-rvb.md) : `list_color_spaces`
- [PDF trop lourd : trouver ce qui prend de la place](analyze-file-size-pdf-trop-lourd-analyser-poids.md) : `analyze_file_size`
- [Lire les métadonnées d'un PDF : auteur, dates, polices, poids](inspect-all-metadonnees-proprietes-completes.md) : `inspect_all`

---

Toolset 2.3.0, mis à jour le 21 décembre 2026. [Installer Toolset](../toolset.md#installer-toolset) · [Tous les outils](../toolset.md#liste-complète-des-129-outils)
