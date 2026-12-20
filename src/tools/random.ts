import { type Family, type Field, type Outcome, ToolError } from '../lib/operation';

const draws = () => import('../../vendor/jellykit/engines/datetime-qr-random');
const identifiers = () => import('../../vendor/jellykit/engines/dev-utilities');

const upTo = (maximum: number): Field => ({ type: 'integer', minimum: 1, maximum, description: `1 to ${maximum}. Default 1.` });

/** A list of long values can pass the limit of one answer, although its number of values is allowed. */
function checkLength(values: string[]): string[] {
  const { length } = JSON.stringify(values);
  if (length > 19_700) {
    throw new ToolError('TOO_LARGE', `${values.length} values of this length do not fit in one answer`, `Ask for at most ${Math.floor((19_700 * values.length) / length)} at a time.`);
  }
  return values;
}

export const random: Family = {
  id: 'hasard',
  title: 'Tirages et identifiants',
  operations: [
    {
      name: 'random_numbers',
      title: 'Tirer des nombres au hasard entre deux bornes',
      fields: {
        min: { type: 'number' },
        max: { type: 'number' },
        count: upTo(500),
        decimals: { type: 'integer', minimum: 0, maximum: 6, description: 'Default 0.' },
        unique: { type: 'boolean', description: 'No number twice. Default false.' },
        sort: { type: 'string', enum: ['none', 'asc', 'desc'], description: 'Default none.' }
      },
      required: ['min', 'max'],
      example: { min: 1, max: 6, count: 10 },
      async run({ min, max, count = 1, decimals = 0, unique = false, sort = 'none' }): Promise<Outcome> {
        const numbers = (await draws()).generateRandomNumbers({ min, max, count, decimals, allowDuplicates: !unique, sortOrder: sort });
        return { result: { numbers }, assumptions: [`${min} and ${max} can both be drawn${unique || count === 1 ? '' : ', and a number can come more than once'}.`] };
      }
    },
    {
      name: 'roll_dice',
      title: 'Lancer des dés : 2d6, d20, 3d8+4',
      fields: { notation: { type: 'string', maxLength: 40, card: '"3d6+2"', description: 'Number of dice, "d", sides, then an optional + or - number. One group only.' } },
      required: ['notation'],
      example: { notation: '3d6+2' },
      async run({ notation }): Promise<Outcome> {
        const roll = (await draws()).rollDiceExpression(notation);
        return {
          result: { notation: roll.expression, rolls: roll.rolls, modifier: roll.modifier, total: roll.total, lowest_possible: roll.minPossible, highest_possible: roll.maxPossible }
        };
      }
    },
    {
      name: 'pick_items',
      title: 'Tirer au sort dans une liste, ou mélanger toute la liste',
      fields: {
        items: { type: 'array', minItems: 1, items: { type: 'string' } },
        count: { ...upTo(200), description: '1 to 200. Default 1. The number of items shuffles the list.' },
        allow_repeats: { type: 'boolean', description: 'An item can be drawn again. Default false.' }
      },
      required: ['items'],
      example: { items: ['A', 'B', 'C'], count: 3 },
      async run({ items, count = 1, allow_repeats = false }): Promise<Outcome> {
        const picked = (await draws()).pickRandomItems(items, count, allow_repeats);
        return {
          result: { drawn: picked.length, from: items.length },
          data: { picked },
          warnings: new Set(items).size < items.length ? ['The list holds an item more than once, so that item has more chances.'] : []
        };
      }
    },
    {
      name: 'random_names',
      title: 'Inventer des noms de personnes',
      fields: {
        count: upTo(100),
        style: { type: 'string', enum: ['any', 'neutral', 'feminine', 'masculine'], description: 'Default any.' },
        include_last_name: { type: 'boolean', description: 'Default true.' },
        include_handle: { type: 'boolean', description: 'Adds a user name such as @maya.chen42. Default false.' }
      },
      required: [],
      example: { count: 5, style: 'neutral', include_last_name: false },
      async run({ count = 1, style = 'any', include_last_name = true, include_handle = false }): Promise<Outcome> {
        const people = (await draws()).generateRandomNames({ count, style, includeLastName: include_last_name, includeHandle: include_handle });
        return {
          result: { names: include_handle ? people.map(({ fullName, handle }) => ({ name: fullName, handle })) : people.map(({ fullName }) => fullName) },
          assumptions: ['The names come from a short built-in list of international names, so they can repeat.']
        };
      }
    },
    {
      name: 'random_colors',
      title: 'Tirer des couleurs au hasard',
      fields: {
        count: upTo(24),
        mode: { type: 'string', enum: ['random', 'pastel', 'vibrant', 'dark', 'monochrome'], description: 'Default random.' }
      },
      required: [],
      example: { count: 5, mode: 'pastel' },
      async run({ count = 1, mode = 'random' }): Promise<Outcome> {
        return { result: { colors: (await draws()).generateRandomColors(count, mode).map(({ hex, rgb, hsl }) => ({ hex, rgb, hsl })) } };
      }
    },
    {
      name: 'uuid',
      title: 'Créer des identifiants UUID',
      fields: {
        version: { type: 'string', enum: ['v4', 'v7', 'nil'], description: 'v4 random (default), v7 in order of time, nil all zeros.' },
        count: upTo(500),
        format: { type: 'string', enum: ['standard', 'uppercase', 'no_hyphens', 'braces', 'urn'], description: 'Default standard.' }
      },
      required: [],
      example: { version: 'v4', count: 3 },
      async run({ version = 'v4', count = 1, format = 'standard' }): Promise<Outcome> {
        const uuids = (await identifiers()).generateUuidBatch({ version, count, format: format.replace('_', '-') });
        return { result: { uuids: checkLength(uuids) }, assumptions: version === 'v7' ? ['A v7 value shows the time at which it was made.'] : [] };
      }
    },
    {
      name: 'nanoid',
      title: 'Créer des identifiants courts (NanoID)',
      fields: {
        count: upTo(500),
        size: { type: 'integer', minimum: 1, maximum: 128, description: 'Number of characters, 1 to 128. Default 21.' },
        alphabet: {
          type: 'string',
          enum: ['url_safe', 'alphanumeric', 'no_lookalikes', 'hex_lower', 'hex_upper', 'lowercase', 'numbers', 'custom'],
          description: 'Default url_safe: letters, digits, _ and -.'
        },
        custom_alphabet: { type: 'string', maxLength: 200, description: 'Only with alphabet custom: 2 or more different ASCII characters.' }
      },
      required: [],
      example: { count: 2, size: 21 },
      async run({ count = 1, size = 21, alphabet = 'url_safe', custom_alphabet }): Promise<Outcome> {
        if ((alphabet === 'custom') !== (custom_alphabet !== undefined)) throw new ToolError('INVALID_INPUT', 'alphabet "custom" and custom_alphabet go together: give both or neither');
        const batch = (await identifiers()).generateNanoids({ count, size, preset: alphabet.replace('_', '-'), customAlphabetStr: custom_alphabet });
        return {
          result: { ids: checkLength(batch.ids), entropy_bits: batch.entropyBits },
          warnings: new Set(batch.ids).size < batch.ids.length ? ['Some of these values are the same, because so few are possible. Raise size.'] : []
        };
      }
    }
  ]
};
