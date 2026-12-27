import React, { useEffect, useRef, useState } from 'react';
import { AppState, Pressable, ScrollView, View } from 'react-native';
import { Archive, BarChart3, Download, Bell, BookOpen, CircleHelp, Eye, EyeOff, FileSpreadsheet, Info, LayoutGrid, Lock as LockIcon, Palette, PiggyBank, Plus, Radio, Repeat, RotateCcw, ShieldCheck, Smartphone, Wallet, type LucideIcon } from 'lucide-react-native';
import type { Account } from '../../modules/tally-capture/src';
import * as Tally from '../../modules/tally-capture/src';
import * as LocalAuth from 'expo-local-authentication';
import { authenticate } from './Lock';
import { AccountsEditor } from '../components/AccountsEditor';
import { fmtTime, mk, Note, Page, Row, Toggle } from '../components/SettingsKit';
import { Organise } from './settings/Organise';
import { Faq, Status } from './settings/Help';
import { About, Apps, Budgets, Guide, Nightly, Recurring, ThemePage } from './settings/Pages';
import { useConfig, type Review } from '../config';
import { useStyles } from '../theme';
import { Cap, Header, Mark, Slip, Text } from '../ui';
import { APP_VERSION } from '../about';

type Page = 'home' | 'capture' | 'data' | 'help' | 'accounts' | 'nightly' | 'organise' | 'budgets' | 'recurring' | 'guide' | 'about' | 'theme' | 'apps' | 'faq' | 'status';
type Props = {
  onClose: () => void; onSaveAccounts: (a: Account[]) => void; onReview: (r: Review) => void; onPreview: () => void;
  accounts: Account[]; onExport: (kind: 'csv' | 'backup') => string; onIntro: () => void; onInsights: () => void; onRestore: () => Promise<string>; onCheckUpdate: () => Promise<string>;
  /** App asks this before it handles Back: return true when Settings stepped back to the previous page itself. */
  backRef: React.MutableRefObject<(() => boolean) | null>;
};

const TITLES: Record<Page, string> = {
  home: 'Settings', capture: 'Capture', data: 'Data', help: 'Help and about', accounts: 'Accounts and balances', nightly: 'Nightly check', organise: 'Categories & sections', budgets: 'Budgets and payday',
  recurring: 'Recurring payments', guide: 'Setup guide', about: 'About Tally', theme: 'Theme', apps: 'Payment apps', faq: 'FAQ and fixes', status: 'Capture status',
};

/** One scrolling page of labelled sections. Switches sit right on it; only real editors open their own page. */
export function Settings({ accounts, onClose, onSaveAccounts, onReview, onPreview, onExport, onIntro, onInsights, onRestore, onCheckUpdate, backRef }: Props) {
  const s = useStyles(mk);
  const { config } = useConfig();
  const [stack, setStack] = useState<Page[]>(['home']);
  const page = stack[stack.length - 1];
  const go = (p: Page) => setStack(x => [...x, p]);
  // An open account inside the Accounts page steps back to its list before the page itself goes back.
  const accBack = useRef<(() => boolean) | null>(null);
  const back = () => setStack(x => (x.length > 1 ? x.slice(0, -1) : x));
  const [msg, setMsg] = useState('');
  const [sure, setSure] = useState(false);
  const run = (kind: 'csv' | 'backup') => { try { setMsg(`Saved to Downloads: ${onExport(kind)}`); } catch (e: any) { setMsg(`Export failed: ${e?.message ?? 'unknown error'}`); } };
  const restoreTap = async () => {
    if (!sure) { setSure(true); setMsg('Restore replaces all payments, accounts and categories on this phone with the backup file.'); return; }
    setSure(false);
    try { const m = await onRestore(); setMsg(m || 'Restore cancelled'); } catch (e: any) { setMsg(`Restore failed: ${e?.message ?? 'unknown error'}`); }
  };
  // Hardware Back steps to the page before; from the first page App closes Settings.
  backRef.current = () => { if (accBack.current?.()) return true; if (stack.length === 1) return false; back(); return true; };
  useEffect(() => () => { backRef.current = null; }, [backRef]);
  return (
    <View style={s.wrap}>
      <Header title={TITLES[page]} onBack={() => { if (accBack.current?.()) return; if (stack.length === 1) onClose(); else back(); }} />
      {page === 'home' && (
        <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 40 }}>
          <Slip><StatusRow go={go} /></Slip>
          <Section title="Money"><MoneyList go={go} onInsights={onInsights} accounts={accounts.length} /></Section>
          <Section title="Tagging"><TaggingList go={go} /></Section>
          <Section title="Privacy and look"><LookList go={go} /></Section>
          <Section title="More"><MoreList go={go} /></Section>
          <Pressable onPress={() => go('about')} accessibilityRole="button" accessibilityLabel={`About Tally, version ${APP_VERSION}`} style={s.about}>
            <Mark size={30} />
            <Text style={s.aboutName}>TALLY</Text>
            <Text style={s.foot}>Version {APP_VERSION}</Text>
          </Pressable>
        </ScrollView>
      )}
      {page === 'capture' && <ListPage><CaptureList go={go} /></ListPage>}
      {page === 'data' && <ListPage note={msg} err={/failed/.test(msg)}><DataList run={run} restoreTap={restoreTap} sure={sure} /></ListPage>}
      {page === 'help' && <ListPage><HelpList go={go} onCheckUpdate={onCheckUpdate} /></ListPage>}
      {page === 'accounts' && (
        <Page scroll={false}>
          <Note>Each balance is true from a moment you choose, now by default. Changing it re-bases from then.</Note>
          <AccountsEditor accounts={accounts} onSave={a => { onSaveAccounts(a); back(); }} cta="Save" backRef={accBack} />
        </Page>
      )}
      {page === 'nightly' && <Nightly review={config.review} onChange={onReview} onPreview={onPreview} />}
      {page === 'organise' && <Organise />}
      {page === 'theme' && <ThemePage />}
      {page === 'apps' && <Apps />}
      {page === 'budgets' && <Budgets />}
      {page === 'guide' && <Guide />}
      {page === 'faq' && <Faq />}
      {page === 'status' && <Status />}
      {page === 'recurring' && <Recurring accounts={accounts} />}
      {page === 'about' && <About onIntro={onIntro} />}
    </View>
  );
}

