import { ApiError } from './ApiError.js';

export const ADDIS_TZ = 'Africa/Addis_Ababa';
export const ADDIS_OFFSET_MS = 3 * 60 * 60 * 1000; // EAT is UTC+3 (no DST)
export const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * Formats a Date as YYYY-MM-DD in Africa/Addis_Ababa timezone.
 */
export function getAddisDateString(date = new Date()) {
  const d = date instanceof Date ? date : new Date(date);
  const local = new Date(d.getTime() + ADDIS_OFFSET_MS);
  const y = local.getUTCFullYear();
  const m = String(local.getUTCMonth() + 1).padStart(2, '0');
  const day = String(local.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

/**
 * Parses a YYYY-MM-DD string into a UTC Date representing 00:00:00.000
 * in Africa/Addis_Ababa (UTC+3).
 */
export function parseAddisDateBoundary(dateStr, fieldName = 'date') {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(dateStr).trim());
  if (!match) {
    throw new ApiError(400, `Invalid ${fieldName} format. Expected YYYY-MM-DD.`);
  }
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const utcCheck = new Date(Date.UTC(year, month - 1, day));
  if (
    utcCheck.getUTCFullYear() !== year ||
    utcCheck.getUTCMonth() !== month - 1 ||
    utcCheck.getUTCDate() !== day
  ) {
    throw new ApiError(400, `Invalid calendar date for ${fieldName}.`);
  }
  return new Date(utcCheck.getTime() - ADDIS_OFFSET_MS);
}

/**
 * Computes day, week (Mon-Sun), month, and year UTC boundaries
 * for a given date (or YYYY-MM-DD string) in Africa/Addis_Ababa timezone.
 */
export function getAddisBoundaries(dateInput = new Date()) {
  const dateStr =
    typeof dateInput === 'string' && dateInput.trim()
      ? dateInput.trim()
      : getAddisDateString(dateInput || new Date());

  const todayStart = parseAddisDateBoundary(dateStr, 'date');
  const tomorrowStart = new Date(todayStart.getTime() + DAY_MS);

  const local = new Date(todayStart.getTime() + ADDIS_OFFSET_MS);
  const y = local.getUTCFullYear();
  const m = local.getUTCMonth();
  const dow = local.getUTCDay(); // 0=Sun..6=Sat

  // Calendar week starting Monday 00:00 EAT
  const daysSinceMonday = dow === 0 ? 6 : dow - 1;
  const weekStart = new Date(todayStart.getTime() - daysSinceMonday * DAY_MS);
  const weekEnd = new Date(weekStart.getTime() + 7 * DAY_MS);

  const monthStart = new Date(Date.UTC(y, m, 1) - ADDIS_OFFSET_MS);
  const monthEnd = new Date(Date.UTC(y, m + 1, 1) - ADDIS_OFFSET_MS);
  const daysInMonth = Math.round((monthEnd.getTime() - monthStart.getTime()) / DAY_MS);

  const yearStart = new Date(Date.UTC(y, 0, 1) - ADDIS_OFFSET_MS);
  const yearEnd = new Date(Date.UTC(y + 1, 0, 1) - ADDIS_OFFSET_MS);

  return {
    dateStr,
    year: y,
    month: m,
    daysInMonth,
    todayStart,
    tomorrowStart,
    weekStart,
    weekEnd,
    monthStart,
    monthEnd,
    yearStart,
    yearEnd,
  };
}
