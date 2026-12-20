import { assertOneOf } from './json-core';

/** An exact decimal: digits x 10^-scale. */
export interface Decimal {
  digits: bigint;
  scale: number;
}

/** Reads a plain decimal or scientific number exactly. Returns null for anything else, or an exponent beyond +/-400. */
export function parseDecimal(text: string): Decimal | null {
  const match = /^([+-]?\d+)(?:\.(\d+))?(?:[eE]([+-]?\d+))?$/.exec(text);
  const exponent = Number(match?.[3] ?? 0);
  if (!match || Math.abs(exponent) > 400) return null;
  const fraction = match[2] ?? '';
  const scale = fraction.length - exponent;
  const digits = BigInt(match[1] + fraction);
  return scale >= 0 ? { digits, scale } : { digits: digits * 10n ** BigInt(-scale), scale: 0 };
}

export function digitsAtScale(value: Decimal, scale: number): bigint {
  return value.digits * 10n ** BigInt(scale - value.scale);
}

export function compareDecimals(a: Decimal, b: Decimal): number {
  const scale = Math.max(a.scale, b.scale);
  const [x, y] = [digitsAtScale(a, scale), digitsAtScale(b, scale)];
  return x < y ? -1 : x > y ? 1 : 0;
}

export function sumDecimals(values: Decimal[]): Decimal {
  const scale = values.reduce((m, v) => Math.max(m, v.scale), 0);
  return { digits: values.reduce((sum, v) => sum + digitsAtScale(v, scale), 0n), scale };
}

/** value / divisor as decimal text, rounded half away from zero, without trailing zeros. */
export function divideDecimal(value: Decimal, divisor: number | bigint, decimals: number): string {
  const negative = value.digits < 0n;
  const numerator = (negative ? -value.digits : value.digits) * 10n ** BigInt(decimals);
  const denominator = BigInt(divisor) * 10n ** BigInt(value.scale);
  const rounded = (2n * numerator + denominator) / (2n * denominator);
  const digits = rounded.toString().padStart(decimals + 1, '0');
  const text = decimals === 0 ? digits : `${digits.slice(0, -decimals)}.${digits.slice(-decimals)}`.replace(/\.?0+$/, '');
  return negative && rounded !== 0n ? `-${text}` : text;
}

const exactDecimal = (value: number) => parseDecimal(String(value)) as Decimal;

/** The JavaScript number nearest to value / divisor, rounded once. */
function toNumber(value: Decimal, divisor: number | bigint = 1): number {
  return Number(divideDecimal(value, divisor, value.scale + 25 + String(divisor).length));
}

/** The exact total of weight x value. */
function combine(...terms: Array<[weight: number | bigint, value: number]>): Decimal {
  return sumDecimals(
    terms.map(([weight, value]) => {
      const { digits, scale } = exactDecimal(value);
      return { digits: BigInt(weight) * digits, scale };
    })
  );
}


export type PercentileMethod = 'linear' | 'nearest' | 'lower' | 'higher' | 'midpoint';

function requireFinite(values: number[], what = 'value'): void {
  const index = values.findIndex((v) => !Number.isFinite(v));
  if (index >= 0) throw new Error(`Every ${what} must be a finite number; number ${index + 1} is ${values[index]}.`);
}

const TOO_LARGE = 'The values are too large or too far apart to add up as JavaScript numbers. Divide them by a constant first.';

/** Totals, mean and variances of the decimal values. Each is computed in whole numbers and rounded once at the end. */
export function exactMoments(values: number[]) {
  const decimals = values.map(exactDecimal);
  const scale = decimals.reduce((m, d) => Math.max(m, d.scale), 0);
  const digits = decimals.map((d) => digitsAtScale(d, scale));
  const n = BigInt(values.length);
  const total = digits.reduce((sum, d) => sum + d, 0n);
  // n x (sum of squares) - total^2 is n times the sum of squared deviations.
  const spread = n * digits.reduce((sum, d) => sum + d * d, 0n) - total * total;
  const spreadOver = (divisor: bigint) => toNumber({ digits: spread, scale: 2 * scale }, divisor);
  const sumText = divideDecimal({ digits: total, scale }, 1, scale);
  const sum = Number(sumText);
  const sumOfSquares = spreadOver(n);
  if (!Number.isFinite(sum) || !Number.isFinite(sumOfSquares)) throw new Error(TOO_LARGE);
  if (spread > 0n && sumOfSquares < 2 ** -1022) {
    throw new Error('The differences between the values are too small to square as JavaScript numbers. Multiply the values by a constant first.');
  }
  return {
    sum,
    sumText,
    mean: toNumber({ digits: total, scale }, n),
    sumOfSquares,
    populationVariance: spreadOver(n * n),
    sampleVariance: n > 1n ? spreadOver(n * (n - 1n)) : null,
    /** How many values are at most k standard deviations from the mean. Compares the exact squares, because a rounded deviation can miss the edge. */
    countWithin: (k: bigint, mode: 'sample' | 'population') => {
      const limit = k * k * spread * n;
      const divisor = mode === 'sample' ? n - 1n : n;
      return digits.filter((d) => (n * d - total) ** 2n * divisor <= limit).length;
    },
    deviations: () => digits.map((d) => toNumber({ digits: n * d - total, scale }, n))
  };
}

