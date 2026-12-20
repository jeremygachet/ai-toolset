import { type Args, type Family, type Outcome, ToolError } from '../lib/operation';
import type { M41RunOptions } from '../../vendor/jellykit/engines/encoding-base';

const converter = () => import('../../vendor/jellykit/engines/encoding-base');
const crypto = () => import('../../vendor/jellykit/engines/encoding-crypto');

/** The formats, with the name that the engine uses. */
const DIGESTS = ['md5', 'sha1', 'sha256', 'sha384', 'sha512'];

const FORMATS = {
  base64: 'base64',
  base32: 'base32-encoder',
  hex: 'hex-encoder',
  binary: 'binary-converter',
  octal: 'octal-converter',
  ascii: 'ascii-converter',
  code_points: 'code-point-converter',
  unicode_escapes: 'unicode-converter',
  html_entities: 'html-entities',
  url: 'url-encoder',
  morse: 'morse-code',
  rot13: 'rot13',
  rot47: 'rot13'
} as const;
type Format = keyof typeof FORMATS;

/** Where each option has an effect. Elsewhere it is refused, so that nobody believes it worked. */
const OPTIONS: Record<string, { formats: Format[]; encodeOnly: boolean }> = {
  url_safe: { formats: ['base64'], encodeOnly: true },
  padding: { formats: ['base64', 'base32'], encodeOnly: true },
  lowercase: { formats: ['base32'], encodeOnly: true },
  uppercase: { formats: ['hex'], encodeOnly: true },
  separator: { formats: ['hex', 'binary'], encodeOnly: true },
  number_base: { formats: ['ascii', 'code_points'], encodeOnly: false },
  html_mode: { formats: ['html_entities'], encodeOnly: true },
  escape_style: { formats: ['unicode_escapes'], encodeOnly: true },
  url_mode: { formats: ['url'], encodeOnly: false },
  plus_as_space: { formats: ['url'], encodeOnly: false }
};

const ASCII_BASES = { decimal: 'dec', hex: 'hex', octal: 'oct', binary: 'bin' } as const;

function checkOptions(args: Args): void {
  const { format, direction } = args;
  if (format === 'unicode_escapes' && direction === 'decode' && args.escape_style === 'css') {
    throw new ToolError('UNSUPPORTED', 'CSS escapes cannot be decoded here, only \\uXXXX and \\u{XXXXX}', 'Decode them another way and say so.');
  }
  for (const [name, { formats, encodeOnly }] of Object.entries(OPTIONS)) {
    if (args[name] === undefined || (formats.includes(format) && !(encodeOnly && direction === 'decode'))) continue;
    throw new ToolError('INVALID_INPUT', `${name} is only for ${encodeOnly ? 'encoding ' : ''}${formats.join(' and ')}`, `Leave ${name} out.`);
  }
  if (format === 'ascii' && args.number_base === undefined) {
    throw new ToolError('INVALID_INPUT', 'ascii needs number_base, because 101 is valid in all four', 'Give number_base: decimal, hex, octal or binary.');
  }
  if (format === 'code_points' && !['decimal', 'hex', undefined].includes(args.number_base)) throw new ToolError('INVALID_INPUT', 'For code_points, number_base is hex or decimal');
  if (format === 'binary' && !['space', 'none', undefined].includes(args.separator)) throw new ToolError('INVALID_INPUT', 'For binary, separator is space or none');
  if (format === 'url' && direction === 'encode' && args.url_mode === undefined) {
    throw new ToolError('INVALID_INPUT', 'Encoding a url needs url_mode', 'Give component for one value inside a link (: / ? & = are encoded too), or full for a whole link.');
  }
}

const DECODING_FIXES: Record<string, string> = {
  'base64 decode': 'Give the Base64 text alone, without a start such as "data:text/plain;base64,".',
  'url decode': 'Write a "%" that is not a code as %25. Codes of an older encoding, such as %E9 for é, are not supported: decode them another way and say so.'
};

