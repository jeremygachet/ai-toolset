import { decodeHTML, decodeHTMLStrict } from 'entities';

/** Decodes as HTML does, once, and only with the closing ";". References to no valid character stay as they are. */
export function decodeHtmlEntities(input: string): string {
  return input.replace(/&(?:#(?:[xX]([0-9a-fA-F]+)|([0-9]+))|[a-zA-Z][a-zA-Z0-9]+);/g, (full, hex?: string, dec?: string) => {
    if (hex ?? dec) {
      const cp = hex ? parseInt(hex, 16) : parseInt(dec!, 10);
      if (cp === 0 || cp > 0x10ffff || (cp >= 0xd800 && cp <= 0xdfff)) return full;
    }
    return decodeHTMLStrict(full);
  });
}

/** The references of a text that decoding leaves as they are: unknown, no valid character, or no closing ";". */
export function undecodedReferences(input: string): string[] {
  const refs = input.match(/&(?:#[xX]?[0-9a-fA-F]+|[a-zA-Z][a-zA-Z0-9]*);?/g) ?? [];
  return refs.filter((ref) => (ref.endsWith(';') ? decodeHtmlEntities(ref) === ref : decodeHTML(ref) !== ref));
}
