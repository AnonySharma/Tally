import { requireNativeModule } from 'expo-modules-core';

export type Part = { tag: string; amount: number };

export type Txn = {
  id: string;
  amount: number;
  merchant: string;
  app: string;
  ts: number;
  source: 'notif' | 'manual';
  tag: string | null;
  /** Account id that paid (null until classified). */
  account: string | null;
  /** For money moved between your own accounts: where it went. It adds to that account (or pays down that card). Optional. */
  to?: string | null;
  /** My part of the bill. Equals `amount` unless it was a group bill. */
  share?: number;
  /** A bill split across categories: each line's amount, adding up to `amount`. `tag` is then the biggest line. */
  parts?: Part[];
  /** Group name for a group bill (optional). */
  group?: string | null;
  note?: string | null;
  ref?: string;
  /** Money that came back (refund). Reduces what this payment cost. */
  refund?: number;
  /** Friends have paid back the part of a group bill that wasn't mine. */
  settled?: boolean;
};

/** `marks` are the earlier (time, balance) entries, kept each time a balance is re-set so past balances can be worked out later. */
export type AccountKind = 'bank' | 'cash' | 'card';
/** A credit card has no balance: `cycle` is the day its statement starts (1-28), `cap` a self-set limit per cycle and `goal` an optional spend to reach per cycle (a lounge or fee-waiver threshold). */
export type Account = { id: string; name: string; kind: AccountKind; base: number; asOf: number; marks?: { ts: number; base: number }[]; cycle?: number; cap?: number; goal?: number; /** What it looks like in the app (see `ACCOUNT_ICON_IDS`). Missing means not chosen yet. */ icon?: string | null };

interface TallyNative {
  list(): string;
  classify(id: string, tag: string, account: string | null, share: number, group: string | null, note: string | null): boolean;
  addManual(amount: number, tag: string, merchant: string, account: string | null, share: number, group: string | null, note: string | null, ts: number): string;
  setParts(id: string, json: string | null): boolean;
  config(): string;
  saveConfig(json: string): void;
  accounts(): string;
  saveAccounts(json: string): void;
  refresh(): void;
  hasAccess(): boolean;
  openAccessSettings(): void;
  openAppInfo(): void;
  apkStart(url: string, sha256: string): string | null;
  apkProgress(): Promise<ApkProgress>;
  apkInstall(): string;
  scheduleReview(on: boolean, hour: number, minute: number, takeover: boolean): void;
  canOverlay(): boolean;
  canFullScreen(): boolean;
  openOverlaySettings(): void;
  openFullScreenSettings(): void;
  lockScreen(on: boolean): void;
  isTracking(): boolean;
  setTracking(on: boolean): void;
  isQuickAdd(): boolean;
  setQuickAdd(on: boolean): void;
  restoreTxns(json: string): number;
  deleteTxns(idsJson: string): number;
  patchTxn(id: string, json: string): boolean;
  installedUpi(): string;
  saveToDownloads(name: string, content: string, mime: string): string;
  addListener(event: 'changed', cb: () => void): { remove(): void };
}

const native = requireNativeModule<TallyNative>('TallyCapture');

export const listTxns = (): Txn[] => JSON.parse(native.list());
export type Extra = { group?: string | null; note?: string | null; parts?: Part[] | null; /** Destination account of a transfer; null clears it, leaving it out keeps what is there. */ to?: string | null };
const withParts = (id: string, x: Extra) => { if (x.parts && x.parts.length > 1) native.setParts(id, JSON.stringify(x.parts)); };
export const classify = (id: string, tag: string, account: string | null, share: number, x: Extra = {}) => {
  const ok = native.classify(id, tag, account, share, x.group ?? null, x.note ?? null);
  if (ok) { withParts(id, x); if (x.to !== undefined) native.patchTxn(id, JSON.stringify({ to: x.to })); }
  return ok;
};
/** `ts` backdates the payment (recurring items posted late); 0 or omitted means now. */
export const addManual = (amount: number, tag: string, account: string | null, share: number, x: Extra = {}, merchant = 'Cash / manual', ts = 0) => {
  const made = native.addManual(amount, tag, merchant, account, share, x.group ?? null, x.note ?? null, ts);
  if (x.parts && x.parts.length > 1) withParts(JSON.parse(made).id, x);
  if (x.to) native.patchTxn(JSON.parse(made).id, JSON.stringify({ to: x.to }));
  return made;
};
export const loadConfig = (): string => native.config();
export const saveConfig = (json: string) => native.saveConfig(json);
export const listAccounts = (): Account[] => JSON.parse(native.accounts());
export const saveAccounts = (a: Account[]) => native.saveAccounts(JSON.stringify(a));
export const refresh = () => native.refresh();
/** Whether payments are recorded from notifications. Off keeps the listener running but ignoring everything. */
export const isTracking = () => native.isTracking();
export const setTracking = (on: boolean) => native.setTracking(on);
export const isQuickAdd = () => native.isQuickAdd();
export const setQuickAdd = (on: boolean) => native.setQuickAdd(on);
export const hasAccess = () => native.hasAccess();
export const openAccessSettings = () => native.openAccessSettings();
export const openAppInfo = () => native.openAppInfo();
/** In-app update. `apkStart` returns null when the download began, else why it was refused. `apkInstall` returns 'ok', 'permission' (the user must allow installs from Tally first) or a refusal. */
export type ApkProgress = { state: 'idle' | 'running' | 'done' | 'failed'; pct: number; error: string | null };
export const apkStart = (url: string, sha256: string) => native.apkStart(url, sha256);
export const apkProgress = () => native.apkProgress();
export const apkInstall = () => native.apkInstall();
export const onChanged = (cb: () => void) => native.addListener('changed', cb);
export const scheduleReview = (on: boolean, hour: number, minute: number, takeover: boolean) => native.scheduleReview(on, hour, minute, takeover);
export const canOverlay = () => native.canOverlay();
export const canFullScreen = () => native.canFullScreen();
export const openOverlaySettings = () => native.openOverlaySettings();
export const openFullScreenSettings = () => native.openFullScreenSettings();
export const lockScreen = (on: boolean) => native.lockScreen(on);
export const saveToDownloads = (name: string, content: string, mime: string) => native.saveToDownloads(name, content, mime);
export const patchTxn = (id: string, p: { refund?: number; settled?: boolean; /** The title shown for the payment. Blank is ignored. */ merchant?: string; /** Destination account id of a transfer, or null to clear it. */ to?: string | null; /** When it happened (ms); the app never sets it in the future. */ ts?: number }) => native.patchTxn(id, JSON.stringify(p));
/** Removes payments for good. Returns how many were deleted. */
export const deleteTxns = (ids: string[]): number => native.deleteTxns(JSON.stringify(ids));
/** Replaces the ledger; returns how many rows were valid and kept. */
export const restoreTxns = (t: Txn[]): number => native.restoreTxns(JSON.stringify(t));
export type UpiApp = { pkg: string; label: string; known: boolean };
export const installedUpi = (): UpiApp[] => JSON.parse(native.installedUpi());
