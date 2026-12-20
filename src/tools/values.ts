/** Removes the noise of binary fractions: 0.30000000000000004 becomes 0.3. Whole numbers up to 2^53 stay as they are. */
export const tidy = (value: number) => (Number.isSafeInteger(value) ? value : Number(value.toPrecision(15)));
