import type { Account, Txn } from '../modules/tally-capture/src';
import type { Config } from './config';
import { budgetRows } from './budgets';
import { bySection, compute } from './insights';

export type Month = { y: number; m: number };
export const monthOf = (d: Date): Month => ({ y: d.getFullYear(), m: d.getMonth() });
export const sameMonth = (a: Month, b: Month) => a.y === b.y && a.m === b.m;
export const shiftMonth = (a: Month, by: number): Month => { const d = new Date(a.y, a.m + by, 1); return monthOf(d); };
export const monthLabel = (a: Month) => new Date(a.y, a.m, 1).toLocaleDateString('en-IN', { month: 'long', year: 'numeric' });

/** The month a bill should open on: last month while it is still the first week, otherwise this one. */
export function defaultMonth(txns: Txn[], now = new Date()): Month {
  const cur = monthOf(now);
  if (now.getDate() > 7) return cur;
  const prev = shiftMonth(cur, -1);
  const from = new Date(prev.y, prev.m, 1).getTime(), to = new Date(cur.y, cur.m, 1).getTime();
  return txns.some(t => t.tag && t.ts >= from && t.ts < to) ? prev : cur;
}

/** Month of the oldest tagged payment, so the stepper has somewhere to stop. */
export function firstMonth(txns: Txn[], now = new Date()): Month {
  const ts = txns.filter(t => t.tag).reduce((m, t) => Math.min(m, t.ts), now.getTime());
  return monthOf(new Date(ts));
}

/**
 * Everything on one month's bill. Transfers, EMI and cash withdrawals are left out, as they are in Insights by default.
 * The month in progress is measured up to today; a finished month, to its last day.
 */
export function monthBill(txns: Txn[], accounts: Account[], config: Config, month: Month, now = new Date()) {
  const open = sameMonth(month, monthOf(now));
  const at = open ? now : new Date(month.y, month.m + 1, 0, 12);
  const d = compute(txns, accounts, config, 'month', false, at);
  const sections = bySection(d.cats, config);
  const budgets = budgetRows(txns, config, at).filter(b => b.pct >= 0.8);
  return { open, at, d, sections, budgets };
}
