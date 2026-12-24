import type { Account, Txn } from '../modules/tally-capture/src';
import type { Config } from './config';

export type Period = 'month' | '30d' | 'all';
const DAY = 86400000;
const startOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();

const range = (p: Period, now: Date, txns: Txn[]): [number, number, number, number] => {
  const today = startOfDay(now);
  if (p === 'month') { const a = new Date(now.getFullYear(), now.getMonth(), 1).getTime(); const prev = new Date(now.getFullYear(), now.getMonth() - 1, 1).getTime(); return [a, today + DAY, prev, a]; }
  if (p === '30d') return [today - 29 * DAY, today + DAY, today - 59 * DAY, today - 29 * DAY];
  const first = txns.reduce((m, t) => Math.min(m, t.ts), Date.now());
  return [startOfDay(new Date(first)), today + DAY, 0, 0];
};

export function compute(txns: Txn[], accounts: Account[], config: Config, p: Period, includeMoves: boolean, now = new Date()) {
  const moves = new Set(config.sections.filter(s => s.name === 'Money Moves').flatMap(s => s.tags));
  const usable = txns.filter(t => t.tag && (includeMoves || !moves.has(t.tag)));
  const [from, to, pFrom, pTo] = range(p, now, usable);
  const inRange = usable.filter(t => t.ts >= from && t.ts < to);
  const sum = (xs: Txn[]) => xs.reduce((n, t) => n + (t.share ?? t.amount), 0);
  const spent = sum(inRange);
  const gross = inRange.reduce((n, t) => n + t.amount, 0);
  const prev = p === 'all' ? null : sum(usable.filter(t => t.ts >= pFrom && t.ts < pTo));
  const days = Math.max(1, Math.round((Math.min(to, startOfDay(now) + DAY) - from) / DAY));

  const nBars = Math.min(days, 30);
  const barStart = startOfDay(now) - (nBars - 1) * DAY;
  const bars = Array.from({ length: nBars }, (_, i) => ({ day: barStart + i * DAY, v: 0 }));
  usable.forEach(t => { const i = Math.floor((startOfDay(new Date(t.ts)) - barStart) / DAY); if (i >= 0 && i < nBars) bars[i].v += t.share ?? t.amount; });

  const group = <K,>(key: (t: Txn) => K | null, val: (t: Txn) => number) => {
    const m = new Map<K, { v: number; n: number }>();
    inRange.forEach(t => { const k = key(t); if (k == null) return; const e = m.get(k) ?? { v: 0, n: 0 }; e.v += val(t); e.n++; m.set(k, e); });
    return [...m.entries()].map(([k, e]) => ({ key: k, ...e })).sort((a, b) => b.v - a.v);
  };
  const share = (t: Txn) => t.share ?? t.amount;
  const cats = group(t => t.tag, share);
  const merchants = group(t => (t.merchant && t.merchant !== 'Cash / manual' ? t.merchant : null), share).slice(0, 5);
  const byAccount = group(t => t.account, t => t.amount).map(r => ({ ...r, acct: accounts.find(a => a.id === r.key) }));
  const groups = group(t => (t.group ? t.group : null), t => t.amount).map(r => {
    const mine = inRange.filter(t => t.group === r.key).reduce((n, t) => n + share(t), 0);
    return { name: r.key as string, paid: r.v, mine, owed: r.v - mine, n: r.n };
  });
  const biggest = inRange.reduce<Txn | null>((m, t) => (!m || share(t) > share(m) ? t : m), null);
  return { count: inRange.length, spent, gross, owed: gross - spent, prev, days, perDay: spent / days, bars, cats, merchants, byAccount, groups, biggest };
}
