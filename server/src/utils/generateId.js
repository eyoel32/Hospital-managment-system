import crypto from 'crypto';

/**
 * Generates a prefixed unique identifier using a timestamp and random hex.
 * Example: PAT-20261213-A1B2C3
 */
export function generatePrefixedId(prefix) {
  const datePart = new Date().toISOString().slice(0, 10).replace(/-/g, '');
  const randomPart = crypto.randomBytes(3).toString('hex').toUpperCase();
  return `${prefix}-${datePart}-${randomPart}`;
}