export function computePercentile(sortedOrRaw: number[], p: number, method: PercentileMethod = 'linear'): number {
  assertOneOf('percentile method', method, ['linear', 'nearest', 'lower', 'higher', 'midpoint']);
  if (!(p >= 0 && p <= 100)) throw new Error(`The percentile must be from 0 to 100, not ${p}.`);
  if (sortedOrRaw.length === 0) throw new Error('A percentile needs at least one value.');
  requireFinite(sortedOrRaw);
  const sorted = [...sortedOrRaw].sort((a, b) => a - b);

  // In whole numbers, because 28 / 100 * 100 is 28.000000000000004 in binary fractions.
  const { digits, scale } = parseDecimal(String(p)) as Decimal;
  const numerator = digits * BigInt(sorted.length - 1);
  const denominator = 100n * 10n ** BigInt(scale);
  const lo = Number(numerator / denominator);
  const rest = numerator % denominator;
  const low = sorted[lo];
  const high = rest > 0n ? sorted[lo + 1] : low;
  const between = (part: bigint, whole: bigint) =>
    low === high ? low : toNumber(combine([whole - part, low], [part, high]), whole);

  switch (method) {
    case 'nearest':
      return 2n * rest >= denominator ? high : low;
    case 'lower':
      return low;
    case 'higher':
      return high;
    case 'midpoint':
      return between(1n, 2n);
    case 'linear':
    default:
      return between(rest, denominator);
  }
}

export function computePercentileRank(values: number[], score: number) {
  const n = values.length;
  if (n === 0) throw new Error('A percentile rank needs at least one value.');
  requireFinite(values);
  requireFinite([score], 'score');
  let belowCount = 0;
  let equalCount = 0;
  for (const v of values) {
    if (v < score) belowCount++;
    else if (v === score) equalCount++;
  }
  return {
    /** Mid-rank: values equal to the score count half. */
    rankInclusive: ((belowCount + 0.5 * equalCount) / n) * 100,
    rankExclusive: (belowCount / n) * 100,
    belowCount,
    equalCount,
    totalCount: n
  };
}

export interface HistogramBin {
  start: number;
  end: number;
  count: number;
  label: string;
}

export interface DescriptiveStatsResult {
  count: number;
  /** The JavaScript number nearest to the total; sumText is the exact total. */
  sum: number;
  sumText: string;
  mean: number;
  geometricMean: number | null;
  harmonicMean: number | null;
  median: number;
  modes: number[];
  modeFrequency: number;
  min: number;
  max: number;
  range: number;
  midrange: number;
  sumOfSquares: number;
  sampleVariance: number | null;
  populationVariance: number;
  sampleStdDev: number | null;
  populationStdDev: number;
  sem: number | null;
  cv: number | null;
  skewness: number | null;
  excessKurtosis: number | null;
  q1: number;
  q2: number;
  q3: number;
  iqr: number;
  lowerFence: number;
  upperFence: number;
  outliers: number[];
  sorted: number[];
  percentiles: Record<number, number>;
  histogram: HistogramBin[];
}