/** The engine quotes parts of the text in its messages. They get quotation marks and a limit here. */
function quoteList(warning: string): string {
  const at = warning.indexOf(': ');
  if (at < 0 || warning.startsWith('Nothing was decoded')) return warning;
  return `${warning.slice(0, at)}: ${JSON.stringify(warning.slice(at + 2, at + 202))}`;
}

function explainConversion(args: Args, text: string): string[] {
  const { format, direction, path } = args;
  const isEncoding = direction === 'encode';
  const notes: string[] = [];
  if (['base64', 'base32', 'hex', 'binary', 'octal'].includes(format)) {
    notes.push('The text is taken as UTF-8 bytes.');
    if (isEncoding && /^\s*[-+]?\d+\s*$/.test(text)) notes.push('These are the signs of the number, one by one. To write a number in another base, use convert_number_base.');
  }
  if (format === 'html_entities' && isEncoding) {
    const mode = args.html_mode ?? 'named_and_non_ascii';
    notes.push(`html_mode is ${mode}${mode === 'minimal' ? ': accented letters stay as they are.' : ': accented letters are turned into codes too. minimal keeps them.'}`);
  }
  if (format === 'url' && !isEncoding) {
    if (args.url_mode === undefined) notes.push('url_mode is component: every code is decoded.');
    if (text.includes('+') && args.plus_as_space === undefined) notes.push('"+" stays "+". With plus_as_space true it becomes a space, as in web forms.');
  }
  if (format === 'morse') notes.push(isEncoding ? 'Capital and small letters have the same Morse code.' : 'Morse has no small letters, so the text is in capitals.');
  if (format === 'rot13' || format === 'rot47') notes.push('Encoding and decoding are the same step here. It is not encryption, and accented letters do not change.');
  if (path !== undefined && isEncoding && /[\r\n]$/.test(text)) notes.push('The line break at the end of the file is part of the text, so it is converted too.');
  return notes;
}

/** Claims that hold a date, in seconds since 1970. */
const JWT_DATES = { iat: 'issued_at', nbf: 'valid_from', exp: 'expires_at' } as const;

const MAX_INSPECTED = 120;

