import type { Family } from '../lib/operation';
import { barcode } from './barcode';
import { csv } from './csv';
import { dates } from './dates';
import { encoding } from './encoding';
import { fake } from './fake';
import { finance } from './finance';
import { hashFiles } from './hash-files';
import { json } from './json';
import { math } from './math';
import { pdfPages } from './pdf-pages';
import { pdfRead } from './pdf-read';
import { qr } from './qr';
import { random } from './random';
import { sql } from './sql';
import { text } from './text';
import { units } from './units';

/** The families in the order of the list. */
export const families: Family[] = [math, finance, units, dates, random, fake, encoding, text, csv, json, pdfPages, pdfRead, qr, barcode, hashFiles, sql];
