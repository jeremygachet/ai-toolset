import { type Family, type Field, ToolError } from '../lib/operation';

// Engines load only when an operation runs, so that the list stays fast.
const engine = () => import('../../vendor/jellykit/engines/unit-converters');

const wholePixels: Field = { type: 'integer', minimum: 1 };
const positive: Field = { type: 'number', exclusiveMinimum: 0 };

/** Removes the noise of binary fractions: 0.30000000000000004 becomes 0.3. Whole numbers up to 2^53 stay as they are. */
const tidy = (value: number) => (Number.isSafeInteger(value) ? value : Number(value.toPrecision(15)));

/** US and imperial measures differ, so their names say which one is meant. */
const VOLUMES: Record<string, string> = { tsp_us: 'tsp', tbsp_us: 'tbsp', fl_oz_us: 'fl_oz', cup_us: 'cup', pt_us: 'pt', qt_us: 'qt', gal_us: 'gal', gal_imp: 'imp_gal' };

async function engineUnit(category: string, unit: string): Promise<string> {
  const { units: known } = (await engine()).UNIT_FAMILIES[category as 'volume'];
  const renamed = category === 'volume' ? VOLUMES : {};
  const hidden = new Set(Object.values(renamed));
  const names = [...known.map(({ id }) => id).filter((id) => !hidden.has(id)), ...Object.keys(renamed)];
  if (!names.includes(unit)) throw new ToolError('INVALID_INPUT', `There is no unit "${unit}" for ${category}`, `Units: ${names.join(', ')}.`);
  return renamed[unit] ?? unit;
}

export const units: Family = {
  id: 'units',
  title: 'Units and screens',
  operations: [
    {
      name: 'convert_unit',
      title: 'Convert a length, weight, volume, area, speed, temperature or byte value',
      fields: {
        category: { type: 'string', enum: ['length', 'weight', 'volume', 'area', 'speed', 'temperature', 'bytes'] },
        value: { type: 'number' },
        from_unit: { type: 'string', description: 'Such as km, mi, kg, lb, l, gal_us, C, F, MB or MiB. A wrong unit gives the list of units.' },
        to_unit: { type: 'string' }
      },
      required: ['category', 'value', 'from_unit', 'to_unit'],
      example: { category: 'length', value: 1, from_unit: 'mi', to_unit: 'km' },
      async run({ category, value, from_unit, to_unit }) {
        const { value: converted } = (await engine()).convertUnitExact(value, category, await engineUnit(category, from_unit), await engineUnit(category, to_unit));
        const assumptions = [];
        if (category === 'bytes') assumptions.push('KB, MB, GB and TB are powers of 1,000; KiB, MiB, GiB and TiB are powers of 1,024.');
        if (category === 'temperature') assumptions.push('This converts a temperature, not a difference between two temperatures.');
        if ([from_unit, to_unit].includes('mach')) assumptions.push('Mach 1 is 343 m/s.');
        return { result: { value: tidy(converted), unit: to_unit }, assumptions };
      }
    },
    {
      name: 'convert_number_base',
      title: 'Convert a number to binary, decimal or hexadecimal, or any base from 2 to 36',
      fields: {
        number: { type: 'string', minLength: 1 },
        from_base: { type: 'integer', minimum: 2, maximum: 36 },
        to_base: { type: 'integer', minimum: 2, maximum: 36 },
        uppercase: { type: 'boolean', description: 'Default true.' }
      },
      required: ['number', 'from_base', 'to_base'],
      example: { number: '255', from_base: 10, to_base: 16 },
      async run({ number, from_base, to_base, uppercase }) {
        if (/\s/.test(number.trim())) throw new ToolError('INVALID_INPUT', 'number has a space inside');
        const { targetValue, truncated, isNegative } = (await engine()).convertNumberBase(number, from_base, to_base, { uppercase });
        return {
          result: { value: targetValue, base: to_base },
          assumptions: isNegative ? ["The minus sign is kept; this is not two's complement."] : [],
          warnings: truncated ? ['The fraction does not end in this base, so its last digits are left out.'] : []
        };
      }
    },
    {
      name: 'screen_ppi',
      title: 'Calculate the pixel density (PPI) of a screen from its resolution and diagonal',
      fields: { width_px: wholePixels, height_px: wholePixels, diagonal_inches: positive },
      required: ['width_px', 'height_px', 'diagonal_inches'],
      example: { width_px: 1920, height_px: 1080, diagonal_inches: 24 },
      async run({ width_px, height_px, diagonal_inches }) {
        const metrics = (await engine()).calculateDpiMetrics(width_px, height_px, diagonal_inches);
        return {
          result: {
            ppi: tidy(metrics.ppi),
            dot_pitch_mm: tidy(metrics.dotPitchMm),
            aspect_ratio: metrics.aspectRatio,
            megapixels: metrics.megapixels,
            width_cm: tidy(metrics.physicalWidthCm),
            height_cm: tidy(metrics.physicalHeightCm)
          }
        };
      }
    },
    {
      name: 'image_print_size',
      title: 'Calculate the print size of an image from its pixel dimensions',
      fields: { width_px: wholePixels, height_px: wholePixels, target_dpi: positive },
      required: ['width_px', 'height_px', 'target_dpi'],
      example: { width_px: 3000, height_px: 2400, target_dpi: 300 },
      async run({ width_px, height_px, target_dpi }) {
        const metrics = (await engine()).calculateResolutionMetrics(width_px, height_px, target_dpi);
        return {
          result: {
            width_in: tidy(metrics.printWidthIn),
            height_in: tidy(metrics.printHeightIn),
            width_cm: tidy(metrics.printWidthCm),
            height_cm: tidy(metrics.printHeightCm),
            megapixels: metrics.megapixels,
            aspect_ratio: metrics.aspectRatio,
            orientation: metrics.orientation.toLowerCase()
          }
        };
      }
    }
  ]
};
