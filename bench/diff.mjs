import { cold, random, warm, weigh } from './lib.mjs';
import { codeFact, packageFact } from './pkg-facts.mjs';
import { diffLines } from 'diff';
import { diff as myersDiff } from 'fast-myers-diff';

const lines = (text) => text.split(/(?<=\n)/).filter(Boolean);

const withDiff = (a, b) => {
  const parts = diffLines(a, b, { maxEditLength: 1000 });
  return parts && parts.map(({ value, added, removed }) => ({ value, added: !!added, removed: !!removed }));
};

const withMyers = (a, b) => {
  const x = lines(a);
  const y = lines(b);
  const parts = [];
  let at = 0;
  const same = (to) => to > at && parts.push({ value: x.slice(at, to).join(''), added: false, removed: false });
  for (const [sx, ex, sy, ey] of myersDiff(x, y)) {
    same(sx);
    if (ex > sx) parts.push({ value: x.slice(sx, ex).join(''), added: false, removed: true });
    if (ey > sy) parts.push({ value: y.slice(sy, ey).join(''), added: true, removed: false });
    at = ex;
  }
  same(x.length);
  return parts;
};

function lcsLength(x, y) {
  let row = new Array(y.length + 1).fill(0);
  for (const a of x) {
    const next = [0];
    y.forEach((b, j) => next.push(a === b ? row[j] + 1 : Math.max(row[j + 1], next[j])));
    row = next;
  }
  return row[y.length];
}

function makeCases() {
  const rnd = random(9);
  const cases = [];
  const alphabet = ['a\n', 'b\n', 'c\n', '\n', 'd e\n', 'a\r\n', 'ligne 5\n'];
  const small = (letters) => Array.from({ length: rnd(13) }, () => alphabet[rnd(letters)]).join('');
  for (let i = 0; i < 5000; i++) {
    const letters = 1 + rnd(alphabet.length);
    cases.push({ kind: 'small', a: small(letters), b: small(letters) });
  }
  for (let i = 0; i < 600; i++) {
    const cut = (text) => (rnd(2) ? text : text.replace(/\r?\n$/, ''));
    cases.push({ kind: 'no final line break', a: cut(small(4)), b: cut(small(4)) });
  }
  for (let i = 0; i < 200; i++) {
    const a = Array.from({ length: 50 + rnd(250) }, (_, n) => `line ${rnd(3) ? n : rnd(40)}\n`);
    const b = a.filter(() => rnd(12)).flatMap((line) => (rnd(12) ? [line] : [line, `new ${rnd(30)}\n`]));
    cases.push({ kind: 'edited document', a: a.join(''), b: b.join('') });
  }
  cases.push({ kind: 'edge', a: '', b: '' }, { kind: 'edge', a: '', b: 'x\n' }, { kind: 'edge', a: 'x\n', b: '' }, { kind: 'edge', a: 'é\n日本\n😀\n', b: 'é\n日本語\n😀\n' });
  return cases;
}

const count = (parts) => parts.filter((part) => part.added || part.removed).reduce((sum, part) => sum + lines(part.value).length, 0);

function judge(run) {
  const bad = { gaveUp: 0, notRebuilt: 0, notMinimal: 0 };
  const examples = [];
  const cases = makeCases();
  const results = [];
  for (const { kind, a, b } of cases) {
    const parts = run(a, b);
    results.push(parts);
    const note = (key, text) => (bad[key]++ || examples.length < 3) && examples.push(`${key}: ${text}`);
    const show = JSON.stringify({ a, b });
    if (!parts) note('gaveUp', show);
    else if (parts.filter((p) => !p.added).map((p) => p.value).join('') !== a || parts.filter((p) => !p.removed).map((p) => p.value).join('') !== b) note('notRebuilt', `${kind} ${show} gives ${JSON.stringify(parts)}`);
    else if (count(parts) !== lines(a).length + lines(b).length - 2 * lcsLength(lines(a), lines(b))) note('notMinimal', `${kind} ${show} gives ${count(parts)} changed lines: ${JSON.stringify(parts)}`);
  }
  const failed = bad.gaveUp + bad.notRebuilt + bad.notMinimal;
  return { passed: cases.length - failed, total: cases.length, bad, examples, results, cases };
}

