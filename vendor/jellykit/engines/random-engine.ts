import { randomInt } from 'node:crypto';

// ============================================================================
// 4. CSPRNG RANDOMIZERS (node:crypto)
// ============================================================================

export function cryptoRandomInt(min: number, max: number): number {
  if (!Number.isSafeInteger(min) || !Number.isSafeInteger(max)) {
    throw new Error('The bounds must be whole numbers within ±9007199254740991.');
  }
  if (min > max) throw new Error('The minimum is above the maximum. Swap them.');
  if (max - min >= 2 ** 48 - 1) throw new Error('The bounds must be less than 281474976710655 apart.');
  // Drawing from 0 keeps the excluded upper end of randomInt a safe integer.
  return min + randomInt(0, max - min + 1);
}

function assertWholeInRange(label: string, value: number, min: number, max: number): void {
  if (!Number.isInteger(value) || value < min || value > max) {
    throw new Error(`${label} must be a whole number between ${min} and ${max}.`);
  }
}

export function cryptoShuffle<T>(items: readonly T[]): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = cryptoRandomInt(0, i);
    const tmp = arr[i];
    arr[i] = arr[j];
    arr[j] = tmp;
  }
  return arr;
}

export interface DiceRollResult {
  expression: string;
  count: number;
  sides: number;
  modifier: number;
  rolls: number[];
  subtotal: number;
  total: number;
  minPossible: number;
  maxPossible: number;
}

export function rollDiceExpression(expression: string): DiceRollResult {
  const clean = expression.trim().toLowerCase();
  const match = /^(\d*)d(\d+)(?:\s*([+-])\s*(\d+))?$/.exec(clean);
  if (!match) {
    throw new Error('Use dice notation like 2d6, d20, or 3d8+4, with one group of dice only.');
  }
  const count = match[1] ? Number(match[1]) : 1;
  const sides = Number(match[2]);
  const modifier = match[3] ? Number(`${match[3]}${match[4]}`) : 0;
  if (count < 1 || count > 200) throw new Error('Dice count must be between 1 and 200.');
  if (sides < 2 || sides > 10000) throw new Error('Dice sides must be between 2 and 10,000.');
  if (!Number.isSafeInteger(modifier) || !Number.isSafeInteger(count * sides + modifier)) {
    throw new Error('The modifier is too large to add exactly.');
  }

  const rolls: number[] = [];
  let subtotal = 0;
  for (let i = 0; i < count; i++) {
    const r = cryptoRandomInt(1, sides);
    rolls.push(r);
    subtotal += r;
  }

  return {
    expression: `${count}d${sides}${modifier === 0 ? '' : modifier > 0 ? `+${modifier}` : `${modifier}`}`,
    count,
    sides,
    modifier,
    rolls,
    subtotal,
    total: subtotal + modifier,
    minPossible: count + modifier,
    maxPossible: count * sides + modifier
  };
}

/** Draws numbers from min to max, both included. */
export function generateRandomNumbers(options: {
  min: number;
  max: number;
  /** 1 when absent. */
  count?: number;
  allowDuplicates: boolean;
  /** 0 when absent. */
  decimals?: number;
  sortOrder?: 'none' | 'asc' | 'desc';
}): number[] {
  const { min, max, count = 1, allowDuplicates, decimals = 0, sortOrder = 'none' } = options;
  if (!Number.isFinite(min) || !Number.isFinite(max)) {
    throw new Error('Minimum and maximum must be finite numbers.');
  }
  assertWholeInRange('Count', count, 1, 500);
  assertWholeInRange('Decimals', decimals, 0, 6);
  if (min > max) throw new Error('The minimum is above the maximum. Swap them.');
  if (!['none', 'asc', 'desc'].includes(sortOrder)) {
    throw new Error('The sort order must be "none", "asc" or "desc".');
  }

  // Whole numbers are drawn, then divided, so every result is in range and has the asked decimals.
  const factor = 10 ** decimals;
  const scale = (bound: number): number => {
    const scaled = Math.round(bound * factor);
    if (!Number.isSafeInteger(scaled)) {
      throw new Error(`${bound} is too large for exact results with ${decimals} decimals.`);
    }
    if (scaled / factor !== bound) {
      throw new Error(`${bound} has more than ${decimals} decimals. Raise decimals or round the bound.`);
    }
    return scaled;
  };
  const lo = scale(min);
  const hi = scale(max);
  const available = hi - lo + 1;
  if (hi - lo >= 2 ** 48 - 1) {
    const widest = (2 ** 48 - 1) / factor;
    throw new Error(
      `${decimals > 0 ? `With ${decimals} decimals, the` : 'The'} minimum and maximum must be less than ${widest} apart. Use ${decimals > 0 ? 'fewer decimals or ' : ''}a smaller range.`
    );
  }

  let results: number[] = [];
  if (allowDuplicates) {
    for (let i = 0; i < count; i++) results.push(cryptoRandomInt(lo, hi));
  } else if (count > available) {
    throw new Error(`Cannot pick ${count} unique numbers from ${available} values.`);
  } else if (available <= 5000) {
    const pool = Array.from({ length: available }, (_, i) => lo + i);
    results = cryptoShuffle(pool).slice(0, count);
  } else {
    const seen = new Set<number>();
    while (seen.size < count) {
      seen.add(cryptoRandomInt(lo, hi));
    }
    results = Array.from(seen);
  }
  results = results.map((n) => n / factor);

  if (sortOrder === 'asc') results.sort((a, b) => a - b);
  else if (sortOrder === 'desc') results.sort((a, b) => b - a);
  return results;
}

