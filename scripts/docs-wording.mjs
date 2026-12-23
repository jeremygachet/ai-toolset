// The words of the generated pages, in both languages. scripts/build-docs.mjs fills them in.
const json = (value) => ['```json', JSON.stringify(value, null, 2), '```'].join('\n');
const bullets = (lines) => lines.map((line) => `- ${line}`).join('\n');
const head = (lang, { title, description }) => `---\ntitle: ${JSON.stringify(title)}\ndescription: ${JSON.stringify(description)}\nlang: ${lang}\n---`;
const questions = (faq) => faq.map(({ q, a }) => `### ${q}\n\n${a}`).join('\n\n');
/** The release notes of a tool, or nothing when it has none. */
const notes = (heading, releases) =>
  releases.length ? `## ${heading}\n\n${releases.map(({ version, date, lines }) => `### Toolset ${version}, ${date}\n\n${bullets(lines)}`).join('\n\n')}\n\n` : '';

export const languages = {
  en: {
    tools: 'docs/tools',
    guide: 'docs/toolset.md',
    templates: [['README.template.md', 'README.md'], ['toolset.template.md', 'docs/toolset.md'], ['batch.template.md', 'docs/batch.md'], ['llms.template.txt', 'llms.txt']],
    types: { string: 'text', number: 'number', integer: 'whole number', boolean: '`true` or `false`', array: 'list', object: 'object' },
    or: ' or ',
    listOf: (type) => `list: ${type}`,
    optional: ' (optional)',
    anyType: 'text, number or other value',
    needs: { yes: 'Yes', no: 'No', oneOfTwo: 'One of the two' },
    common: {
      text: 'The content itself, if it is short. Give `text` or `path`, not both.',
      path: 'The full path of the file to read, instead of `text`.',
      encoding: 'The encoding of the file, only with `path`. Default: `utf-8`.',
      text_b: 'The second content, if it is short. Give `text_b` or `path_b`, not both.',
      path_b: 'The full path of the second file, instead of `text_b`.',
      encoding_b: 'The encoding of the second file, only with `path_b`. Default: `utf-8`.',
      output_path: 'The full path of a new file for the result. An existing file is never replaced.'
    },
    listHead: '| Tool | What it does | Example |',
    folder: 'cd path/to/the/toolset/folder',
    page: ({ name, content, family, familyAnchor, rows, response, related, other, version, updated, count, releases }) => `${head('en', content)}

[Français](${other})

# ${content.title}

${content.answer}

\`${name}\` is a tool of [Toolset](../toolset.md), in the [${family}](../toolset.md#${familyAnchor}) family. It runs on your computer, in Claude Code.

## When should you use \`${name}\`?

${bullets(content.uses)}

## How do you run \`${name}\` in Claude Code?

Describe what you want, and Claude picks the tool:

\`\`\`text
${content.requests.map((demand) => `/toolset ${demand}`).join('\n')}
\`\`\`

Or call this tool directly by its name:

\`\`\`text
/toolset ${content.direct}
\`\`\`

## Which parameters does \`${name}\` take?

| Parameter | Value | Required | Description |
|---|---|---|---|
${rows}

You do not have to write these names: Claude fills them in from your sentence. If a required value is missing, it asks you for it.

## Example with \`${name}\`

${content.example.request}

Parameters sent:

${json(content.example.args)}

Answer of the tool:

${json(response)}

${content.example.explanation}

${content.limits.length ? `## Good to know\n\n${bullets(content.limits)}\n\n` : ''}## Frequently asked questions

${questions(content.faq)}

## Related tools

${related.map(({ tool, title, file }) => `- [${title}](${file}): \`${tool}\``).join('\n')}

${notes('Release notes', releases)}---

Toolset ${version}, updated on ${updated}. [Install Toolset](../toolset.md#install-toolset) · [All tools](../toolset.md#complete-list-of-the-${count}-tools)
`
  },
  fr: {
    tools: 'docs/fr/outils',
    guide: 'docs/fr/toolset.md',
    templates: [['README.template.md', 'README.fr.md'], ['toolset.template.md', 'docs/fr/toolset.md'], ['batch.template.md', 'docs/fr/batch.md'], ['llms.template.txt', 'llms.fr.txt']],
    types: { string: 'texte', number: 'nombre', integer: 'nombre entier', boolean: '`true` ou `false`', array: 'liste', object: 'objet' },
    or: ' ou ',
    listOf: (type) => `liste : ${type}`,
    optional: ' (facultatif)',
    anyType: 'texte, nombre ou autre valeur',
    needs: { yes: 'Oui', no: 'Non', oneOfTwo: 'L\'un des deux' },
    common: {
      text: 'Le contenu lui-même, s\'il est court. Donnez `text` ou `path`, pas les deux.',
      path: 'Le chemin complet du fichier à lire, à la place de `text`.',
      encoding: 'L\'encodage du fichier, seulement avec `path`. Par défaut : `utf-8`.',
      text_b: 'Le second contenu, s\'il est court. Donnez `text_b` ou `path_b`, pas les deux.',
      path_b: 'Le chemin complet du second fichier, à la place de `text_b`.',
      encoding_b: 'L\'encodage du second fichier, seulement avec `path_b`. Par défaut : `utf-8`.',
      output_path: 'Le chemin complet d\'un nouveau fichier pour le résultat. Un fichier existant n\'est jamais remplacé.'
    },
    listHead: '| Outil | Ce qu\'il fait | Exemple |',
    folder: 'cd chemin/du/dossier/toolset',
    page: ({ name, content, family, familyAnchor, rows, response, related, other, version, updated, count, releases }) => `${head('fr', content)}

[English](${other})

# ${content.title}

${content.answer}

Outil \`${name}\` de [Toolset](../toolset.md), famille [${family}](../toolset.md#${familyAnchor}). Il fonctionne sur votre ordinateur, dans Claude Code.

## Quand utiliser \`${name}\` ?

${bullets(content.uses)}

## Comment lancer \`${name}\` dans Claude Code ?

Décrivez votre besoin, et Claude choisit l'outil :

\`\`\`text
${content.requests.map((demand) => `/toolset ${demand}`).join('\n')}
\`\`\`

Ou appelez cet outil directement par son nom :

\`\`\`text
/toolset ${content.direct}
\`\`\`

## Quels paramètres donner à \`${name}\` ?

| Paramètre | Valeur | Obligatoire | Description |
|---|---|---|---|
${rows}

Vous n'avez pas à écrire ces noms : Claude les remplit à partir de votre phrase. S'il manque une valeur obligatoire, il vous la demande.

## Exemple avec \`${name}\`

${content.example.request}

Paramètres envoyés :

${json(content.example.args)}

Réponse de l'outil :

${json(response)}

${content.example.explanation}

${content.limits.length ? `## À savoir\n\n${bullets(content.limits)}\n\n` : ''}## Questions fréquentes

${questions(content.faq)}

## Outils proches

${related.map(({ tool, title, file }) => `- [${title}](${file}) : \`${tool}\``).join('\n')}

${notes('Notes de version', releases)}---

Toolset ${version}, mis à jour le ${updated}. [Installer Toolset](../toolset.md#installer-toolset) · [Tous les outils](../toolset.md#liste-complète-des-${count}-outils)
`
  }
};
