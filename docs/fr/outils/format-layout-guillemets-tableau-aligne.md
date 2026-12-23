---
title: "Mettre des guillemets dans un CSV ou l'afficher en tableau"
description: "Réécrivez un CSV avec des guillemets partout, seulement là où il en faut, ou en tableau de texte aligné, facile à lire dans un message ou un terminal."
lang: fr
---

[English](../../tools/format-layout-quotes-aligned-text-table.md)

# Mettre des guillemets dans un CSV ou l'afficher en tableau

`format_layout` change la présentation d'un CSV sans changer ses valeurs. Il a trois modes : guillemets autour de toutes les cellules, guillemets seulement où ils sont nécessaires, ou tableau de texte aux colonnes alignées. Par exemple, la ligne `Durand;Lyon` devient `"Durand";"Lyon"` dans le mode `quote_all`.

Outil `format_layout` de [Toolset](../toolset.md), famille [Tableaux CSV](../toolset.md#tableaux-csv). Il fonctionne sur votre ordinateur, dans Claude Code.

## Quand utiliser `format_layout` ?

- Fournir un fichier à un logiciel qui exige des guillemets autour de chaque cellule.
- Alléger un CSV où tout est entre guillemets sans raison.
- Lire ou coller un petit tableau dans un message, un ticket ou une documentation.

## Comment lancer `format_layout` dans Claude Code ?

Décrivez votre besoin, et Claude choisit l'outil :

```text
/toolset affiche C:/Documents/ventes.csv en tableau aligné
/toolset mets toutes les cellules de C:/Documents/ventes.csv entre guillemets
/toolset enlève les guillemets inutiles de C:/Documents/export-virgules.csv
```

Ou appelez cet outil directement par son nom :

```text
/toolset format_layout C:/Documents/ventes.csv semicolon true aligned_text
```

## Quels paramètres donner à `format_layout` ?

| Paramètre | Valeur | Obligatoire | Description |
|---|---|---|---|
| `text` | texte | L'un des deux | Le contenu lui-même, s'il est court. Donnez `text` ou `path`, pas les deux. |
| `path` | texte | L'un des deux | Le chemin complet du fichier à lire, à la place de `text`. |
| `encoding` | `utf-8`, `utf-16le`, `utf-16be`, `windows-1252` | Non | L'encodage du fichier, seulement avec `path`. Par défaut : `utf-8`. |
| `delimiter` | `comma`, `semicolon`, `tab`, `pipe`, `colon`, `space`, `auto` | Oui | Le séparateur du fichier. Il est conservé dans les modes `minimal` et `quote_all`. |
| `has_header` | `true` ou `false` | Oui | `true` si la première ligne contient les titres des colonnes. |
| `mode` | `minimal`, `quote_all`, `aligned_text` | Oui | `quote_all` met toutes les cellules entre guillemets, `minimal` garde seulement les guillemets nécessaires, `aligned_text` produit un tableau à lire. |
| `padding` | nombre entier | Non | Le nombre d'espaces après chaque colonne, de 1 à 6, seulement avec `aligned_text`. Par défaut : 2. |
| `line_ending` | `lf`, `crlf` | Non | La fin de ligne : `lf` (Linux, macOS) ou `crlf` (Windows). Par défaut : `lf`. |
| `output_path` | texte | Non | Le chemin complet d'un nouveau fichier pour le résultat. Un fichier existant n'est jamais remplacé. |

Vous n'avez pas à écrire ces noms : Claude les remplit à partir de votre phrase. S'il manque une valeur obligatoire, il vous la demande.

## Exemple avec `format_layout`

Vous demandez : « Affiche C:/Documents/ventes.csv en tableau aligné. »

Paramètres envoyés :

```json
{
  "path": "C:/Documents/ventes.csv",
  "delimiter": "semicolon",
  "has_header": true,
  "mode": "aligned_text"
}
```

Réponse de l'outil :

```json
{
  "operation": "format_layout",
  "result": {
    "rows": 5,
    "columns": 4
  },
  "assumptions": [
    "This table is for reading; it is not a CSV file."
  ],
  "untrusted_content": "Client    | Ville     | Montant   | Date\n----------+-----------+-----------+-----------\nDurand    | Lyon      | 1200,50   | 2026-12-03\nLefèvre   | Orléans   | 80,00     | 2026-12-10\nDurand    | Lyon      | 1200,50   | 2026-12-03\nMartin    | Nîmes     | 450,25    | 2026-12-01\nPetit     | Paris     | 2300,10   | 2026-12-15"
}
```

Les 5 ventes s'affichent dans un tableau de texte, avec une ligne sous les titres et des colonnes alignées. Dans la réponse brute, `\n` marque chaque retour à la ligne.

## À savoir

- Le résultat du mode `aligned_text` n'est plus un CSV : gardez le fichier d'origine pour la suite du travail.
- Un tableau aligné ne peut pas montrer une cellule qui contient un retour à la ligne. L'outil s'arrête et nomme la colonne.
- L'alignement suppose une police à chasse fixe, comme celle d'un terminal ou d'un bloc de code.

## Questions fréquentes

### Quand faut-il des guillemets dans un fichier CSV ?

Quand une cellule contient le séparateur, un guillemet ou un retour à la ligne. Un guillemet placé dans une cellule s'écrit alors deux fois. Dans les autres cas, ils sont facultatifs.

### Les guillemets empêchent-ils Excel de supprimer les zéros au début d'un code ?

Non. Excel lit quand même 01000 comme le nombre 1000 à l'ouverture. Il faut importer le fichier et choisir le type Texte pour cette colonne.

## Outils proches

- [Convertir un CSV virgule en point-virgule, ou en TSV](change-delimiter-convertir-virgule-point-virgule-tsv.md) : `change_delimiter`
- [Nettoyer un fichier CSV : espaces en trop, lignes vides, N/A](clean-cells-nettoyer-espaces-lignes-vides.md) : `clean_cells`
- [Formater ou minifier un JSON et trier ses clés](format-json-formater-minifier-trier-cles.md) : `format_json`

## Notes de version

### Toolset 2.1, 21 décembre 2026

- Plus rapide quand vous donnez du texte au lieu d'un fichier : l'appel tourne maintenant dans le premier processus, en 130 ms environ au lieu de 220 ms.

---

Toolset 2.3.0, mis à jour le 21 décembre 2026. [Installer Toolset](../toolset.md#installer-toolset) · [Tous les outils](../toolset.md#liste-complète-des-129-outils)
