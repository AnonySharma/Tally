import type { Account, Txn } from '../modules/tally-capture/src';
import { lines } from './accounts';
import { tagLabel, type Config } from './config';

export type HistoryPeriod = 'month' | '30d' | 'all';
/** `min`/`max` are amounts as typed; `from`/`to` are dates as typed (dd/mm/yy or dd/mm/yyyy). Anything unreadable is ignored. */
export type Filters = { q: string; period: HistoryPeriod; account: string | null; section: string | null; min: string; max: string; from: string; to: string };
export const NO_FILTERS: Filters = { q: '', period: 'all', account: null, section: null, min: '', max: '', from: '', to: '' };

/** "5/3/24", "05-03-2024" or "5.3.2024" as local midnight; null if it is not a real date. */
export function parseDay(s: string): number | null {
  const m = s.trim().match(/^(\d{1,2})[/.\-](\d{1,2})[/.\-](\d{2}|\d{4})$/);
  if (!m) return null;
  const d = +m[1], mo = +m[2], y = m[3].length === 2 ? 2000 + +m[3] : +m[3];
  const dt = new Date(y, mo - 1, d);
  return dt.getFullYear() === y && dt.getMonth() === mo - 1 && dt.getDate() === d ? dt.getTime() : null;
}
const amt = (s: string) => { const n = parseFloat(s.replace(/,/g, '')); return s.trim() && Number.isFinite(n) ? n : null; };
/** How many of the dropdown-style filters are narrowing the list (the search words are not counted). */
export const activeFilters = (f: Filters) => (f.period !== 'all' ? 1 : 0) + (f.account ? 1 : 0) + (f.section ? 1 : 0) + (amt(f.min) != null || amt(f.max) != null ? 1 : 0) + (parseDay(f.from) != null || parseDay(f.to) != null ? 1 : 0);

const DAY = 86400000;
const startOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();

/**
 * Tagged payments matching every search word (in the merchant, note, category, split group, account name or amount) and every
 * filter, newest first.
 */
export function filterTxns(txns: Txn[], accounts: Account[], config: Config, f: Filters, now = new Date()): Txn[] {
  const periodFrom = f.period === 'month' ? new Date(now.getFullYear(), now.getMonth(), 1).getTime() : f.period === '30d' ? startOfDay(now) - 29 * DAY : 0;
  const from = Math.max(periodFrom, parseDay(f.from) ?? 0);
  const toDay = parseDay(f.to);
  const to = toDay == null ? Infinity : new Date(new Date(toDay).getFullYear(), new Date(toDay).getMonth(), new Date(toDay).getDate() + 1).getTime(); // the whole last day counts
  const lo = amt(f.min), hi = amt(f.max);
  const tags = f.section ? new Set(config.sections.find(s => s.id === f.section)?.tags ?? []) : null;
  const words = f.q.toLowerCase().split(/\s+/).filter(Boolean);
  const acct = new Map(accounts.map(a => [a.id, a.name]));
  return txns.filter(t => {
    if (!t.tag || t.ts < from || t.ts >= to) return false;
    if ((lo != null && t.amount < lo) || (hi != null && t.amount > hi)) return false;
    if (f.account && t.account !== f.account) return false;
    if (tags && !lines(t).some(l => tags.has(l.tag))) return false;
    if (!words.length) return true;
    const hay = [t.merchant, t.note, tagLabel(config, t), t.group, t.account ? acct.get(t.account) : '', String(t.amount), t.share != null ? String(t.share) : '']
      .filter(Boolean).join(' ').toLowerCase();
    return words.every(w => hay.includes(w));
  }).sort((a, b) => b.ts - a.ts);
}

export type DayGroup = { key: string; day: number; items: Txn[] };
/** Newest-first payments split into calendar days. */
export function byDay(sorted: Txn[]): DayGroup[] {
  const out: DayGroup[] = [];
  for (const t of sorted) {
    const day = startOfDay(new Date(t.ts));
    const last = out[out.length - 1];
    if (last && last.day === day) last.items.push(t); else out.push({ key: String(day), day, items: [t] });
  }
  return out;
}