export function pickRandomItems(
  items: readonly string[],
  count = 1,
  allowDuplicates = false
): string[] {
  if (items.length === 0) throw new Error('Provide at least one item to pick from.');
  const blank = items.findIndex((s) => s.trim() === '');
  if (blank !== -1) throw new Error(`Item ${blank + 1} is blank. Remove it or give it a name.`);
  assertWholeInRange('Pick count', count, 1, 200);
  if (!allowDuplicates && count > items.length) {
    throw new Error(`Cannot pick ${count} unique items from ${items.length} candidates.`);
  }
  if (!allowDuplicates) {
    return cryptoShuffle(items).slice(0, count);
  }
  const picked: string[] = [];
  for (let i = 0; i < count; i++) {
    picked.push(items[cryptoRandomInt(0, items.length - 1)]);
  }
  return picked;
}

const FIRST_NAMES_NEUTRAL = [
  'Avery', 'Rowan', 'Quinn', 'Jordan', 'Sage', 'Kai', 'Morgan', 'Ellis', 'Dakota', 'Reese',
  'Taylor', 'Devon', 'Phoenix', 'River', 'Skyler', 'Emerson', 'Finley', 'Hayden', 'Remy', 'Blake'
] as const;

const FIRST_NAMES_FEM = [
  'Elena', 'Maya', 'Clara', 'Nadia', 'Priya', 'Sofia', 'Amina', 'Hana', 'Zoe', 'Camille',
  'Freya', 'Lydia', 'Nora', 'Tessa', 'Yuna', 'Aria', 'Ines', 'Meera', 'Sienna', 'Vera'
] as const;

const FIRST_NAMES_MASC = [
  'Liam', 'Mateo', 'Arjun', 'Noah', 'Soren', 'Kieran', 'Lucas', 'Tariq', 'Elias', 'Rafael',
  'Julian', 'Darius', 'Henrik', 'Milo', 'Omar', 'Theo', 'Victor', 'Caleb', 'Kenji', 'Gideon'
] as const;

const LAST_NAMES = [
  'Vance', 'Patel', 'Lindqvist', 'Morales', 'Nakamura', 'Okafor', 'Bennett', 'Kowalski',
  'Mercer', 'Chen', 'Alvarez', 'Haddad', 'Sato', 'Keller', 'Sterling', 'Bhatia',
  'Fontaine', 'Reyes', 'Gallagher', 'Mendez', 'Solis', 'Takahashi', 'Novak', 'Castellano'
] as const;

export type NameStyle = 'any' | 'neutral' | 'feminine' | 'masculine';

