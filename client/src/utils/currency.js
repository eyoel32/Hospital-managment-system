/**
 * Converts integer minor units (cents/santim) to formatted ETB string.
 */
export function formatETB(minorUnits = 0) {
  const major = Number(minorUnits || 0) / 100;
  return `ETB ${major.toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}
