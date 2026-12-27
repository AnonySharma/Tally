import type { Account, AccountKind, Txn } from '../modules/tally-capture/src';

/** Base balance minus every payment made from the account since the balance was set. (Credits aren't tracked: re-set the balance after salary.) */
/** What this payment really cost me: my share, less anything refunded. */
export const mine = (t: Txn) => Math.max(0, (t.share ?? t.amount) - (t.refund ?? 0));
export type Line = { tag: string; v: number };
/** Where a payment's cost falls: one category, or several for a bill split across categories. The lines add up to `mine(t)`. */
export const lines = (t: Txn): Line[] => {
  if (!t.tag) return [];
  const m = mine(t);
  if (!t.parts || t.parts.length < 2 || t.amount <= 0) return [{ tag: t.tag, v: m }];
  return t.parts.map(p => ({ tag: p.tag, v: (p.amount * m) / t.amount }));
};
/** What counts as spending: `mine`, less any lines in the `skip` categories (money moves). */
export const spend = (t: Txn, skip?: Set<string>) => (!skip || !t.tag ? mine(t) : lines(t).reduce((n, l) => (skip.has(l.tag) ? n : n + l.v), 0));
/** What it took out of the account: the full amount, less refunds and less friends' repaid part of a group bill. */
export const debit = (t: Txn) => t.amount - (t.refund ?? 0) - (t.settled ? t.amount - (t.share ?? t.amount) : 0);

/** What a transfer put into its destination account: the amount, less any of it that came back. */
export const credit = (t: Txn) => t.amount - (t.refund ?? 0);
/** Whether this payment moved money into the account `a` (a transfer to it from another of mine). */
export const into = (a: Account, t: Txn) => !!t.to && t.to === a.id && t.account !== a.id;
/** "SBI → HDFC" for a transfer with a known destination, else empty. */
export const routeOf = (t: Txn, accounts: Account[]) => {
  const from = accounts.find(a => a.id === t.account), to = accounts.find(a => a.id === t.to);
  return from && to && from.id !== to.id ? `${from.name} → ${to.name}` : undefined;
};
export const balanceOf = (a: Account, txns: Txn[]) =>
  a.base - txns.filter(t => t.account === a.id && t.ts > a.asOf).reduce((s, t) => s + debit(t), 0)
  + txns.filter(t => into(a, t) && t.ts > a.asOf).reduce((s, t) => s + credit(t), 0);

export const ACCOUNT_ICON_IDS = ['bank', 'card', 'cash', 'wallet', 'savings', 'invest'] as const;
export const iconOfKind = (k: AccountKind): string => (k === 'cash' ? 'cash' : k === 'card' ? 'card' : 'bank');
/** What a card owes right now: what it owed when its balance was last set (`base`), plus what was put on it since, less what was paid into it. */
export const owed = (a: Account, txns: Txn[]) =>
  Math.max(0, a.base + txns.filter(t => t.account === a.id && t.ts > a.asOf).reduce((s, t) => s + debit(t), 0) - txns.filter(t => into(a, t) && t.ts > a.asOf).reduce((s, t) => s + credit(t), 0));
export const isCard = (a: Account) => a.kind === 'card';
/** Money actually held: banks and cash. A card's spending is owed later, so it never lowers a balance. */
export const liquid = (accounts: Account[], txns: Txn[]) => accounts.filter(a => !isCard(a)).reduce((n, a) => n + balanceOf(a, txns), 0);

const lastDay = (y: number, m: number) => new Date(y, m + 1, 0).getDate();
/** Midnight on the latest `day` of the month that is not after `now` (a 31st clamps to the end of shorter months). */
export function cycleStart(day: number, now: number): number {
  const d = new Date(now);
  const on = (y: number, m: number) => new Date(y, m, Math.min(day, lastDay(y, m))).getTime();
  const here = on(d.getFullYear(), d.getMonth());
  return here <= now ? here : on(d.getFullYear(), d.getMonth() - 1);
}
/** What was put on a card since its statement cycle began: `debit`, so refunds come off. Payments into the card don't count here (they pay off what is owed, which may be an older cycle): see `owed`. */
export const cycleSpend = (a: Account, txns: Txn[], now: number) => {
  const from = cycleStart(a.cycle ?? 1, now);
  return txns.filter(t => t.account === a.id && t.ts >= from && t.ts <= now).reduce((s, t) => s + debit(t), 0);
};