/** A page that is just one slip of rows (the menus behind "More"). */
function ListPage({ note, err, children }: { note?: string; err?: boolean; children: React.ReactNode }) {
  const s = useStyles(mk);
  return (
    <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 40 }}>
      <Slip>{children}</Slip>
      {!!note && <Text style={[s.note, { marginTop: 12, marginBottom: 0 }, err && s.err]} accessibilityLiveRegion="polite">{note}</Text>}
    </ScrollView>
  );
}

/** A heading on the desk, then a slip of rows. */
function Section({ title, note, err, children }: { title: string; note?: string; err?: boolean; children: React.ReactNode }) {
  const s = useStyles(mk);
  return (
    <View style={{ marginTop: 22 }}>
      <Cap style={{ marginBottom: 8, marginLeft: 4 }}>{title}</Cap>
      <Slip>{children}</Slip>
      {!!note && <Text style={[s.note, { marginTop: 10, marginBottom: 0 }, err && s.err]} accessibilityLiveRegion="polite">{note}</Text>}
    </View>
  );
}

/** The one thing that matters most: can Tally see payments. Reads again whenever the app comes back to the front. */
function StatusRow({ go }: { go: (p: Page) => void }) {
  const read = () => Tally.hasAccess() && Tally.isTracking();
  const [ok, setOk] = useState(read);
  useEffect(() => {
    const sub = AppState.addEventListener('change', x => { if (x === 'active') setOk(read()); });
    return () => sub.remove();
  }, []);
  return <Row icon={ShieldCheck} label={ok ? 'Catching your payments' : 'Not catching payments'} sub={ok ? 'Notification access is on and tracking is on' : 'Something needs fixing. Tap to see what'} onPress={() => go('status')} last />;
}

/** The rarely-touched menus, one row each. */
function MoreList({ go }: { go: (p: Page) => void }) {
  return (
    <View>
      <Row icon={Radio} label="Capture" sub="Notification tracking, quick-add, payment apps" onPress={() => go('capture')} />
      <Row icon={Archive} label="Data" sub="Export, full backup, restore" onPress={() => go('data')} />
      <Row icon={CircleHelp} label="Help and about" sub="Setup guide, FAQ, capture status, about" onPress={() => go('help')} last />
    </View>
  );
}

function MoneyList({ go, onInsights, accounts }: { go: (p: Page) => void; onInsights: () => void; accounts: number }) {
  const { config } = useConfig();
  const budgets = Object.values(config.budgets).filter(v => v > 0).length + Object.values(config.sectionBudgets).filter(v => v > 0).length;
  return (
    <View>
      <Row icon={Wallet} label="Accounts and balances" value={`${accounts}`} onPress={() => go('accounts')} />
      <Row icon={Repeat} label="Recurring payments" value={`${config.recurring.length || 'None'}`} onPress={() => go('recurring')} />
      <Row icon={PiggyBank} label="Budgets and payday" value={`${budgets || 'None'}`} onPress={() => go('budgets')} />
      <Row icon={BarChart3} label="Insights" onPress={onInsights} last />
    </View>
  );
}

