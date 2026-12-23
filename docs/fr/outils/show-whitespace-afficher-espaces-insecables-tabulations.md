---
title: "Voir les espaces insécables et caractères invisibles"
description: "Rend visibles les espaces, tabulations, retours à la ligne et caractères cachés d'un texte ou d'un fichier, et compte chaque type."
lang: fr
---

[English](../../tools/show-whitespace-invisible-characters-tabs-line-endings.md)

# Voir les espaces insécables et caractères invisibles

`show_whitespace` remplace les caractères invisibles d'un texte par des signes visibles : · pour un espace, → pour une tabulation, ↵ pour un retour à la ligne, ⍽ pour un espace insécable. Deux références « Réf. A12 » qui semblent identiques deviennent Réf.·A12 et Réf.⍽A12 : la différence apparaît. Il compte aussi chaque type.

Outil `show_whitespace` de [Toolset](../toolset.md), famille [Compter et analyser un texte](../toolset.md#compter-et-analyser-un-texte). Il fonctionne sur votre ordinateur, dans Claude Code.

## Quand utiliser `show_whitespace` ?

- Comprendre pourquoi une recherche ou une formule de tableur ne trouve pas une valeur pourtant visible.
- Trouver les espaces en fin de ligne dans un fichier de configuration ou de code.
- Savoir si un fichier mélange les retours à la ligne de Windows et de Linux.

## Comment lancer `show_whitespace` dans Claude Code ?

Décrivez votre besoin, et Claude choisit l'outil :

```text
/toolset montre les caractères invisibles de C:/Documents/compte-rendu.txt
/toolset y a-t-il des espaces insécables dans C:/Documents/ventes.csv ?
```

Ou appelez cet outil directement par son nom :

```text
/toolset show_whitespace C:/Documents/compte-rendu.txt
```

## Quels paramètres donner à `show_whitespace` ?

| Paramètre | Valeur | Obligatoire | Description |
|---|---|---|---|
| `text` | texte | L'un des deux | Le contenu lui-même, s'il est court. Donnez `text` ou `path`, pas les deux. |
| `path` | texte | L'un des deux | Le chemin complet du fichier à lire, à la place de `text`. |
| `encoding` | `utf-8`, `utf-16le`, `utf-16be`, `windows-1252` | Non | L'encodage du fichier, seulement avec `path`. Par défaut : `utf-8`. |
| `show_spaces` | `true` ou `false` | Non | `false` pour ne pas marquer les espaces ordinaires. Par défaut : `true`. |
| `show_tabs` | `true` ou `false` | Non | `false` pour ne pas marquer les tabulations. Par défaut : `true`. |
| `show_line_breaks` | `true` ou `false` | Non | `false` pour ne pas marquer les retours à la ligne. Par défaut : `true`. |
| `show_nbsp` | `true` ou `false` | Non | `false` pour ne pas marquer les espaces insécables. Par défaut : `true`. |
| `show_zero_width` | `true` ou `false` | Non | `false` pour ne pas marquer les caractères de largeur nulle. Par défaut : `true`. |
| `cursor` | nombre entier | Non | La position où reprendre un long texte : la valeur `next_cursor` de la réponse précédente. |

Vous n'avez pas à écrire ces noms : Claude les remplit à partir de votre phrase. S'il manque une valeur obligatoire, il vous la demande.

## Exemple avec `show_whitespace`

Vous demandez : « Pourquoi ces deux lignes sont-elles différentes ? » avec deux références « Réf. A12 » copiées d'un tableur.

Paramètres envoyés :

```json
{
  "text": "Réf. A12 \nRéf. A12"
}
```

Réponse de l'outil :

```json
{
  "operation": "show_whitespace",
  "result": {
    "spaces": 2,
    "tabs": 0,
    "line_breaks": 1,
    "line_breaks_lf": 1,
    "line_breaks_crlf": 0,
    "line_breaks_cr": 0,
    "no_break_spaces": 1,
    "narrow_no_break_spaces": 0,
    "other_spaces": 0,
    "zero_width": 0,
    "soft_hyphens": 0,
    "direction_marks": 0,
    "lines_with_trailing_space": 1
  },
  "assumptions": [
    "· is a space, → a tab, ↵ a line break, ⍽ a no-break space, ␣ a zero-width character. Others are shown as [U+202F].",
    "The counts are for the whole text."
  ],
  "untrusted_content": "Réf.·A12·↵\nRéf.⍽A12"
}
```

La première ligne a un espace ordinaire et un espace de trop à la fin. La seconde a un espace insécable, marqué ⍽. Pour un ordinateur, les deux textes sont différents.

## À savoir

- L'outil montre les caractères, il ne corrige rien. Le fichier lu n'est pas modifié.
- Les autres caractères cachés s'affichent avec leur code, comme [U+202F] pour l'espace fin insécable.
- Si le texte contient déjà un signe comme ·, l'outil avertit du risque de confusion.

## Questions fréquentes

### Pourquoi deux cellules identiques ne correspondent-elles pas dans Excel ?

Souvent à cause d'un espace en trop ou d'un espace insécable copié depuis une page web. Collez les deux valeurs dans une demande à `show_whitespace` pour voir la différence, puis remplacez le caractère en cause.

### Comment savoir si un fichier utilise les fins de ligne Windows ou Linux ?

Consultez les compteurs : `line_breaks_crlf` compte les fins de ligne de Windows et `line_breaks_lf` celles de Linux et de macOS. Si les deux sont supérieurs à zéro, le fichier mélange les deux types.

### Qu'est-ce qu'un caractère de largeur nulle ?

C'est un caractère qui n'occupe aucune place à l'écran, comme U+200B. Il arrive souvent par copier-coller et peut casser une recherche, un identifiant ou un lien. L'outil le marque avec le signe ␣.

## Outils proches

- [Identifier un caractère Unicode, même invisible](inspect-unicode-caracteres-invisibles-code-point.md) : `inspect_unicode`
- [Compter les mots et les caractères d'un texte ou d'un fichier](count-text-compter-mots-caracteres-texte.md) : `count_text`
- [Nettoyer un fichier CSV : espaces en trop, lignes vides, N/A](clean-cells-nettoyer-espaces-lignes-vides.md) : `clean_cells`

## Notes de version

### Toolset 2.1, 21 décembre 2026

- Plus rapide quand vous donnez du texte au lieu d'un fichier : l'appel tourne maintenant dans le premier processus, en 130 ms environ au lieu de 220 ms.

---

Toolset 2.3.0, mis à jour le 21 décembre 2026. [Installer Toolset](../toolset.md#installer-toolset) · [Tous les outils](../toolset.md#liste-complète-des-129-outils)