export function computeDescriptiveStats(
  values: number[],
  opts: { histogramBins?: number } = {}
): DescriptiveStatsResult | null {
  if (values.length === 0) return null;
  requireFinite(values);
  const n = values.length;
  const sorted = [...values].sort((a, b) => a - b);
  const { sum, sumText, mean, sumOfSquares: sumSq, populationVariance, sampleVariance, deviations } = exactMoments(values);
  const min = sorted[0];
  const max = sorted[n - 1];
  const range = toNumber(combine([1, max], [-1, min]));
  const midrange = toNumber(combine([1, min], [1, max]), 2);
  const median = computePercentile(sorted, 50, 'linear');

  let geometricMean: number | null = null;
  let harmonicMean: number | null = null;
  if (values.every((v) => v > 0)) {
    const logSum = values.reduce((acc, v) => acc + Math.log(v), 0);
    geometricMean = Math.exp(logSum / n);
    const invSum = values.reduce((acc, v) => acc + 1 / v, 0);
    harmonicMean = n / invSum;
  }

  const freq = new Map<number, number>();
  let maxFreq = 0;
  for (const v of sorted) {
    const c = (freq.get(v) ?? 0) + 1;
    freq.set(v, c);
    if (c > maxFreq) maxFreq = c;
  }
  const modes = maxFreq > 1 ? Array.from(freq.entries()).filter(([, c]) => c === maxFreq).map(([v]) => v) : [];

  if (harmonicMean === 0) throw new Error(TOO_LARGE);

  const populationStdDev = Math.sqrt(populationVariance);
  let z3 = 0;
  let z4 = 0;
  for (const deviation of deviations()) {
    const z = populationStdDev > 0 ? deviation / populationStdDev : 0;
    z3 += z ** 3;
    z4 += z ** 4;
  }
  const sampleStdDev = sampleVariance !== null ? Math.sqrt(sampleVariance) : null;
  const sem = sampleStdDev !== null ? sampleStdDev / Math.sqrt(n) : null;
  const cv = mean !== 0 && sampleStdDev !== null ? (sampleStdDev / Math.abs(mean)) * 100 : null;

  const skewness = populationStdDev > 0 && n > 2 ? z3 / n : null;
  const excessKurtosis = populationStdDev > 0 && n > 3 ? z4 / n - 3 : null;

  const q1 = computePercentile(sorted, 25, 'linear');
  const q2 = median;
  const q3 = computePercentile(sorted, 75, 'linear');
  // Four times the exact quartiles: the range, the fences and the outliers must not depend on the rounding of q1 and q3.
  const fourTimesQuartile = (quarter: number): Decimal => {
    const position = quarter * (n - 1);
    const below = Math.floor(position / 4);
    const part = position % 4;
    return combine([4 - part, sorted[below]], [part, sorted[Math.min(below + 1, n - 1)]]);
  };
  const [low, high] = [fourTimesQuartile(1), fourTimesQuartile(3)];
  const weigh = (lowWeight: bigint, highWeight: bigint) =>
    sumDecimals([{ ...low, digits: lowWeight * low.digits }, { ...high, digits: highWeight * high.digits }]);
  const iqr = toNumber(weigh(-1n, 1n), 4);
  // q1 - 1.5 x (q3 - q1) and q3 + 1.5 x (q3 - q1), times 8.
  const [lowerLimit, upperLimit] = [weigh(5n, -3n), weigh(-3n, 5n)];
  const lowerFence = toNumber(lowerLimit, 8);
  const upperFence = toNumber(upperLimit, 8);
  const outliers = sorted.filter((v) => {
    const value = combine([8, v]);
    return compareDecimals(value, lowerLimit) < 0 || compareDecimals(value, upperLimit) > 0;
  });

  const percentileMarks = [1, 5, 10, 25, 50, 75, 90, 95, 99];
  const percentiles: Record<number, number> = {};
  for (const p of percentileMarks) {
    percentiles[p] = computePercentile(sorted, p, 'linear');
  }

  const binCount = opts.histogramBins ?? Math.max(4, Math.min(14, Math.ceil(Math.sqrt(n))));
  const histogram: HistogramBin[] = [];
  if (range === 0) {
    histogram.push({ start: min, end: max, count: n, label: `${Number(min.toFixed(2))}` });
  } else {
    const step = range / binCount;
    for (let i = 0; i < binCount; i++) {
      const start = min + i * step;
      const end = i === binCount - 1 ? max : min + (i + 1) * step;
      histogram.push({
        start,
        end,
        count: 0,
        label: `${Number(start.toFixed(2))}–${Number(end.toFixed(2))}`
      });
    }
    for (const v of sorted) {
      let idx = Math.floor((v - min) / step);
      if (idx >= binCount) idx = binCount - 1;
      if (idx < 0) idx = 0;
      histogram[idx].count++;
    }
  }

  return {
    count: n,
    sum,
    sumText,
    mean,
    geometricMean,
    harmonicMean,
    median,
    modes,
    modeFrequency: maxFreq,
    min,
    max,
    range,
    midrange,
    sumOfSquares: sumSq,
    sampleVariance,
    populationVariance,
    sampleStdDev,
    populationStdDev,
    sem,
    cv,
    skewness,
    excessKurtosis,
    q1,
    q2,
    q3,
    iqr,
    lowerFence,
    upperFence,
    outliers,
    sorted,
    percentiles,
    histogram
  };
}