function TaggingList({ go }: { go: (p: Page) => void }) {
  const { config } = useConfig();
  const r = config.review;
  return (
    <View>
      <Row icon={LayoutGrid} label="Categories & sections" sub={`${config.tags.length} categories · ${config.sections.length} sections · ${config.groups.length} groups`} onPress={() => go('organise')} />
      <Row icon={Bell} label="Nightly check" value={r.on ? `On · ${fmtTime(r.hour, r.minute)}` : 'Off'} onPress={() => go('nightly')} last />
    </View>
  );
}

function CaptureList({ go }: { go: (p: Page) => void }) {
  const [tracking, setTracking] = useState(() => Tally.isTracking());
  const setTrack = (on: boolean) => { Tally.setTracking(on); setTracking(on); };
  const [quick, setQuick] = useState(() => Tally.isQuickAdd());
  const setQuickOn = (on: boolean) => { Tally.setQuickAdd(on); setQuick(on); };
  return (
    <View>
      <Row icon={Eye} label="Track from notifications" sub={tracking ? 'Payments are picked up from UPI and bank notifications' : 'Off: nothing new is recorded. Add payments by hand with the + button'} right={<Toggle value={tracking} onChange={setTrack} label="Track from notifications" />} />
      <Row icon={Plus} label="Quick-add notification" sub="A standing notification that opens the Add sheet. It comes back if you swipe it away" right={<Toggle value={quick} onChange={setQuickOn} label="Quick-add notification" />} />
      <Row icon={Smartphone} label="Payment apps" onPress={() => go('apps')} last />
    </View>
  );
}

function LookList({ go }: { go: (p: Page) => void }) {
  const { config, setConfig } = useConfig();
  const [msg, setMsg] = useState('');
  const setLock = async (on: boolean) => {
    if (on) {
      if ((await LocalAuth.getEnrolledLevelAsync().catch(() => 0)) === 0) { setMsg('Set a screen lock on this phone first'); return; }
      if (!(await authenticate('Turn on app lock'))) return;
    }
    setMsg('');
    setConfig({ ...config, lock: on });
  };
  return (
    <View>
      <Row icon={EyeOff} label="Hide balances" sub="Balances are hidden each time you open the app. Tap the eye to show them" right={<Toggle value={config.hideBalances} onChange={on => setConfig({ ...config, hideBalances: on })} label="Hide balances" />} />
      <Row icon={LockIcon} label="App lock" sub={msg || 'Fingerprint, face or phone PIN to open Tally'} right={<Toggle value={config.lock} onChange={setLock} label="App lock" />} />
      <Row icon={Download} label="Check for updates" sub="Asks GitHub for a newer release when the app opens. Nothing about you is sent. Off by default" right={<Toggle value={config.updateCheck} onChange={on => setConfig({ ...config, updateCheck: on })} label="Check for updates" />} />
      <Row icon={Palette} label="Theme" value={config.theme === 'auto' ? 'Auto' : config.theme === 'dark' ? 'Dark' : 'Light'} onPress={() => go('theme')} last />
    </View>
  );
}

function DataList({ run, restoreTap, sure }: { run: (k: 'csv' | 'backup') => void; restoreTap: () => void; sure: boolean }) {
  return (
    <View>
      <Row icon={FileSpreadsheet} label="Export transactions" value="CSV" onPress={() => run('csv')} />
      <Row icon={Archive} label="Full backup" value="JSON" onPress={() => run('backup')} />
      <Row icon={RotateCcw} label={sure ? 'Tap again to replace everything' : 'Restore from backup'} onPress={restoreTap} last />
    </View>
  );
}

function HelpList({ go, onCheckUpdate }: { go: (p: Page) => void; onCheckUpdate: () => Promise<string> }) {
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);
  const check = async () => { if (busy) return; setBusy(true); setMsg('Checking GitHub…'); setMsg(await onCheckUpdate()); setBusy(false); };
  return (
    <View>
      <Row icon={BookOpen} label="Setup guide" sub="Step by step: access, apps, tagging" onPress={() => go('guide')} />
      <Row icon={ShieldCheck} label="Check capture status" sub="Is Tally able to see your payments?" onPress={() => go('status')} />
      <Row icon={CircleHelp} label="FAQ and fixes" sub="Missing payments, restricted setting, balances, cards" onPress={() => go('faq')} />
      <Row icon={Info} label="About and privacy" sub="Version, what is stored, source" onPress={() => go('about')} />
      <Row icon={Download} label="Check for updates now" sub={msg || `You have ${APP_VERSION}. Asks GitHub for the latest release`} onPress={check} last />
    </View>
  );
}
