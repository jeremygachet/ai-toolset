import { expect, it } from 'vitest';
const names = ['csv-json-engine','dates-engine','random-engine','encoding-base','html-decode','math-calculators','finance-calculators','exact','pdf-assembly','text-analyze','unit-converters','pdf-inspect-crypto','json-core','json-tools','json-diff-schema','sql-engine','stats','encoding-crypto','dev-utilities'];
it.each(names)('%s loads in Node', async (n) => { expect(Object.keys(await import(`../../vendor/jellykit/engines/${n}.ts`)).length).toBeGreaterThan(0); });
