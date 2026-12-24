import type { Recurring } from './config';

export const monthKey = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;

/** Items whose day has come this month and haven't posted yet. */
export function dueRecurring(list: Recurring[], now: Date): Recurring[] {
  const last = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
  return list.filter(r => r.last !== monthKey(now) && now.getDate() >= Math.min(r.day, last));
}
