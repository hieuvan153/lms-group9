const pad = (n: number): string => String(n).padStart(2, '0');

/**
 * An ISO 8601 time as the value of a `datetime-local` field (YYYY-MM-DDTHH:mm) in the browser's
 * time zone; an empty string for no time.
 */
export function toLocalInput(iso: string | null | undefined): string {
  if (!iso) {
    return '';
  }
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) {
    return '';
  }
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(
    d.getHours(),
  )}:${pad(d.getMinutes())}`;
}

/**
 * A `datetime-local` value as ISO 8601 with the browser's offset, for example
 * `2026-12-01T08:00:00+07:00` (contracts/api.md: times are sent with their offset).
 */
export function localInputToIso(local: string): string {
  const [datePart, timePart = '00:00'] = local.split('T');
  const [y, m, d] = datePart.split('-').map(Number);
  const [hh, mm] = timePart.split(':').map(Number);
  const date = new Date(y, m - 1, d, hh, mm);
  const offset = -date.getTimezoneOffset();
  const sign = offset >= 0 ? '+' : '-';
  const abs = Math.abs(offset);
  return `${datePart}T${pad(hh)}:${pad(mm)}:00${sign}${pad(Math.floor(abs / 60))}:${pad(abs % 60)}`;
}

/** The time of a `datetime-local` value in milliseconds, for comparing two fields. */
export function localInputTime(local: string): number {
  const [datePart, timePart = '00:00'] = local.split('T');
  const [y, m, d] = datePart.split('-').map(Number);
  const [hh, mm] = timePart.split(':').map(Number);
  return new Date(y, m - 1, d, hh, mm).getTime();
}
