import type { Recurring } from './config';

export const monthKey = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
const daysIn = (y: number, m: number) => new Date(y, m + 1, 0).getDate();

/**
 * `last` for a brand-new item: the newest month that counts as already handled. If this month's day has passed, this month is
 * skipped (it starts next month); otherwise last month is "handled", so it posts when its day arrives.
 */
export function lastPosted(day: number, now = new Date()): string {
  return monthKey(now.getDate() >= Math.min(day, daysIn(now.getFullYear(), now.getMonth())) ? now : new Date(now.getFullYear(), now.getMonth() - 1, 1));
}

export type Due = { r: Recurring; month: string; at: number };

/**
 * Every month since the item last posted whose day has come, oldest first (at most a year back), each stamped at 9am on its own day,
 * so a month missed while the app stayed closed is still posted, on the right date. An item with no history only posts this month.
 */
export function dueRecurring(list: Recurring[], now: Date): Due[] {
  const out: Due[] = [];
  const cur = now.getFullYear() * 12 + now.getMonth();
  for (const r of list) {
    let from = cur;
    if (/^\d{4}-\d{2}$/.test(r.last)) from = Math.max(cur - 12, Number(r.last.slice(0, 4)) * 12 + Number(r.last.slice(5)) - 1);
    else from = cur - 1; // legacy / empty: first candidate is this month
    for (let k = from + 1; k <= cur; k++) {
      const y = Math.floor(k / 12), m = k % 12;
      const day = Math.min(r.day, daysIn(y, m));
      const at = new Date(y, m, day, 9, 0).getTime();
      if (at > now.getTime() && k === cur) break;
      out.push({ r, month: monthKey(new Date(y, m, 1)), at: Math.min(at, now.getTime()) });
    }
  }
  return out;
}
