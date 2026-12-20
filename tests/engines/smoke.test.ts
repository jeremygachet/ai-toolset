import { expect, it } from 'vitest';
const names = ['csv-json-engine','dates-engine','random-engine','encoding-base','math-calculators','finance-calculators','pdf-assembly','text-analyze','unit-converters','pdf-inspect-crypto','code-formatters','encoding-crypto','dev-utilities','zip-binary-engine'];
it.each(names)('%s loads in Node', async (n) => { expect(Object.keys(await import(`../../vendor/jellykit/engines/${n}.ts`)).length).toBeGreaterThan(0); });
