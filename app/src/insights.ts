import type { Account, Txn } from '../modules/tally-capture/src';
import { moveTags, type Config } from './config';
import { debit, lines, mine, spend } from './accounts';

export type Period = 'month' | '30d' | 'all';
const DAY = 86400000;
const startOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();

const range = (p: Period, now: Date, txns: Txn[]): [number, number, number, number] => {
  const today = startOfDay(now);
  if (p === 'month') { const a = new Date(now.getFullYear(), now.getMonth(), 1).getTime(); const prev = new Date(now.getFullYear(), now.getMonth() - 1, 1).getTime(); // Month so far against the same days of last month, not the whole of it.
    return [a, today + DAY, prev, Math.min(a, prev + (today + DAY - a))]; }
  if (p === '30d') return [today - 29 * DAY, today + DAY, today - 59 * DAY, today - 29 * DAY];
  const first = txns.reduce((m, t) => Math.min(m, t.ts), Date.now());
  return [startOfDay(new Date(first)), today + DAY, 0, 0];
};

/** Spends under this many rupees count as small ones that add up. */
export const MICRO_LIMIT = 200;
/** Late night runs from 10 PM until 5 AM. */
export const isLateNight = (ts: number) => { const h = new Date(ts).getHours(); return h >= 22 || h < 5; };

export function compute(txns: Txn[], accounts: Account[], config: Config, p: Period, includeMoves: boolean, now = new Date()) {
  const moves = moveTags(config);
  const skip = includeMoves ? undefined : moves;
  const sp = (t: Txn) => spend(t, skip);
  const usable = txns.filter(t => t.tag && (includeMoves || lines(t).some(l => !moves.has(l.tag))));
  const [from, to, pFrom, pTo] = range(p, now, usable);
  const inRange = usable.filter(t => t.ts >= from && t.ts < to);
  const sum = (xs: Txn[]) => xs.reduce((n, t) => n + sp(t), 0);
  const spent = sum(inRange);
  const gross = inRange.reduce((n, t) => n + t.amount, 0);
  const prev = p === 'all' ? null : sum(usable.filter(t => t.ts >= pFrom && t.ts < pTo));
  const days = Math.max(1, Math.round((Math.min(to, startOfDay(now) + DAY) - from) / DAY));

  const nBars = p === 'month' ? Math.min(days, 31) : Math.min(days, 30);
  const barStart = startOfDay(now) - (nBars - 1) * DAY;
  const bars = Array.from({ length: nBars }, (_, i) => ({ day: barStart + i * DAY, v: 0 }));
  usable.forEach(t => { const i = Math.floor((startOfDay(new Date(t.ts)) - barStart) / DAY); if (i >= 0 && i < nBars) bars[i].v += sp(t); });

  const group = <K,>(key: (t: Txn) => K | null, val: (t: Txn) => number) => {
    const m = new Map<K, { v: number; n: number }>();
    inRange.forEach(t => { const k = key(t); if (k == null) return; const e = m.get(k) ?? { v: 0, n: 0 }; e.v += val(t); e.n++; m.set(k, e); });
    return [...m.entries()].map(([k, e]) => ({ key: k, ...e })).sort((a, b) => b.v - a.v);
  };
  const share = sp;
  // A bill split across categories counts each line under its own category.
  const byCat = new Map<string, { v: number; n: number }>();
  inRange.forEach(t => lines(t).forEach(l => { if (skip?.has(l.tag)) return; const e = byCat.get(l.tag) ?? { v: 0, n: 0 }; e.v += l.v; e.n++; byCat.set(l.tag, e); }));
  const cats = [...byCat.entries()].map(([key, e]) => ({ key, ...e })).sort((a, b) => b.v - a.v);
  const merchants = group(t => (t.merchant && t.merchant !== 'Cash / manual' ? t.merchant : null), share).slice(0, 5);
  const byAccount = group(t => t.account, debit).map(r => ({ ...r, acct: accounts.find(a => a.id === r.key) }));
  // What others owe me: group bills, plus any split with no group (an employer allowance, a friend covered). Each stays on the
  // list until it is settled, whatever month it was paid in. The key '' stands for "no group".
  const gap = (t: Txn) => t.amount - (t.share ?? t.amount);
  const inBucket = (t: Txn, key: string) => !!t.tag && (t.group || '') === key && (key !== '' || gap(t) > 0);
  const keys = new Set<string>();
  inRange.forEach(t => { if (t.group) keys.add(t.group); else if (gap(t) > 0) keys.add(''); });
  txns.forEach(t => { if (t.tag && !t.settled && gap(t) > 0) keys.add(t.group || ''); });
  const groups = [...keys].map(key => {
    const rows = inRange.filter(t => inBucket(t, key));
    const all = txns.filter(t => inBucket(t, key));
    const open = all.filter(t => !t.settled && gap(t) > 0);
    return {
      name: key, paid: rows.reduce((n, t) => n + t.amount, 0), mine: rows.reduce((n, t) => n + mine(t), 0), n: rows.length,
      owed: open.reduce((n, t) => n + gap(t), 0), back: all.filter(t => t.settled).reduce((n, t) => n + gap(t), 0),
      openIds: open.map(t => t.id), settledIds: all.filter(t => t.settled && gap(t) > 0).map(t => t.id),
    };
  }).sort((a, b) => b.owed - a.owed || b.paid - a.paid);
  // Habits: when and how small. Late night uses payments caught from notifications only, since a hand-added entry's time is
  // when it was typed, not when the money left.
  const tally = (xs: Txn[]) => ({ n: xs.length, v: xs.reduce((n, t) => n + sp(t), 0) });
  const habits = { late: tally(inRange.filter(t => t.source === 'notif' && isLateNight(t.ts))), micro: tally(inRange.filter(t => sp(t) > 0 && sp(t) < MICRO_LIMIT)) };
  const biggest = inRange.reduce<Txn | null>((m, t) => (!m || share(t) > share(m) ? t : m), null);
  return { count: inRange.length, spent, gross, owed: groups.reduce((n, g) => n + g.owed, 0), prev, days, perDay: spent / days, bars, cats, merchants, byAccount, groups, habits, biggest };
}