export const encoding: Family = {
  id: 'encoding',
  title: 'Text hashes and encodings',
  operations: [
    {
      name: 'convert_encoding',
      title: 'Encode or decode text in Base64, URL, HTML, hexadecimal, binary, Morse and more',
      source: 'text',
      savable: true,
      slow: true,
      fields: {
        format: { type: 'string', enum: Object.keys(FORMATS) },
        direction: { type: 'string', enum: ['encode', 'decode'] },
        url_mode: { type: 'string', enum: ['component', 'full'], description: 'url, needed to encode: component for one value inside a link, full for a whole link. Decoding default component.' },
        plus_as_space: { type: 'boolean', description: 'url: "+" stands for a space. Default false.' },
        number_base: { type: 'string', enum: ['decimal', 'hex', 'octal', 'binary'], description: 'Needed for ascii. For code_points: hex (default, with U+) or decimal.' },
        separator: { type: 'string', enum: ['space', 'none', 'colon', 'prefix'], description: 'Encoding hex (prefix gives 0x43 0x61) or binary (space or none). Default space.' },
        uppercase: { type: 'boolean', description: 'Encoding hex. Default false.' },
        lowercase: { type: 'boolean', description: 'Encoding base32. Default false.' },
        padding: { type: 'boolean', description: 'Encoding base64 or base32: "=" at the end. Default true.' },
        url_safe: { type: 'boolean', description: 'Encoding base64: - and _ instead of + and /. Default false.' },
        html_mode: {
          type: 'string',
          enum: ['minimal', 'named_and_non_ascii', 'numeric_dec', 'numeric_hex'],
          card: 'minimal|..',
          description: 'Encoding html_entities: minimal encodes & < > and quotes only. Default named_and_non_ascii, accented letters too.'
        },
        escape_style: { type: 'string', enum: ['js_es6', 'js_utf16', 'css'], description: 'Encoding unicode_escapes. Default js_es6.' }
      },
      required: ['format', 'direction'],
      hint: 'encoding url needs url_mode, ascii needs number_base',
      example: { text: 'Café', format: 'base64', direction: 'encode' },
      async run(args, _context, text): Promise<Outcome> {
        checkOptions(args);
        const format = args.format as Format;
        if (format === 'url' && args.direction === 'encode' && args.url_mode === 'full' && args.plus_as_space && text.includes('+')) {
          throw new ToolError('INVALID_INPUT', 'The text holds a "+", which full mode keeps, so it could not be told from a space', 'Leave plus_as_space out, or use url_mode component.');
        }
        const { runM41Conversion, conversionWarnings } = await converter();
        const options: M41RunOptions = {
          direction: args.direction,
          base64UrlSafe: args.url_safe,
          base64NoPad: args.padding === undefined ? undefined : !args.padding,
          base32Pad: args.padding,
          base32Lower: args.lowercase,
          hexSep: format === 'hex' ? args.separator : undefined,
          hexUpper: args.uppercase,
          binarySpaced: format === 'binary' ? args.separator !== 'none' : undefined,
          asciiFmt: format === 'ascii' ? ASCII_BASES[args.number_base as keyof typeof ASCII_BASES] : undefined,
          codePointRadix: format === 'code_points' && args.number_base ? (args.number_base === 'hex' ? 16 : 10) : undefined,
          htmlMode: args.html_mode?.replaceAll('_', '-'),
          urlMode: args.url_mode,
          // Explicit, because the engine once read "+" as a space by itself.
          urlPlusSpace: args.plus_as_space ?? false,
          unicodeStyle: args.escape_style?.replaceAll('_', '-'),
          rotVariant: format === 'rot47' ? 'rot47' : 'rot13',
          // The table of HTML entities is large, so it loads only to decode them.
          htmlDecoder: format === 'html_entities' && args.direction === 'decode' ? await import('../../vendor/jellykit/engines/html-decode') : undefined
        };
        let converted: string;
        try {
          converted = runM41Conversion(FORMATS[format], text, options);
        } catch (error) {
          if ((error as Error).name !== 'Error') throw error;
          // The message may quote a long part of the text.
          const message = (error as Error).message.slice(0, 400);
          if (/^Decoded .*not valid UTF-8 text$/.test(message)) {
            throw new ToolError('UNSUPPORTED', message, 'The bytes may be a file, such as a PDF or an image, or text in another encoding, such as windows-1252. Decode them another way and say so.');
          }
          throw new ToolError('INVALID_INPUT', message, DECODING_FIXES[`${format} ${args.direction}`]);
        }
        if (converted === '') throw new ToolError('INVALID_INPUT', 'There is nothing to convert in this text');
        return { content: converted, assumptions: explainConversion(args, text), warnings: conversionWarnings(FORMATS[format], text, options).map(quoteList) };
      }
    },
    {
      name: 'hash_text',
      title: 'Calculate the hash of a text with SHA-256, MD5 and other algorithms',
      fields: {
        text: { type: 'string', description: 'Exactly this text, as UTF-8. No line break is added. For a file, use checksum_file.' },
        algorithm: { type: 'string', enum: DIGESTS },
        algorithms: { type: 'array', items: { type: 'string', enum: DIGESTS }, minItems: 1, maxItems: 5, description: 'Several hashes of the same text. Instead of algorithm.' },
        digest_format: { type: 'string', enum: ['hex', 'base64'], description: 'Default hex.' }
      },
      required: ['text'],
      hint: 'exactly one of algorithm, algorithms',
      example: { text: 'hello world', algorithm: 'sha256' },
      async run({ text, algorithm, algorithms, digest_format = 'hex' }): Promise<Outcome> {
        if ((algorithm === undefined) === (algorithms === undefined)) throw new ToolError('INVALID_INPUT', 'Give exactly one of algorithm and algorithms');
        const unique: string[] = [...new Set<string>(algorithms ?? [algorithm])];
        if (algorithms !== undefined && unique.length !== algorithms.length) throw new ToolError('INVALID_INPUT', 'algorithms names an algorithm twice');
        const { digestText } = await crypto();
        const digests = unique.map((name) => digestText(text, name as 'md5', digest_format));
        // Each weak algorithm is named once.
        const warnings = digests.flatMap((digest) => digest.warnings);
        if (text === '') warnings.push('The text is empty. This is the hash of nothing.');
        else if (/^\s|\s$/.test(text)) warnings.push('The text starts or ends with a space or a line break, which changes the hash.');
        if (algorithm !== undefined) return { result: { algorithm, digest_format, digest: digests[0].digest }, warnings };
        return { result: { digest_format, digests: Object.fromEntries(digests.map(({ algorithm: name, digest }) => [name, digest])) }, warnings };
      }
    },
    {
      name: 'decode_jwt',
      title: "Read a JWT token's contents without verifying its signature",
      fields: { token: { type: 'string', minLength: 1 } },
      required: ['token'],
      hint: 'signature not checked',
      example: {
        token: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIxMjM0NTY3ODkwIiwibmFtZSI6IkpvaG4gRG9lIiwiaWF0IjoxNTE2MjM5MDIyfQ.c2lnbmF0dXJl'
      },
      async run({ token }): Promise<Outcome> {
        const { header, payload, warnings } = (await crypto()).parseJwtStructure(token);
        const times: Record<string, string> = {};
        for (const [claim, name] of Object.entries(JWT_DATES)) {
          const value = Object.hasOwn(payload, claim) ? payload[claim] : undefined;
          const date = typeof value === 'number' ? new Date(value * 1000) : undefined;
          if (date && !Number.isNaN(date.getTime())) times[name] = date.toISOString();
        }
        // These two messages of the engine hold names and values from the token, so they belong to the data.
        const isFromToken = (warning: string) => /^The (header|payload) holds (numbers|repeated keys)/.test(warning);
        const notes = warnings.filter(isFromToken);
        return {
          result: { signature_verified: false, ...times },
          data: { header, payload, ...(notes.length > 0 && { notes }) },
          warnings: [
            'Signature not verified: anyone can write a token with this content.',
            ...(notes.length > 0 ? ['The token holds rounded numbers or repeated keys. The notes in untrusted_content give them.'] : []),
            ...warnings.filter((warning) => !isFromToken(warning))
          ]
        };
      }
    },
    {
      name: 'inspect_unicode',
      title: 'Break down each character of a short text, even invisible ones',
      fields: { text: { type: 'string', minLength: 1, description: `At most ${MAX_INSPECTED} characters.` } },
      required: ['text'],
      hint: `up to ${MAX_INSPECTED} characters`,
      example: { text: 'é€' },
      async run({ text }): Promise<Outcome> {
        const { length } = Array.from(text as string);
        if (length > MAX_INSPECTED) {
          throw new ToolError('TOO_LARGE', `The text has ${length} characters; at most ${MAX_INSPECTED} fit in one answer`, 'Send the part that matters. To find spaces and invisible characters in a long text, use show_whitespace.');
        }
        const characters = (await converter()).inspectUnicode(text).map(({ index, char, hex, utf8Bytes, htmlEntity, block }) => ({
          index,
          char,
          code_point: hex,
          utf8_bytes: utf8Bytes || null,
          html_entity: htmlEntity,
          block
        }));
        return {
          data: { characters },
          assumptions: [
            'index starts at 0 and counts code points. One visible character, such as an emoji, can have several.',
            'char is null for a control character. Block names are approximate.'
          ]
        };
      }
    }
  ]
};
