import * as Tally from '../modules/tally-capture/src';
import type { Account, Txn } from '../modules/tally-capture/src';
import { ACCOUNT_ICON_IDS, balanceTimeline, mine } from './accounts';
import { tagIn, tagLabel, type Config } from './config';

// Cells that start with = + - @ (or a control char) run as formulas when the CSV is opened in a spreadsheet, so prefix a quote. Numbers are left alone.
const q = (v: unknown) => { let s = v == null ? '' : String(v); if (typeof v === 'string' && /^[=+\-@\t\r]/.test(s)) s = `'${s}`; return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
const pad = (n: number) => String(n).padStart(2, '0');
const stamp = () => { const d = new Date(); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };

/** One row per payment, oldest first. Opens cleanly in Sheets/Excel. */
export function toCsv(txns: Txn[], accounts: Account[], config: Config): string {
  const acct = new Map(accounts.map(a => [a.id, a.name]));
  const head = ['date', 'time', 'amount', 'your_share', 'merchant', 'category', 'category_split', 'paid_from', 'to_account', 'group', 'note', 'app', 'source', 'ref', 'balance_after'];
  const after = balanceTimeline(accounts, txns);
  const rows = [...txns].sort((a, b) => a.ts - b.ts).map(t => {
    const d = new Date(t.ts);
    return [`${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`, `${pad(d.getHours())}:${pad(d.getMinutes())}`, t.amount, mine(t),
      t.merchant, t.tag ? tagLabel(config, t) : '', t.parts && t.parts.length > 1 ? t.parts.map(p => `${tagIn(config, p.tag)?.label ?? p.tag} ${p.amount}`).join(' + ') : '', t.account ? acct.get(t.account) ?? '' : '', t.to ? acct.get(t.to) ?? '' : '', t.group, t.note, t.app, t.source, t.ref, after.get(t.id) ?? ''].map(q).join(',');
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
export function parseBackup(text: string): { txns: Txn[]; accounts: Account[]; config: unknown | null } {
  let d: any;
  try { d = JSON.parse(text.replace(/^\uFEFF/, '')); } catch { throw new Error('That file is not valid JSON'); }
  if (d?.app !== 'tally' || !Array.isArray(d.txns) || !Array.isArray(d.accounts)) throw new Error('That is not a Tally backup');
  const day = (n: unknown) => (Number.isInteger(n) && (n as number) >= 1 && (n as number) <= 28 ? (n as number) : 1);
  const accounts = d.accounts.filter((a: any) => a && typeof a.id === 'string' && typeof a.name === 'string' && Number.isFinite(a.base))
    .map((a: any): Account => ({ id: a.id, name: a.name, kind: a.kind === 'cash' || a.kind === 'card' ? a.kind : 'bank', base: a.base, asOf: Number.isFinite(a.asOf) ? a.asOf : 0,
      ...(ACCOUNT_ICON_IDS.includes(a.icon) ? { icon: a.icon } : {}),
      ...(a.kind === 'card' ? { cycle: day(a.cycle), ...(a.cap > 0 ? { cap: a.cap } : {}), ...(a.goal > 0 ? { goal: a.goal } : {}) } : {}),
      ...(Array.isArray(a.marks) ? { marks: a.marks.filter((m: any) => m && Number.isFinite(m.ts) && Number.isFinite(m.base)).map((m: any) => ({ ts: m.ts, base: m.base })) } : {}) }));
  // No config in the file means "keep the one on this phone", not "reset to defaults".
  const config = d.config && typeof d.config === 'object' && Array.isArray(d.config.tags) ? d.config : null;
  return { txns: d.txns.filter((t: any) => t && typeof t === 'object'), accounts, config };
}
