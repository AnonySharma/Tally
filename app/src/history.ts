import type { Account, Txn } from '../modules/tally-capture/src';
import { tagIn, type Config } from './config';

export type HistoryPeriod = 'month' | '30d' | 'all';
export type Filters = { q: string; period: HistoryPeriod; account: string | null; section: string | null };
export const NO_FILTERS: Filters = { q: '', period: 'all', account: null, section: null };
/** How many of the dropdown-style filters are narrowing the list (the search words are not counted). */
export const activeFilters = (f: Filters) => (f.period !== 'all' ? 1 : 0) + (f.account ? 1 : 0) + (f.section ? 1 : 0);

const DAY = 86400000;
const startOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();

/**
 * Tagged payments matching every search word (in the merchant, note, category, split group, account name or amount) and every
 * filter, newest first.
 */
export function filterTxns(txns: Txn[], accounts: Account[], config: Config, f: Filters, now = new Date()): Txn[] {
  const from = f.period === 'month' ? new Date(now.getFullYear(), now.getMonth(), 1).getTime() : f.period === '30d' ? startOfDay(now) - 29 * DAY : 0;
  const tags = f.section ? new Set(config.sections.find(s => s.id === f.section)?.tags ?? []) : null;
  const words = f.q.toLowerCase().split(/\s+/).filter(Boolean);
  const acct = new Map(accounts.map(a => [a.id, a.name]));
  return txns.filter(t => {
    if (!t.tag || t.ts < from) return false;
    if (f.account && t.account !== f.account) return false;
    if (tags && !tags.has(t.tag)) return false;
    if (!words.length) return true;
    const hay = [t.merchant, t.note, tagIn(config, t.tag)?.label, t.group, t.account ? acct.get(t.account) : '', String(t.amount), t.share != null ? String(t.share) : '']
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
