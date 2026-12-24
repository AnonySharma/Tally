import type { Account, Txn } from '../modules/tally-capture/src';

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

export const balanceOf = (a: Account, txns: Txn[]) =>
  a.base - txns.filter(t => t.account === a.id && t.ts > a.asOf).reduce((s, t) => s + debit(t), 0);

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
    for (const t of txns.filter(x => x.account === a.id).sort((x, y) => x.ts - y.ts || (x.id < y.id ? -1 : 1))) {
      let j = i;
      while (j + 1 < cps.length && cps[j + 1].ts < t.ts) j++;
      if (j < 0) continue;
      if (j !== i) { i = j; run = 0; }
      run += debit(t);
      out.set(t.id, round2(cps[i].base - run));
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
export function bankStyle(name: string, kind: 'bank' | 'cash'): { color: string; mono: string } {
  if (kind === 'cash') return { color: '#34d399', mono: '₹' };
  const hit = BRANDS.find(([re]) => re.test(name));
  const h = [...name].reduce((n, c) => n + c.charCodeAt(0), 0);
  const words = name.trim().split(/\s+/).filter(Boolean);
  const mono = (words.length > 1 ? words[0][0] + words[1][0] : name.trim().slice(0, 2)).toUpperCase() || '?';
  return { color: hit ? hit[1] : FALLBACK[h % FALLBACK.length], mono };
}
export const BANKS = ['HDFC', 'ICICI', 'SBI', 'Axis', 'Kotak', 'Union Bank', 'PNB', 'Bank of Baroda', 'IDFC First', 'Yes Bank', 'IndusInd', 'Canara', 'Federal', 'AU Bank'];