export type Sub = { merchant: string; amount: number; every: 'week' | 'month'; last: number; next: number; perMonth: number };

/** Payments to the same place at a steady amount and a steady rhythm (weekly or monthly), at least three times. */
export function subscriptions(txns: Txn[]): Sub[] {
  const key = (m: string) => m.toLowerCase().replace(/[^a-z0-9]/g, '');
  const by = new Map<string, Txn[]>();
  txns.forEach(t => { if (!t.tag || !t.merchant || t.merchant === 'Cash / manual') return; const k = key(t.merchant); if (k) by.set(k, [...(by.get(k) ?? []), t]); });
  const med = (xs: number[]) => [...xs].sort((a, b) => a - b)[Math.floor(xs.length / 2)];
  const out: Sub[] = [];
  by.forEach(rows => {
    if (rows.length < 3) return;
    rows.sort((a, b) => a.ts - b.ts);
    const amts = rows.map(r => r.amount); const m = med(amts);
    if (amts.some(a => Math.abs(a - m) > m * 0.15)) return;
    const gaps = rows.slice(1).map((r, i) => (r.ts - rows[i].ts) / DAY);
    const g = med(gaps);
    const every = g >= 6 && g <= 8 ? 'week' : g >= 26 && g <= 35 ? 'month' : null;
    if (!every || gaps.some(x => Math.abs(x - g) > g * 0.3)) return;
    const last = rows[rows.length - 1];
    out.push({ merchant: last.merchant, amount: last.amount, every, last: last.ts, next: last.ts + g * DAY, perMonth: every === 'week' ? last.amount * 4.33 : last.amount });
  });
  return out.sort((a, b) => b.perMonth - a.perMonth);
}

/** Fixed colours by section order, so a section keeps its colour from one visit to the next. */
export const SECTION_COLORS = ['#fbbf24', '#60a5fa', '#34d399', '#f472b6', '#a78bfa', '#fb923c', '#22d3ee', '#a3e635'];
export type SectionSlice = { id: string; name: string; color: string; v: number; n: number };

/**
 * Roll category totals up into sections. A category that sits in several sections counts once, in the first. Categories in no
 * section go under "More". Sections with nothing spent are left out.
 */
export function bySection(cats: { key: string; v: number; n: number }[], config: Config): SectionSlice[] {
  const home = new Map<string, number>();
  config.sections.forEach((s, i) => s.tags.forEach(id => { if (!home.has(id)) home.set(id, i); }));
  const acc = new Map<number, { v: number; n: number }>();
  cats.forEach(c => {
    const i = home.get(c.key) ?? -1;
    const e = acc.get(i) ?? { v: 0, n: 0 };
    e.v += c.v; e.n += c.n; acc.set(i, e);
  });
  return [...acc.entries()].map(([i, e]) => (i < 0
    ? { id: '__more', name: 'More', color: '#9ca3af', ...e }
    : { id: config.sections[i].id, name: config.sections[i].name, color: SECTION_COLORS[i % SECTION_COLORS.length], ...e }))
    .filter(x => x.v > 0).sort((a, b) => b.v - a.v);
}
