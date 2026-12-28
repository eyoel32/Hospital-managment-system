export const ADDIS_TZ = 'Africa/Addis_Ababa';

/**
 * Returns today's date string (YYYY-MM-DD) in Africa/Addis_Ababa timezone.
 * Avoids UTC date shifts from `new Date().toISOString().split('T')[0]`.
 */
export function getAddisToday() {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: ADDIS_TZ,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(new Date());

  const year = parts.find((p) => p.type === 'year')?.value;
  const month = parts.find((p) => p.type === 'month')?.value;
  const day = parts.find((p) => p.type === 'day')?.value;

  return `${year}-${month}-${day}`;
}
