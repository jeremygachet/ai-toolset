/** The same as core, with every tool loaded: for tests and for building the documents. The program loads one family at a time instead. */
import { families } from '../tools/index';
import { registerFamily } from './core';

for (const family of families) registerFamily(family);

export * from './core';
