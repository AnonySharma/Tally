import React, { useEffect, useState } from 'react';
import { ScrollView, View } from 'react-native';
import { Archive, BarChart3, Bell, BookOpen, Eye, EyeOff, FileSpreadsheet, Info, LayoutGrid, Lock as LockIcon, Palette, PiggyBank, Plus, Repeat, RotateCcw, Smartphone, Wallet } from 'lucide-react-native';
import type { Account } from '../../modules/tally-capture/src';
import * as Tally from '../../modules/tally-capture/src';
import * as LocalAuth from 'expo-local-authentication';
import { authenticate } from './Lock';
import { fmtTime, Label, mk, Row, Toggle } from '../components/SettingsKit';
import { Organise } from './settings/Organise';
import { About, Apps, Budgets, Guide, Nightly, Recurring, ThemePage } from './settings/Pages';
import { useConfig, type Review } from '../config';
import { useStyles, useTheme } from '../theme';
import { Header, Slip, Text } from '../ui';

type Page = 'home' | 'nightly' | 'organise' | 'budgets' | 'recurring' | 'guide' | 'about' | 'theme' | 'apps';
type Props = {
  onClose: () => void; onAccounts: () => void; onReview: (r: Review) => void; onPreview: () => void;
  accounts: Account[]; onExport: (kind: 'csv' | 'backup') => string; onIntro: () => void; onInsights: () => void; onRestore: () => Promise<string>;
  /** App asks this before it handles Back: return true when Settings stepped back to its own list itself. */
  backRef: React.MutableRefObject<(() => boolean) | null>;
};

const TITLES: Record<Page, string> = { home: 'Settings', nightly: 'Nightly check', organise: 'Categories & sections', budgets: 'Budgets and payday', recurring: 'Recurring payments', guide: 'Setup guide', about: 'About Tally', theme: 'Theme', apps: 'Payment apps' };

/** Everything configurable lives here: a list, and one page per setting. */
export function Settings({ accounts, onClose, onAccounts, onReview, onPreview, onExport, onIntro, onInsights, onRestore, backRef }: Props) {
  const s = useStyles(mk);
  const { config } = useConfig();
  const [page, setPage] = useState<Page>('home');
  const [msg, setMsg] = useState('');
  const [sure, setSure] = useState(false);
  const run = (kind: 'csv' | 'backup') => { try { setMsg(`Saved to Downloads: ${onExport(kind)}`); } catch (e: any) { setMsg(`Export failed: ${e?.message ?? 'unknown error'}`); } };
  const restoreTap = async () => {
    if (!sure) { setSure(true); setMsg('Restore replaces all payments, accounts and categories on this phone with the backup file.'); return; }
    setSure(false);
    try { const m = await onRestore(); setMsg(m || 'Restore cancelled'); } catch (e: any) { setMsg(`Restore failed: ${e?.message ?? 'unknown error'}`); }
  };
  // Hardware Back steps from a page to this list; from the list itself App closes Settings.
  backRef.current = () => { if (page === 'home') return false; setPage('home'); return true; };
  useEffect(() => () => { backRef.current = null; }, [backRef]);
  return (
    <View style={s.wrap}>
      <Header title={TITLES[page]} onBack={() => (page === 'home' ? onClose() : setPage('home'))} />
      {page === 'home' && (
        <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 40 }}>
          <Slip>
            <HomeList go={setPage} onAccounts={onAccounts} onInsights={onInsights} run={run} restoreTap={restoreTap} sure={sure} setMsg={setMsg} />
          </Slip>
          {!!msg && <Text style={[s.note, { marginTop: 12 }, /failed/.test(msg) && s.err]} accessibilityLiveRegion="polite">{msg}</Text>}
          <Text style={s.foot}>Tally · everything stays on this phone</Text>
        </ScrollView>
      )}
      {page === 'nightly' && <Nightly review={config.review} onChange={onReview} onPreview={onPreview} />}
      {page === 'organise' && <Organise />}
      {page === 'theme' && <ThemePage />}
      {page === 'apps' && <Apps />}
      {page === 'budgets' && <Budgets />}
      {page === 'guide' && <Guide />}
      {page === 'recurring' && <Recurring accounts={accounts} />}
      {page === 'about' && <About onIntro={onIntro} />}
    </View>
  );
}

