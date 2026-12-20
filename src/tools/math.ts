import { type Family, type Field, ToolError } from '../lib/operation';

// Engines load only when an operation runs, so that the list stays fast.
const engine = () => import('../../vendor/jellykit/engines/math-calculators');
const listEngine = () => import('../../vendor/jellykit/engines/csv-json-engine');

const number: Field = { type: 'number' };
const positive: Field = { type: 'number', exclusiveMinimum: 0 };
const numberOrText: Field = { type: ['number', 'string'], description: 'A plain number; between quotes above 2^53.' };
const values: Field = { type: 'array', items: number, minItems: 1 };

const invalid = (message: string, fix?: string) => new ToolError('INVALID_INPUT', message, fix);

/** Removes the noise of binary fractions: 0.30000000000000004 becomes 0.3. Whole numbers up to 2^53 stay as they are. */
const tidy = (value: number) => (Number.isSafeInteger(value) ? value : Number(value.toPrecision(15)));

/** An exact decimal text as a number, or still as text when a number would lose digits. */
function exactNumber(text: string): number | string {
  const short = text.includes('.') ? text.replace(/\.?0+$/, '') : text;
  const value = Number(short);
  if (!short.includes('.')) return Number.isSafeInteger(value) ? value : short;
  return short.replace(/[-.]/g, '').replace(/^0+/, '').length <= 15 ? value : short;
}

/** The value with all its digits where the engine knows them, else rounded to 15 digits. */
function showValue({ value, exact, warnings }: { value: number; exact: string | null; warnings: string[] }) {
  const isDecimal = exact !== null && !exact.includes('/');
  // The engine speaks of its own fields "value" and "exact" here.
  const others = warnings.filter((warning) => !warning.startsWith('"value" is rounded'));
  if (!isDecimal && others.length < warnings.length) others.push('The value is rounded to 15 significant digits.');
  return {
    result: { value: isDecimal ? exactNumber(exact) : tidy(value), ...(exact && !isDecimal && exact.length <= 20 && { fraction: exact }) },
    warnings: others
  };
}

/** "1.250" is 1,250 in some countries. Nothing else in the answer would show how it was read. */
const pointConvention = (...texts: string[]) =>
  texts.some((text) => /(?<![\d.])[1-9]\d{0,2}\.\d{3}(?![\d.])/.test(text)) ? ['A point is a decimal point: 1.250 is one and a quarter, not 1250.'] : [];

/** The position after the operand that starts at i: a number, a constant, a group or a function call. */
function skipOperand(tokens: string[], start: number): number {
  let i = start;
  while (tokens[i] === '-' || tokens[i] === '+') i++;
  if (/^[a-z_]/i.test(tokens[i] ?? '') && tokens[i + 1] === '(') i++;
  let depth = 0;
  do {
    if (tokens[i] === '(') depth++;
    if (tokens[i] === ')') depth--;
    i++;
  } while (depth > 0 && i < tokens.length);
  while (tokens[i] === '!') i++;
  return i;
}

/** Conventions that another calculator may not share, only where the expression depends on them. */
function expressionConventions(expression: string, tokens: string[], angleMode?: string): string[] {
  const uses = (...names: string[]) => names.some((name) => tokens.includes(name));
  const isSigned = tokens.some((token, i) => token === '-' && (i === 0 || '(,*/%+-'.includes(tokens[i - 1])) && tokens[skipOperand(tokens, i + 1)] === '^');
  const isChained = tokens.some((token, i) => token === '^' && tokens[skipOperand(tokens, i + 1)] === '^');
  const hasHiddenProduct = tokens.filter((token) => token === '*').length > (expression.match(/[*×]/g)?.length ?? 0);
  return [
    uses('sin', 'cos', 'tan', 'asin', 'acos', 'atan') && `Angles are in ${angleMode}.`,
    uses('%') && '% is the remainder of a division, with the sign of the first number, not a percentage.',
    uses('log') && 'log is the logarithm in base 10; ln is the natural one.',
    uses('round') && 'round gives a whole number, and halves go away from zero.',
    isSigned && 'A power comes before a minus sign: -2^2 is -4. Excel gives 4.',
    isChained && 'Powers are read from the right: 2^3^2 is 2^(3^2). Excel reads them from the left.',
    hasHiddenProduct && uses('/', '%', '^') && 'A product without a sign is an ordinary one: 1/2pi is (1/2)*pi.'
  ].filter((text) => text !== false);
}

