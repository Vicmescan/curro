const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

const isDateOnly = (iso: string) => /^\d{4}-\d{2}-\d{2}$/.test(iso);

/** Fecha solo-día interpretada en hora local (no UTC). */
export function parsePostedAt(iso: string): number {
  if (isDateOnly(iso)) {
    const [y, m, d] = iso.split('-').map(Number);
    return new Date(y, m - 1, d).getTime();
  }
  const t = Date.parse(iso);
  return Number.isNaN(t) ? 0 : t;
}

function startOfDay(t: number): number {
  const d = new Date(t);
  return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
}

/** "hace 2 días", "ayer", "hace 3 h"… */
export function timeAgo(iso: string, now = Date.now()): string {
  const t = parsePostedAt(iso);
  if (!t) return '';
  const diff = Math.max(0, now - t);

  if (!isDateOnly(iso) && diff < DAY) {
    if (diff < HOUR) return `hace ${Math.max(1, Math.round(diff / MINUTE))} min`;
    return `hace ${Math.round(diff / HOUR)} h`;
  }

  const days = Math.round((startOfDay(now) - startOfDay(t)) / DAY);
  if (days <= 0) return 'hoy';
  if (days === 1) return 'ayer';
  if (days < 14) return `hace ${days} días`;
  if (days < 60) return `hace ${Math.round(days / 7)} semanas`;
  const months = Math.round(days / 30);
  return months < 12 ? `hace ${months} meses` : 'hace más de un año';
}

export function isWithinDays(iso: string, days: number, now = Date.now()): boolean {
  return now - parsePostedAt(iso) <= days * DAY;
}