function hostile(run) {
  const rnd = random(3);
  const distinct = (n, tag) => Array.from({ length: n }, (_, i) => `${tag}${i}\n`).join('');
  const facts = [];
  const noisy = (n) => Array.from({ length: n }, () => `${rnd(2)}\n`).join('');
  for (const [name, a, b] of [
    ['3000 lines with nothing in common', distinct(3000, 'a'), distinct(3000, 'b')],
    ['4000 lines of two repeated values in another random order', noisy(4000), noisy(4000)],
    ['one line of 2,000,000 characters against another', 'x'.repeat(2e6) + '\n', 'y'.repeat(2e6) + '\n']
  ]) {
    const parts = run(a, b);
    facts.push(`${name}: ${parts ? `finished, ${count(parts)} changed lines, text rebuilt: ${parts.filter((p) => !p.removed).map((p) => p.value).join('') === b}` : 'refused (gave up past its limit)'}`);
  }
  return facts;
}

export default async function ({ quick, times }) {
  const candidates = [
    { name: 'diff 9 diffLines', pkg: 'diff', run: withDiff, import: "import { diffLines } from 'diff'; globalThis.use = diffLines;", call: "diffLines(a, b, { maxEditLength: 1000 })" },
    { name: 'fast-myers-diff 3.2', pkg: 'fast-myers-diff', run: withMyers, import: "import { diff } from 'fast-myers-diff'; globalThis.use = diff;", call: 'diff(lines(a), lines(b))' }
  ];
  const judged = candidates.map((candidate) => judge(candidate.run));
  const rnd = random(5);
  const document = (n) => Array.from({ length: n }, (_, i) => `line ${i} of the page with some words\n`);
  const edited = (docLines) => docLines.map((line) => (rnd(100) < 2 ? `changed ${rnd(1e6)}\n` : line));
  const small = document(100);
  const big = document(20000);
  const inputs = { 'page of 100 lines, 2% changed': [small.join(''), edited(small).join('')], '20,000 lines, 2% changed': [big.join(''), edited(big).join('')], '1,500 lines nothing in common': [document(1500).join(''), document(1500).map((l) => `x${l}`).join('')] };

  const result = [];
  for (const [i, candidate] of candidates.entries()) {
    const { passed, total, bad, examples, results, cases } = judged[i];
    const other = judged[1 - i].results;
    const disagree = cases.flatMap(({ a, b }, n) => (JSON.stringify(results[n]) !== JSON.stringify(other[n]) ? [{ a, b, mine: results[n], other: other[n] }] : []));
    const differences = [
      `failures: gave up ${bad.gaveUp}, text not rebuilt ${bad.notRebuilt}, not the fewest lines ${bad.notMinimal}`,
      ...examples.slice(0, 3).map((text) => text.slice(0, 300)),
      `same edits as the other candidate in ${total - disagree.length} of ${total} cases (both can be minimal and still pick different edits)`,
      ...disagree.filter((d, n, all) => all.findIndex((e) => e.a === d.a && e.b === d.b) === n).slice(0, 3).map(({ a, b, mine, other: theirs }) => `${JSON.stringify({ a, b })}: this ${JSON.stringify(mine)} / other ${JSON.stringify(theirs)}`.slice(0, 500))
    ].slice(0, 10);
    const entry = {
      name: candidate.name,
      correct: { passed, total },
      differences,
      security: [codeFact(candidate.pkg), packageFact(candidate.pkg), ...hostile(candidate.run), candidate.pkg === 'diff' ? 'maxEditLength 1000 stops the search: the project then falls back to its own Hunt-Szymanski code' : 'no limit on the number of changes: time grows with lines x changes, memory with the shorter text', 'no object keys are read from the input: prototype pollution does not apply (texts only)']
    };
    if (!quick) {
      entry.weight = await weigh(candidate.import);
      const setup = `const lines = (t) => t.split(/(?<=\\n)/).filter(Boolean); const inputs = ${JSON.stringify({ page: inputs['page of 100 lines, 2% changed'] })};\n`;
      entry.cold = cold(`${candidate.import}\n${setup}const [a, b] = inputs.page; const out = ${candidate.call}; [...out];`, times);
      entry.warm = {};
      for (const [name, [a, b]] of Object.entries(inputs)) entry.warm[name] = await warm(() => candidate.run(a, b), times);
    }
    result.push(entry);
  }
  return {
    title: 'Line diff of two texts',
    job: 'Toolset compares the text of two PDFs line by line: vendor/jellykit/engines/pdf-inspect-crypto.ts:1581 diffLines(leftText, rightText, { maxEditLength: 1000 }) and uses added/removed/value of each part (:1679 formatPatch)',
    candidates: result
  };
}