const LIST_LIMIT = 20;
/** Long lists are cut, and the warning says so. */
function shorten(list: number[], name: string, warnings: string[]): number[] {
  if (list.length > LIST_LIMIT) warnings.push(`Only the first ${LIST_LIMIT} of ${list.length} ${name} are shown.`);
  return list.slice(0, LIST_LIMIT);
}

/** With labels, the share of each item is listed up to this number of items. */
const DETAIL_LIMIT = 100;

export const math: Family = {
  id: 'math',
  title: 'Calculations and statistics',
  operations: [
    {
      name: 'evaluate_expression',
      title: 'Calculate a formula with + - * / ^, brackets, roots, logarithms and trigonometry',
      fields: {
        expression: {
          type: 'string',
          minLength: 1,
          maxLength: 500,
          description:
            'Decimals with a point, no thousands separator. % is modulo, log is base 10, ^ is power. Also ! pi e tau phi; sqrt cbrt root(x, n) pow(x, y) ln log2 exp abs round floor ceil sign min max ncr(n, r) npr(n, r); sin cos tan asin acos atan sinh cosh tanh and their inverses.'
        },
        angle_mode: { type: 'string', enum: ['degrees', 'radians'], description: 'Needed with sin, cos, tan and their inverses.' }
      },
      required: ['expression'],
      hint: '%=modulo, log=log10',
      example: { expression: '2 + 3 * 4^2' },
      async run({ expression, angle_mode }) {
        if (!angle_mode && /(?<![a-z_])a?(?:sin|cos|tan)\s*\(/i.test(expression)) {
          throw invalid('The expression has an angle, and angle_mode is missing', 'Add angle_mode: degrees or radians.');
        }
        if (/%\s*(?:$|[)*/^,])/.test(expression)) throw invalid('% is modulo here, not a percentage', 'Write 10/100 for 10 %.');
        if (/(?<![a-z_])(?:min|max)\s*\(/i.test(expression) && /\d,\d/.test(expression)) {
          throw invalid(
            'With min() or max(), a comma between two digits can be a decimal comma or a separator',
            'Write decimals with a point, and put a space after each comma that separates two numbers.'
          );
        }
        const angleMode = angle_mode && (angle_mode === 'degrees' ? 'DEG' : 'RAD');
        const evaluated = (await engine()).evaluateExpression(expression, { angleMode });
        return { ...showValue(evaluated), assumptions: [...pointConvention(expression), ...expressionConventions(expression, evaluated.tokens, angle_mode)] };
      }
    },
    {
      name: 'percentage',
      title: 'Calculate a percentage: 15% of 240, 36 as a share of 240, or the total of which 36 is 15%',
      fields: { percent: number, part: number, whole: number },
      required: [],
      hint: 'exactly 2 of the 3',
      example: { percent: 15, whole: 240 },
      async run({ percent, part, whole }) {
        if ([percent, part, whole].filter((value) => value !== undefined).length !== 2) {
          throw invalid('Give exactly two of percent, part and whole', 'The third one is calculated: part is percent % of whole.');
        }
        const { calculatePercentage } = await engine();
        const found =
          part === undefined
            ? calculatePercentage('percentOf', percent, whole)
            : percent === undefined
              ? calculatePercentage('whatPercent', part, whole)
              : calculatePercentage('percentBase', part, percent);
        const solved = tidy(found.primaryValue);
        return {
          result: {
            percent: percent ?? solved,
            part: part ?? solved,
            whole: whole ?? solved,
            whole_plus_part: tidy(found.addedValue),
            whole_minus_part: tidy(found.subtractedValue)
          }
        };
      }
    },
    {
      name: 'percentage_change',
      title: 'Calculate the percentage change between two values, with the difference and the multiplier',
      fields: { from: number, to: number },
      required: ['from', 'to'],
      example: { from: 80, to: 100 },
      async run({ from, to }) {
        const change = (await engine()).calculatePercentageChange(from, to);
        return {
          result: {
            change_percent: tidy(change.percentChange),
            absolute_change: tidy(change.absoluteChange),
            ...(change.multiplier !== null && { multiplier: tidy(change.multiplier) })
          },
          warnings: change.warnings
        };
      }
    },
    {
      name: 'aspect_ratio',
      title: 'Calculate the aspect ratio of an image or screen, then the missing size to resize it without distortion',
      fields: { width: positive, height: positive, target_width: positive, target_height: positive },
      required: ['width', 'height'],
      hint: 'at most 1 target',
      example: { width: 1920, height: 1080, target_width: 1280 },
      async run({ width, height, target_width, target_height }) {
        if (target_width !== undefined && target_height !== undefined) {
          throw invalid('Give only one of target_width and target_height', 'The other one is calculated.');
        }
        const ratio = (await engine()).calculateAspectRatio(width, height, { targetWidth: target_width, targetHeight: target_height });
        const scaled = ratio.scaledWidth !== null && ratio.scaledHeight !== null ? [tidy(ratio.scaledWidth), tidy(ratio.scaledHeight)] : undefined;
        return {
          result: {
            ratio: ratio.simplified,
            decimal_ratio: tidy(ratio.decimalRatio),
            ...(ratio.commonMatch !== 'Custom ratio' && { common_format: `${ratio.commonMatch}${ratio.commonMatchIsExact ? '' : ' (approximate)'}` }),
            orientation: ratio.orientation.toLowerCase(),
            ...(scaled && { scaled_width: scaled[0], scaled_height: scaled[1] })
          },
          assumptions: scaled?.some((size) => !Number.isInteger(size)) ? ['The scaled size is not rounded to whole pixels.'] : []
        };
      }
    },
    {
      name: 'simplify_or_split_ratio',
      title: 'Simplify a ratio between two numbers, and split a total into shares that follow that ratio',
      fields: { a: positive, b: positive, total_to_split: positive },
      required: ['a', 'b'],
      example: { a: 4, b: 6, total_to_split: 100 },
      async run({ a, b, total_to_split }) {
        const ratio = (await engine()).calculateRatio(a, b, total_to_split);
        return {
          result: {
            ratio: ratio.simplifiedLabel,
            a_divided_by_b: tidy(ratio.decimalValue),
            percent_a: tidy(ratio.percentA),
            percent_b: tidy(ratio.percentB),
            ...(ratio.shareA !== null && ratio.shareB !== null && { share_a: tidy(ratio.shareA), share_b: tidy(ratio.shareB) })
          },
          assumptions: total_to_split === undefined ? [] : ['The shares are not rounded to cents or whole units.']
        };
      }
    },
    {
      name: 'solve_proportion',
      title: 'Solve a rule of three a/b = c/d by finding the missing value from the other three',
      fields: { solve_for: { type: 'string', enum: ['a', 'b', 'c', 'd'] }, a: number, b: number, c: number, d: number },
      required: ['solve_for'],
      hint: 'a/b=c/d; give the 3 other terms',
      example: { solve_for: 'd', a: 3, b: 4, c: 9 },
      async run({ solve_for, ...terms }) {
        const others = ['a', 'b', 'c', 'd'].filter((name) => name !== solve_for);
        if (terms[solve_for] !== undefined || others.some((name) => terms[name] === undefined)) {
          throw invalid(`To solve for ${solve_for}, give exactly ${others.join(', ')}`, 'The terms stand for a/b = c/d.');
        }
        const given = { a: 0, b: 0, c: 0, d: 0, ...terms };
        const { solvedValue } = (await engine()).solveProportion(solve_for.toUpperCase(), given);
        const value = tidy(solvedValue);
        const all = { ...given, [solve_for]: value };
        return { result: { [solve_for]: value, equation: `${all.a} / ${all.b} = ${all.c} / ${all.d}` } };
      }
    },
    {
      name: 'power',
      title: 'Calculate a power, keeping every digit when possible, with a negative or decimal exponent',
      fields: { base: number, exponent: number },
      required: ['base', 'exponent'],
      example: { base: 2, exponent: 10 },
      async run({ base, exponent }) {
        return showValue((await engine()).calculateExponent(base, exponent));
      }
    },
    {
      name: 'factorial',
      title: 'Calculate the factorial of a whole number from 0 to 1000, with all its digits and trailing zeros',
      fields: { n: { type: 'integer', minimum: 0, maximum: 1000 } },
      required: ['n'],
      example: { n: 20 },
      async run({ n }) {
        const { exact, digitCount, trailingZeros, scientific } = (await engine()).calculateFactorial(n);
        return { result: { value: exactNumber(exact), digits: digitCount, trailing_zeros: trailingZeros, ...(digitCount > 21 && { approximately: scientific }) } };
      }
    },
    {
      name: 'fraction_arithmetic',
      title: 'Add, subtract, multiply or divide two fractions, mixed or decimal numbers, with a simplified result',
      fields: {
        left: { type: 'string', maxLength: 200, description: 'Such as 1/2, 1 1/2 or 0.75.' },
        operator: { type: 'string', enum: ['+', '-', '*', '/'] },
        right: { type: 'string', maxLength: 200 }
      },
      required: ['left', 'operator', 'right'],
      hint: '"1/2", "1 1/2" or "0.75"',
      example: { left: '1/2', operator: '+', right: '1/3' },
      async run({ left, operator, right }) {
        const { calculateFractions, fractionToDecimalString, fractionToNumber } = await engine();
        const { result, improper, mixed, warnings } = calculateFractions(left, right, operator);
        const exact = fractionToDecimalString(result);
        return {
          result: {
            fraction: improper,
            ...(mixed !== improper && { mixed_number: mixed }),
            decimal: exact === null ? tidy(fractionToNumber(result)) : exactNumber(exact)
          },
          assumptions: pointConvention(left, right),
          warnings
        };
      }
    },
    {
      name: 'gcd_lcm',
      title: 'Calculate the GCD and LCM of a list of whole numbers, and say whether they are relatively prime',
      fields: {
        integers: { type: 'array', items: { type: ['integer', 'string'] }, minItems: 2, maxItems: 100, card: '[int/str]', description: 'Above 2^53, between quotes.' }
      },
      required: ['integers'],
      example: { integers: [48, 180] },
      async run({ integers }) {
        for (const value of integers as (number | string)[]) {
          if (typeof value === 'number' ? !Number.isSafeInteger(value) : !/^[+-]?\d{1,1000}$/.test(value)) {
            throw invalid(
              `"${String(value).slice(0, 60)}" is not a whole number that can be used`,
              'Give digits only, without separators, and put numbers above 2^53 between quotes.'
            );
          }
        }
        const { gcd, lcm, areCoprime } = (await engine()).calculateGcdLcm(integers.join('; '));
        return { result: { gcd: exactNumber(String(gcd)), lcm: exactNumber(String(lcm)), coprime: areCoprime } };
      }
    },
    {
      name: 'logarithm',
      title: 'Calculate the logarithm of a positive number in base 10, base 2, base e (ln) or any other base',
      fields: {
        value: positive,
        base: { type: ['number', 'string'], card: 'num|"e"', description: 'A number, or "e" for the natural logarithm.' }
      },
      required: ['value', 'base'],
      example: { value: 1000, base: 10 },
      async run({ value, base }) {
        if (typeof base === 'string' && base !== 'e') {
          throw invalid('base must be a number or "e"', 'Send a number without quotes, or "e" for the natural logarithm.');
        }
        const found = (await engine()).calculateLogarithm(value, base === 'e' ? Math.E : base);
        return { result: { logarithm: tidy(base === 'e' ? found.lnValue : found.result), base } };
      }
    },
    {
      name: 'modulo',
      title: 'Calculate the quotient and remainder of a division, including with decimals or negative numbers',
      fields: { dividend: numberOrText, divisor: numberOrText },
      required: ['dividend', 'divisor'],
      example: { dividend: '-7', divisor: '3' },
      async run({ dividend, divisor }) {
        const found = (await engine()).calculateModulo(String(dividend), String(divisor));
        const truncated = { quotient: exactNumber(found.quotientTrunc), remainder: exactNumber(found.remainderTrunc) };
        const floored = { quotient: exactNumber(found.quotientFloor), remainder: exactNumber(found.remainderFloor) };
        const euclidean = exactNumber(found.euclideanMod);
        // A JSON number has no thousands separator, so only text can be read in two ways.
        const point = pointConvention(...[dividend, divisor].filter((value) => typeof value === 'string'));
        if (truncated.remainder === floored.remainder && euclidean === floored.remainder) {
          return { result: { ...truncated, divisible: found.divisible }, assumptions: point };
        }
        return {
          result: { truncated, floored, euclidean_remainder: euclidean, divisible: found.divisible },
          assumptions: [
            ...point,
            'With a negative number the remainder depends on the convention: floored is the one of Excel MOD and Python, truncated the one of JavaScript and C, and the Euclidean remainder is never negative.'
          ]
        };
      }
    },
    {
      name: 'check_prime_and_factor',
      title: 'Check whether a whole number is prime, and if not, break it into its prime factors',
      fields: { integer: numberOrText },
      required: ['integer'],
      slow: true,
      example: { integer: '318665857834031151167461' },
      async run({ integer }) {
        const found = (await engine()).checkPrimeNumber(String(integer));
        if (found.value < 2n) {
          return { result: { is_prime: false }, assumptions: ['Only whole numbers from 2 up can be prime or have prime factors.'] };
        }
        return {
          result: {
            is_prime: found.isPrime,
            ...(!found.isPrime && {
              factorization: found.factorizationText,
              factors: found.factors.map(({ prime, power }) => ({ prime: exactNumber(String(prime)), power })),
              divisor_count: found.divisorCount,
              ...(found.divisorsSample.length > 0 && { divisors: found.divisorsSample.map(Number) })
            }),
            ...(found.previousPrime !== null && { previous_prime: exactNumber(found.previousPrime) }),
            next_prime: exactNumber(found.nextPrime)
          }
        };
      }
    },
    {
      name: 'solve_quadratic',
      title: 'Solve a quadratic equation ax² + bx + c = 0, giving the discriminant, the roots and the vertex',
      fields: { a: number, b: number, c: number },
      required: ['a', 'b', 'c'],
      hint: 'ax^2+bx+c=0',
      example: { a: 1, b: -3, c: 2 },
      async run({ a, b, c }) {
        const found = (await engine()).solveQuadratic(a, b, c);
        const roots = found.realRoots.map(tidy);
        if (found.isLinear) return { result: { kind: 'linear equation', roots }, assumptions: ['a is 0, so the equation is bx + c = 0.'] };
        const { complexParts, discriminant, vertex, warnings } = found;
        return {
          result: {
            kind: complexParts ? 'no real root, two complex roots' : roots.length === 1 ? 'one double root' : 'two real roots',
            roots,
            ...(complexParts && {
              complex_roots: [1, -1].map((sign) => ({ real: tidy(complexParts.real), imaginary: tidy(sign * complexParts.imag) }))
            }),
            ...(discriminant !== null && { discriminant: tidy(discriminant) }),
            ...(vertex && { vertex: { x: tidy(vertex.x), y: tidy(vertex.y) } })
          },
          assumptions: ['The equation is ax^2 + bx + c = 0.'],
          warnings
        };
      }
    },
    {
      name: 'roman_numeral',
      title: 'Convert Roman numerals into a number, or a number into Roman numerals, in either direction',
      fields: { value: { type: ['integer', 'string'], description: 'Such as 1994 or MCMXCIV.' } },
      required: ['value'],
      example: { value: 'MCMXCIV' },
      async run({ value }) {
        const text = String(value).trim();
        const { arabicToRoman, romanToArabic } = await engine();
        const thousands = ['(V) means V x 1,000, written with a line above in print.'];
        if (/^\d+$/.test(text)) {
          const { romanAscii, extendedUsed } = arabicToRoman(Number(text));
          return { result: { roman: romanAscii }, assumptions: extendedUsed ? thousands : [] };
        }
        if (!/^[ivxlcdm()\u0304]+$/i.test(text)) {
          throw invalid('value is neither a whole number from 1 nor a Roman numeral', 'Use digits only, or the letters I, V, X, L, C, D, M.');
        }
        const { arabic, extendedUsed } = romanToArabic(text);
        return { result: { number: arabic }, assumptions: extendedUsed ? thousands : [] };
      }
    },
    {
      name: 'statistics',
      title: 'Describe a list of numbers: mean, median, standard deviation, quartiles and outliers, in one call',
      fields: { values },
      required: ['values'],
      example: { values: [2, 4, 4, 4, 5, 5, 7, 9] },
      async run({ values: list }) {
        const found = (await listEngine()).computeDescriptiveStats(list)!;
        const optional = (value: number | null) => (value === null ? undefined : tidy(value));
        // These come from sums of rounded logarithms and powers, so their last digits are noise.
        const rough = (value: number | null) => (value === null ? undefined : Number(value.toPrecision(12)));
        const shape = (value: number | null) => (value === null ? undefined : Number(value.toFixed(10)));
        const warnings: string[] = [];
        return {
          result: {
            count: found.count,
            // Every digit of a whole sum or an amount, but not the tail of summed thirds.
            sum: /\.\d{7}/.test(found.sumText) ? tidy(found.sum) : exactNumber(found.sumText),
            mean: tidy(found.mean),
            median: tidy(found.median),
            modes: shorten(found.modes, 'modes', warnings),
            min: found.min,
            max: found.max,
            range: tidy(found.range),
            sample_std_dev: optional(found.sampleStdDev),
            population_std_dev: tidy(found.populationStdDev),
            sample_variance: optional(found.sampleVariance),
            population_variance: tidy(found.populationVariance),
            q1: tidy(found.q1),
            q3: tidy(found.q3),
            outliers: shorten(found.outliers, 'outliers', warnings),
            geometric_mean: rough(found.geometricMean),
            harmonic_mean: rough(found.harmonicMean),
            skewness: shape(found.skewness),
            excess_kurtosis: shape(found.excessKurtosis)
          },
          assumptions: [
            'Sample deviation and variance divide by n - 1 (Excel STDEV.S), population ones by n (STDEV.P).',
            'Quartiles use linear interpolation (Excel QUARTILE.INC); outliers are more than 1.5 x (q3 - q1) outside the quartiles.',
            ...(found.skewness === null ? [] : ['Skewness and kurtosis are population values; Excel SKEW and KURT differ.'])
          ],
          warnings
        };
      }
    },
    {
      name: 'percentile',
      title: 'Find the percentile of a list of numbers, or the rank of a value within that list',
      fields: {
        values,
        percentile: { type: 'number', minimum: 0, maximum: 100 },
        score: { type: 'number', description: 'Gives the rank of this value.' },
        method: {
          type: 'string',
          enum: ['linear', 'nearest_position', 'lower', 'higher', 'midpoint'],
          description: 'Between two values. Only with percentile. Default linear, as Excel PERCENTILE.INC.'
        }
      },
      required: ['values'],
      hint: 'percentile or score',
      example: { values: [15, 20, 35, 40, 50], percentile: 40 },
      async run({ values: list, percentile, score, method }) {
        if ((percentile === undefined) === (score === undefined)) throw invalid('Give exactly one of percentile and score');
        const { computePercentile, computePercentileRank } = await listEngine();
        if (score !== undefined) {
          if (method !== undefined) throw invalid('method is only for percentile, not for score');
          const rank = computePercentileRank(list, score);
          return {
            result: {
              percentile_rank: tidy(rank.rankInclusive),
              percent_below: tidy(rank.rankExclusive),
              count_below: rank.belowCount,
              count_equal: rank.equalCount,
              count: rank.totalCount
            },
            assumptions: ['percentile_rank is the mid-rank: values equal to the score count half. Excel PERCENTRANK.INC differs.']
          };
        }
        const used = method ?? 'linear';
        const conventions: Record<string, string> = {
          linear: 'Linear interpolation between the two nearest values, as Excel PERCENTILE.INC.',
          nearest_position: 'The value nearest to the interpolated position. The textbook nearest-rank method can give another value.'
        };
        return {
          result: { value: tidy(computePercentile(list, percentile, used === 'nearest_position' ? 'nearest' : used)), percentile, method: used },
          assumptions: [conventions[used] ?? `Between two values, the method is ${used}; the position is counted as in Excel PERCENTILE.INC.`]
        };
      }
    },
    {
      name: 'weighted_average',
      title: 'Calculate a weighted average, where each value counts according to its coefficient or weight',
      fields: {
        items: {
          type: 'array',
          minItems: 1,
          items: {
            type: 'object',
            properties: { value: number, weight: { type: 'number', minimum: 0 }, label: { type: 'string', maxLength: 200 } },
            required: ['value', 'weight'],
            additionalProperties: false
          },
          description: 'Weights are relative and need not add up to 100. With labels, the share of each item is listed too.'
        }
      },
      required: ['items'],
      example: { items: [{ value: 80, weight: 3 }, { value: 90, weight: 1 }] },
      async run({ items }) {
        const rows = (items as { value: number; weight: number; label?: string }[]).map((item) => ({ ...item, label: item.label ?? '' }));
        const found = (await engine()).calculateWeightedAverage(rows);
        const wantsDetail = rows.some(({ label }) => label);
        const isLong = rows.length > DETAIL_LIMIT;
        const detail = found.contributions.map((row) => ({
          label: row.label,
          value: row.value,
          weight: row.weight,
          weight_percent: tidy(row.weightPct),
          contribution: tidy(row.contribution)
        }));
        return {
          result: {
            weighted_average: tidy(found.weightedMean),
            unweighted_average: tidy(found.unweightedMean),
            total_weight: tidy(found.totalWeight),
            count: found.rowCount
          },
          ...(wantsDetail && !isLong && { data: detail }),
          warnings: wantsDetail && isLong ? [`The share of each item is listed for at most ${DETAIL_LIMIT} items.`] : []
        };
      }
    }
  ]
};