export function generateRandomNames(options: {
  /** 1 when absent. */
  count?: number;
  style?: NameStyle;
  includeLastName?: boolean;
  includeHandle?: boolean;
}): Array<{ fullName: string; handle?: string }> {
  const { count = 1, style = 'any', includeLastName = true, includeHandle = false } = options;
  assertWholeInRange('Count', count, 1, 100);
  if (!['any', 'neutral', 'feminine', 'masculine'].includes(style)) {
    throw new Error(`Unknown style "${style}". Use any, neutral, feminine or masculine.`);
  }

  const pool =
    style === 'neutral'
      ? [...FIRST_NAMES_NEUTRAL]
      : style === 'feminine'
        ? [...FIRST_NAMES_FEM]
        : style === 'masculine'
          ? [...FIRST_NAMES_MASC]
          : [...FIRST_NAMES_NEUTRAL, ...FIRST_NAMES_FEM, ...FIRST_NAMES_MASC];

  const results: Array<{ fullName: string; handle?: string }> = [];
  for (let i = 0; i < count; i++) {
    const first = pool[cryptoRandomInt(0, pool.length - 1)];
    const last = LAST_NAMES[cryptoRandomInt(0, LAST_NAMES.length - 1)];
    const fullName = includeLastName ? `${first} ${last}` : first;
    const suffix = cryptoRandomInt(10, 999);
    const handle = includeHandle
      ? `@${first.toLowerCase()}${includeLastName ? `.${last.toLowerCase()}` : ''}${suffix}`
      : undefined;
    results.push({ fullName, handle });
  }
  return results;
}

export type ColorHarmonyMode = 'random' | 'pastel' | 'vibrant' | 'dark' | 'monochrome';

export interface RandomColorItem {
  hex: string;
  rgb: string;
  hsl: string;
  r: number;
  g: number;
  b: number;
  h: number;
  s: number;
  l: number;
  contrastInk: '#111111' | '#ffffff';
}

export function hslToRgb(h: number, s: number, l: number): { r: number; g: number; b: number } {
  const sn = s / 100;
  const ln = l / 100;
  const c = (1 - Math.abs(2 * ln - 1)) * sn;
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
  const m = ln - c / 2;
  let rp = 0;
  let gp = 0;
  let bp = 0;
  if (h < 60) {
    rp = c;
    gp = x;
  } else if (h < 120) {
    rp = x;
    gp = c;
  } else if (h < 180) {
    gp = c;
    bp = x;
  } else if (h < 240) {
    gp = x;
    bp = c;
  } else if (h < 300) {
    rp = x;
    bp = c;
  } else {
    rp = c;
    bp = x;
  }
  return {
    r: Math.round((rp + m) * 255),
    g: Math.round((gp + m) * 255),
    b: Math.round((bp + m) * 255)
  };
}

export function generateRandomColors(
  count = 5,
  mode: ColorHarmonyMode = 'random'
): RandomColorItem[] {
  assertWholeInRange('Count', count, 1, 24);
  if (!['random', 'pastel', 'vibrant', 'dark', 'monochrome'].includes(mode)) {
    throw new Error(`Unknown mode "${mode}". Use random, pastel, vibrant, dark or monochrome.`);
  }
  const baseHue = cryptoRandomInt(0, 359);
  const colors: RandomColorItem[] = [];

  for (let i = 0; i < count; i++) {
    let h = cryptoRandomInt(0, 359);
    let s = cryptoRandomInt(25, 95);
    let l = cryptoRandomInt(20, 82);

    if (mode === 'pastel') {
      s = cryptoRandomInt(55, 85);
      l = cryptoRandomInt(75, 90);
    } else if (mode === 'vibrant') {
      s = cryptoRandomInt(78, 100);
      l = cryptoRandomInt(45, 62);
    } else if (mode === 'dark') {
      s = cryptoRandomInt(20, 70);
      l = cryptoRandomInt(12, 32);
    } else if (mode === 'monochrome') {
      h = baseHue;
      s = cryptoRandomInt(45, 75);
      l = Math.round(18 + (i / Math.max(1, count - 1)) * 66);
    }

    const { r, g, b } = hslToRgb(h, s, l);
    const hex = `#${[r, g, b].map((v) => v.toString(16).padStart(2, '0')).join('')}`.toUpperCase();
    const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;

    colors.push({
      hex,
      rgb: `rgb(${r}, ${g}, ${b})`,
      hsl: `hsl(${h}, ${s}%, ${l}%)`,
      r,
      g,
      b,
      h,
      s,
      l,
      contrastInk: luminance > 0.58 ? '#111111' : '#ffffff'
    });
  }

  return colors;
}
