import type { Txn } from '../modules/tally-capture/src';
import { lines } from './accounts';
import type { Config } from './config';
import { rupees } from './format';

const monthStart = (now: Date) => new Date(now.getFullYear(), now.getMonth(), 1).getTime();
const monthEnd = (now: Date) => new Date(now.getFullYear(), now.getMonth() + 1, 1).getTime();

/** What I've spent in these categories during the calendar month of `now` (my share, less refunds). */
export function spendIn(txns: Txn[], tags: string[], now = new Date()): number {
  const from = monthStart(now), to = monthEnd(now);
  const set = new Set(tags);
  return txns.filter(t => !!t.tag && t.ts >= from && t.ts < to)
    .reduce((n, t) => n + lines(t).reduce((a, l) => (set.has(l.tag) ? a + l.v : a), 0), 0);
}
export const monthSpend = (txns: Txn[], tag: string, now = new Date()) => spendIn(txns, [tag], now);

export type BudgetRow = { kind: 'cat' | 'sec'; id: string; name: string; limit: number; spent: number; pct: number; color?: string };

/** Every budget with how much of its limit is used this month, fullest first. Sections count all their categories together. */
export function budgetRows(txns: Txn[], config: Config, now = new Date()): BudgetRow[] {
  const rows: BudgetRow[] = [];
  for (const [id, limit] of Object.entries(config.budgets)) {
    const cat = config.tags.find(c => c.id === id);
    if (!cat || !(limit > 0)) continue;
    const spent = monthSpend(txns, id, now);
    rows.push({ kind: 'cat', id, name: cat.label, limit, spent, pct: spent / limit, color: cat.color });
  }
  for (const [id, limit] of Object.entries(config.sectionBudgets)) {
    const sec = config.sections.find(s => s.id === id);
    if (!sec || !(limit > 0)) continue;
    const spent = spendIn(txns, sec.tags, now);
    rows.push({ kind: 'sec', id, name: sec.name, limit, spent, pct: spent / limit });
  }
  return rows.sort((a, b) => b.pct - a.pct);
}

/**
 * Warnings after a payment was tagged `tag` for `added` rupees: the category's own budget and every section budget that
 * contains it. Over the limit warns every time; 80% warns once, on the payment that crosses it. `txns` already holds the payment.
 */
export function nudges(txns: Txn[], config: Config, tag: string, added: number, now = new Date()): string[] {
  const out: { sev: number; msg: string }[] = [];
  const check = (name: string, limit: number | undefined, spent: number) => {
    if (!limit || limit <= 0) return;
    if (spent >= limit) out.push({ sev: 2, msg: `${name}: over budget, ${rupees(spent)} of ${rupees(limit)}` });
    else if (spent >= 0.8 * limit && spent - added < 0.8 * limit) out.push({ sev: 1, msg: `${name}: ${Math.round((spent / limit) * 100)}% of ${rupees(limit)} used this month` });
  };
  const cat = config.tags.find(c => c.id === tag);
  check(cat?.label ?? tag, config.budgets[tag], monthSpend(txns, tag, now));
  for (const sec of config.sections) if (sec.tags.includes(tag)) check(sec.name, config.sectionBudgets[sec.id], spendIn(txns, sec.tags, now));
  return out.sort((a, b) => b.sev - a.sev).slice(0, 2).map(o => o.msg);
}
