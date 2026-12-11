/**
 * Compact relative time for attribution lines (e.g. "2 days ago").
 * Hermes-safe fallback when Intl.RelativeTimeFormat is missing.
 */
export function formatRelativeTime(
  iso: string | null | undefined,
  locale = 'en',
): string | null {
  if (!iso) return null;
  const then = Date.parse(iso);
  if (!Number.isFinite(then)) return null;

  const deltaSeconds = Math.round((then - Date.now()) / 1000);
  const abs = Math.abs(deltaSeconds);

  try {
    const rtf = new Intl.RelativeTimeFormat(locale, { numeric: 'auto' });
    if (abs < 60) return rtf.format(deltaSeconds, 'second');
    const minutes = Math.round(deltaSeconds / 60);
    if (Math.abs(minutes) < 60) return rtf.format(minutes, 'minute');
    const hours = Math.round(minutes / 60);
    if (Math.abs(hours) < 48) return rtf.format(hours, 'hour');
    const days = Math.round(hours / 24);
    if (Math.abs(days) < 30) return rtf.format(days, 'day');
    const months = Math.round(days / 30);
    if (Math.abs(months) < 12) return rtf.format(months, 'month');
    return rtf.format(Math.round(days / 365), 'year');
  } catch {
    const past = deltaSeconds <= 0;
    const pick = (value: number, unit: string) => {
      const label = `${value} ${unit}${value === 1 ? '' : 's'}`;
      return past ? `${label} ago` : `in ${label}`;
    };
    if (abs < 60) return pick(Math.max(abs, 1), 'second');
    const mins = Math.round(abs / 60);
    if (mins < 60) return pick(mins, 'minute');
    const hours = Math.round(mins / 60);
    if (hours < 48) return pick(hours, 'hour');
    const days = Math.round(hours / 24);
    if (days < 45) return pick(days, 'day');
    const months = Math.round(days / 30);
    if (months < 18) return pick(months, 'month');
    return pick(Math.max(Math.round(days / 365), 1), 'year');
  }
}