export type Safe = { perDay: number; days: number; free: number; due: number };
/**
 * A rough "safe to spend per day until payday": money held, less what the cards will ask for, spread over the days left. Income is not
 * tracked, so this only knows today's balances; null when there is no payday or no account holding money.
 */
export function safePerDay(payday: number, accounts: Account[], txns: Txn[], now: number): Safe | null {
  if (!(payday >= 1 && payday <= 31) || !accounts.some(a => !isCard(a))) return null;
  const d = new Date(now);
  const at = (m: number) => new Date(d.getFullYear(), m, Math.min(payday, lastDay(d.getFullYear(), m))).getTime();
  const today = new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  const next = at(d.getMonth()) > today ? at(d.getMonth()) : at(d.getMonth() + 1);
  const days = Math.max(1, Math.round((next - today) / 86400000));
  const due = accounts.filter(isCard).reduce((n, a) => n + owed(a, txns), 0);
  const free = liquid(accounts, txns) - due;
  return { perDay: Math.max(0, Math.floor(free / days)), days, free, due };
}

/**
 * What each account held right after each payment, worked out afterwards: the balance as last set before the payment, less what went out
 * since. Payments from before the first known balance have no entry. Money that came in between two re-sets is not known, so each
 * stretch starts afresh from the balance typed at its start.
 */
export function balanceTimeline(accounts: Account[], txns: Txn[]): Map<string, number> {
  const out = new Map<string, number>();
  for (const a of accounts) {
    const cps = [...(a.marks ?? []), { ts: a.asOf, base: a.base }].sort((x, y) => x.ts - y.ts);
    let i = -1, run = 0;
    for (const t of txns.filter(x => x.account === a.id || into(a, x)).sort((x, y) => x.ts - y.ts || (x.id < y.id ? -1 : 1))) {
      let j = i;
      while (j + 1 < cps.length && cps[j + 1].ts < t.ts) j++;
      if (j < 0) continue;
      if (j !== i) { i = j; run = 0; }
      run += t.account === a.id ? debit(t) : -credit(t);
      // A card's base is what it owed, so what it owes goes up with spending; a bank's balance goes down.
      if (t.account === a.id) out.set(t.id, round2(isCard(a) ? Math.max(0, cps[i].base + run) : cps[i].base - run));
    }
  }
  return out;
}

/** Pre-select the account last used for this payment app; one account → always that one. */
export function guessAccount(app: string, txns: Txn[], accounts: Account[]): string | null {
  if (accounts.length === 1) return accounts[0].id;
  const last = txns.filter(t => t.app === app && t.account).sort((a, b) => b.ts - a.ts)[0];
  return last && accounts.some(a => a.id === last.account) ? last.account : null;
}

export const round2 = (n: number) => Math.round(n * 100) / 100;

const BRANDS: [RegExp, string][] = [
  [/hdfc/i, '#3b82f6'], [/icici/i, '#f97316'], [/\bsbi\b|state bank/i, '#38bdf8'], [/axis/i, '#e11d74'], [/kotak/i, '#ef4444'],
  [/union/i, '#f87171'], [/pnb|punjab/i, '#a855f7'], [/baroda|bob/i, '#fb923c'], [/idfc/i, '#dc2626'], [/yes/i, '#2563eb'],
  [/indusind/i, '#be123c'], [/canara/i, '#fbbf24'], [/federal/i, '#22d3ee'], [/\bau\b/i, '#f59e0b'], [/amex|american/i, '#60a5fa'],
];
const FALLBACK = ['#34d399', '#a78bfa', '#2dd4bf', '#f472b6', '#fbbf24', '#60a5fa'];
/** A recognisable colour + monogram per bank, so accounts are told apart at a glance. */
export function bankStyle(name: string, kind: AccountKind): { color: string; mono: string } {
  if (kind === 'cash') return { color: '#34d399', mono: '₹' };
  const hit = BRANDS.find(([re]) => re.test(name));
  const h = [...name].reduce((n, c) => n + c.charCodeAt(0), 0);
  const words = name.trim().split(/\s+/).filter(Boolean);
  const mono = (words.length > 1 ? words[0][0] + words[1][0] : name.trim().slice(0, 2)).toUpperCase() || '?';
  return { color: hit ? hit[1] : FALLBACK[h % FALLBACK.length], mono };
}
export const BANKS = ['HDFC', 'ICICI', 'SBI', 'Axis', 'Kotak', 'Union Bank', 'PNB', 'Bank of Baroda', 'IDFC First', 'Yes Bank', 'IndusInd', 'Canara', 'Federal', 'AU Bank'];