/** The one long receipt that lists every setting. Lives inside a Slip, so it reads paper colours. */
function HomeList({ go, onAccounts, onInsights, run, restoreTap, sure, setMsg }: {
  go: (p: Page) => void; onAccounts: () => void; onInsights: () => void; run: (k: 'csv' | 'backup') => void; restoreTap: () => void; sure: boolean; setMsg: (m: string) => void;
}) {
  const s = useStyles(mk);
  const t = useTheme();
  const { config, setConfig } = useConfig();
  const r = config.review;
  const budgets = Object.values(config.budgets).filter(v => v > 0).length + Object.values(config.sectionBudgets).filter(v => v > 0).length;
  const [tracking, setTracking] = useState(() => Tally.isTracking());
  const setTrack = (on: boolean) => { Tally.setTracking(on); setTracking(on); };
  const [quick, setQuick] = useState(() => Tally.isQuickAdd());
  const setQuickOn = (on: boolean) => { Tally.setQuickAdd(on); setQuick(on); };
  const setLock = async (on: boolean) => {
    if (on) {
      if ((await LocalAuth.getEnrolledLevelAsync().catch(() => 0)) === 0) { setMsg('Set a screen lock on this phone first'); return; }
      if (!(await authenticate('Turn on app lock'))) return;
    }
    setConfig({ ...config, lock: on });
  };
  return (
    <View>
      <Label first>Reminders</Label>
      <Row icon={Bell} label="Nightly check" value={r.on ? `On · ${fmtTime(r.hour, r.minute)}` : 'Off'} onPress={() => go('nightly')} last />
      <Label>Organise</Label>
      <Row icon={LayoutGrid} label="Categories & sections" sub={`${config.tags.length} categories · ${config.sections.length} sections · ${config.groups.length} groups`} onPress={() => go('organise')} last />
      <Label>Money</Label>
      <Row icon={Wallet} label="Accounts and balances" onPress={onAccounts} />
      <Row icon={Repeat} label="Recurring payments" value={`${config.recurring.length || 'None'}`} onPress={() => go('recurring')} />
      <Row icon={PiggyBank} label="Budgets and payday" value={`${budgets || 'None'}`} onPress={() => go('budgets')} />
      <Row icon={BarChart3} label="Insights" onPress={onInsights} />
      <Row icon={Smartphone} label="Payment apps" onPress={() => go('apps')} last />
      <Label>Capture</Label>
      <Row icon={Eye} label="Track from notifications" sub={tracking ? 'Payments are picked up from UPI and bank notifications' : 'Off: nothing new is recorded. Add payments by hand with the + button'} right={<Toggle value={tracking} onChange={setTrack} label="Track from notifications" />} />
      <Row icon={Plus} label="Quick-add notification" sub="A standing notification that opens the Add sheet. It comes back if you swipe it away" right={<Toggle value={quick} onChange={setQuickOn} label="Quick-add notification" />} last />
      <Label>Data</Label>
      <Row icon={FileSpreadsheet} label="Export transactions" value="CSV" onPress={() => run('csv')} />
      <Row icon={Archive} label="Full backup" value="JSON" onPress={() => run('backup')} />
      <Row icon={RotateCcw} label={sure ? 'Tap again to replace everything' : 'Restore from backup'} onPress={restoreTap} last />
      <Label>Privacy</Label>
      <Row icon={EyeOff} label="Hide balances" sub="Balances are hidden each time you open the app. Tap the eye to show them" right={<Toggle value={config.hideBalances} onChange={on => setConfig({ ...config, hideBalances: on })} label="Hide balances" />} />
      <Row icon={LockIcon} label="App lock" sub="Fingerprint, face or phone PIN to open Tally" right={<Toggle value={config.lock} onChange={setLock} label="App lock" />} last />
      <Label>Appearance</Label>
      <Row icon={Palette} label="Theme" value={config.theme === 'auto' ? 'Auto' : config.theme === 'dark' ? 'Dark' : 'Light'} onPress={() => go('theme')} last />
      <Label>Help</Label>
      <Row icon={BookOpen} label="Setup guide" onPress={() => go('guide')} />
      <Row icon={Info} label="About Tally" onPress={() => go('about')} last />
    </View>
  );
}
