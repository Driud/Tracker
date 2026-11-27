import { differenceInCalendarDays, format, parseISO, isValid } from 'date-fns';

export function todayIso(): string {
  return format(new Date(), 'yyyy-MM-dd');
}

export function parseIsoDate(iso: string | null | undefined): Date | null {
  if (!iso) return null;
  const d = parseISO(iso);
  return isValid(d) ? d : null;
}

export function formatShortDate(iso: string | null | undefined): string {
  const d = parseIsoDate(iso);
  if (!d) return '';
  return format(d, 'd MMM');
}

export function formatFullDate(iso: string | null | undefined): string {
  const d = parseIsoDate(iso);
  if (!d) return '';
  return format(d, 'd MMM yyyy');
}

export function daysUntil(iso: string | null | undefined, fromDate = new Date()): number | null {
  const d = parseIsoDate(iso);
  if (!d) return null;
  return differenceInCalendarDays(d, fromDate);
}

export function formatCountdown(days: number | null): string | null {
  if (days === null) return null;
  if (days === 0) return 'today';
  if (days === 1) return 'tomorrow';
  if (days > 1) return `in ${days} days`;
  if (days === -1) return 'yesterday';
  return `${Math.abs(days)} days ago`;
}
