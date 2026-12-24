import type { Txn } from '../modules/tally-capture/src';
import { mine } from './accounts';

/** What I've spent in a category so far this calendar month (my share, less refunds). */
export function monthSpend(txns: Txn[], tag: string, now = new Date()): number {
  const from = new Date(now.getFullYear(), now.getMonth(), 1).getTime();
  return txns.filter(t => t.tag === tag && t.ts >= from).reduce((n, t) => n + mine(t), 0);
}

/** Budgeted categories with how much of the limit is used, fullest first. */
export function budgetRows(txns: Txn[], budgets: Record<string, number>) {
  return Object.entries(budgets).filter(([, v]) => v > 0)
    .map(([tag, limit]) => { const spent = monthSpend(txns, tag); return { tag, limit, spent, pct: spent / limit }; })
    .sort((a, b) => b.pct - a.pct);
}
