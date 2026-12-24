import * as Tally from '../modules/tally-capture/src';
import type { Account, Txn } from '../modules/tally-capture/src';
import type { Config } from './config';

const q = (v: unknown) => { const s = v == null ? '' : String(v); return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
const stamp = () => new Date().toISOString().slice(0, 10);
const pad = (n: number) => String(n).padStart(2, '0');

/** One row per payment, oldest first. Opens cleanly in Sheets/Excel. */
export function toCsv(txns: Txn[], accounts: Account[], config: Config): string {
  const acct = new Map(accounts.map(a => [a.id, a.name]));
  const label = new Map(config.tags.map(t => [t.id, t.label]));
  const head = ['date', 'time', 'amount', 'your_share', 'merchant', 'category', 'paid_from', 'group', 'note', 'app', 'source', 'ref'];
  const rows = [...txns].sort((a, b) => a.ts - b.ts).map(t => {
    const d = new Date(t.ts);
    return [`${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`, `${pad(d.getHours())}:${pad(d.getMinutes())}`, t.amount, t.share ?? t.amount,
      t.merchant, t.tag ? label.get(t.tag) ?? t.tag : '', t.account ? acct.get(t.account) ?? '' : '', t.group, t.note, t.app, t.source, t.ref].map(q).join(',');
  });
  return '\uFEFF' + [head.join(','), ...rows].join('\r\n');
}

export function exportCsv(txns: Txn[], accounts: Account[], config: Config) {
  return Tally.saveToDownloads(`tally-transactions-${stamp()}.csv`, toCsv(txns, accounts, config), 'text/csv');
}

/** Everything Tally knows: payments, accounts, categories, sections, groups, hints, nightly settings. */
export function exportBackup(txns: Txn[], accounts: Account[], config: Config) {
  const body = JSON.stringify({ app: 'tally', version: 1, exportedAt: new Date().toISOString(), txns, accounts, config }, null, 2);
  return Tally.saveToDownloads(`tally-backup-${stamp()}.json`, body, 'application/json');
}

/** Validates a backup file's text. Throws a readable error if it isn't one of ours. */
export function parseBackup(text: string): { txns: Txn[]; accounts: Account[]; config: unknown } {
  let d: any;
  try { d = JSON.parse(text.replace(/^\uFEFF/, '')); } catch { throw new Error('That file is not valid JSON'); }
  if (d?.app !== 'tally' || !Array.isArray(d.txns) || !Array.isArray(d.accounts)) throw new Error('That is not a Tally backup');
  return { txns: d.txns, accounts: d.accounts, config: d.config ?? {} };
}
