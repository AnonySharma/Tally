import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { AppState, BackHandler, PermissionsAndroid, Platform, ToastAndroid, StyleSheet, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';

import * as Tally from './modules/tally-capture/src';
import type { Account, Extra, Txn } from './modules/tally-capture/src';
import { Setup } from './src/screens/Setup';
import { Gate } from './src/screens/Gate';
import { Clear } from './src/screens/Clear';
import { Onboarding } from './src/screens/Onboarding';
import * as DocumentPicker from 'expo-document-picker';
import { exportBackup, exportCsv, parseBackup } from './src/exporter';
import { Nightly } from './src/screens/Nightly';
import { Settings } from './src/screens/Settings';
import { ConfigCtx, parseConfig, type Cat, type Config, type Review } from './src/config';
import { Intro } from './src/screens/Intro';
import { Insights } from './src/screens/Insights';
import { Lock } from './src/screens/Lock';
import { dueRecurring, monthKey } from './src/recurring';
import { monthSpend } from './src/budgets';
import { rupees } from './src/format';
import { ThemeProvider, useTheme } from './src/theme';
import { AccountsSheet, AddSheet, EditSheet } from './src/screens/Sheets';

const NOTIF_PERM = 'android.permission.POST_NOTIFICATIONS';
const canPostCheck = async () => Platform.OS !== 'android' || Platform.Version < 33 || (await PermissionsAndroid.check(NOTIF_PERM as any));

export default function App() {
  return (
    <GestureHandlerRootView style={s.fill}>
      <SafeAreaProvider>
        <Root />
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}

function Root() {
  const [txns, setTxns] = useState<Txn[]>(() => Tally.listTxns());
  const [access, setAccess] = useState(() => Tally.hasAccess());
  const [alerts, setAlerts] = useState(true);
  const [accounts, setAccounts] = useState<Account[]>(() => Tally.listAccounts());
  const [adding, setAdding] = useState(false);
  const [addGroupName, setAddGroupName] = useState<string | null>(null);
  const openAdd = (g?: string) => { setAddGroupName(g ?? null); setAdding(true); };
  const rememberGroup = (g: string | null | undefined, tag: string) => { if (g && config.groupTags[g] !== tag) updateConfig({ ...config, groupTags: { ...config.groupTags, [g]: tag } }); };
  const [editingAccounts, setEditingAccounts] = useState(false);
  const [editing, setEditing] = useState<Txn | null>(null);
  const [config, setConfig] = useState<Config>(() => parseConfig(Tally.loadConfig()));
  const updateConfig = (c: Config) => { setConfig(c); Tally.saveConfig(JSON.stringify(c)); };
  const [unlocked, setUnlocked] = useState(false);
  const leftAt = React.useRef(0);
  const [settings, setSettings] = useState(false);
  const [insights, setInsights] = useState(false);
  const [intro, setIntro] = useState(false);
  const [preview, setPreview] = useState(false);
  const [now, setNow] = useState(() => new Date());

  const reload = useCallback(() => {
    setTxns(Tally.listTxns());
    setAccounts(Tally.listAccounts());
    setAccess(Tally.hasAccess());
    canPostCheck().then(setAlerts);
    Tally.refresh();
  }, []);

  useEffect(() => {
    reload();
    const sub = Tally.onChanged(() => setTxns(Tally.listTxns()));
    const app = AppState.addEventListener('change', st => {
      if (st === 'background') leftAt.current = Date.now();
      if (st === 'active') { setNow(new Date()); reload(); if (leftAt.current && Date.now() - leftAt.current > 30000) setUnlocked(false); }
    });
    return () => { sub.remove(); app.remove(); };
  }, [reload]);

  const queue = useMemo(() => txns.filter(t => !t.tag).sort((a, b) => b.ts - a.ts), [txns]);
  const recent = useMemo(() => txns.filter(t => t.tag).sort((a, b) => b.ts - a.ts).slice(0, 25), [txns]);
  const setupDone = access && alerts;

  const usage = useMemo(() => { const u: Record<string, number> = {}; txns.forEach(t => { if (t.tag) u[t.tag] = (u[t.tag] ?? 0) + 1; }); return u; }, [txns]);
  const ctx = useMemo(() => ({
    config, usage, setConfig: updateConfig,
    addTag: (c: Cat, sectionId?: string) => updateConfig({ ...config, tags: [...config.tags, c], sections: sectionId ? config.sections.map(x => (x.id === sectionId ? { ...x, tags: [...x.tags, c.id] } : x)) : config.sections }),
    addGroup: (g: string) => config.groups.includes(g) || updateConfig({ ...config, groups: [...config.groups, g] }),
  }), [config, usage]);

  // Nightly check: due from the chosen time until marked done for that calendar day.
  const dayKey = (d: Date) => `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
  const rv = config.review;
  const nightlyDue = preview || (rv.on && rv.doneDay !== dayKey(now) && now.getHours() * 60 + now.getMinutes() >= rv.hour * 60 + rv.minute);
  const setReview = (next: Review) => {
    const n = new Date();
    const passed = n.getHours() * 60 + n.getMinutes() >= next.hour * 60 + next.minute;
    // Turning it on or moving the time after it has already passed today shouldn't ambush you immediately.
    const moved = next.on !== rv.on || next.hour !== rv.hour || next.minute !== rv.minute;
    updateConfig({ ...config, review: moved && passed && next.on ? { ...next, doneDay: dayKey(n) } : next });
  };
  const finishNightly = () => { setPreview(false); updateConfig({ ...config, review: { ...rv, doneDay: dayKey(new Date()) } }); };
  const today = useMemo(() => txns.filter(t => t.tag && dayKey(new Date(t.ts)) === dayKey(now)).sort((a, b) => b.ts - a.ts), [txns, now]);
  const wall = setupDone && (queue.length > 0 || nightlyDue);

  // Rent, EMIs and other fixed payments post themselves once their day arrives (when the app opens).
  const dayStr = now.toDateString();
  useEffect(() => {
    const due = dueRecurring(config.recurring, now);
    if (!due.length) return;
    due.forEach(r => Tally.addManual(r.amount, r.tag, r.account, r.amount, { note: 'Recurring' }, r.name));
    updateConfig({ ...config, recurring: config.recurring.map(r => (due.includes(r) ? { ...r, last: monthKey(now) } : r)) });
    setTxns(Tally.listTxns());
  }, [dayStr, config.recurring]);
  useEffect(() => { Tally.scheduleReview(rv.on, rv.hour, rv.minute, rv.takeover); }, [rv.on, rv.hour, rv.minute, rv.takeover]);
  useEffect(() => { Tally.lockScreen(nightlyDue && setupDone); }, [nightlyDue, setupDone]);
  useEffect(() => { const t = setInterval(() => setNow(new Date()), 30000); return () => clearInterval(t); }, []);


  // The wall: while anything is untagged, Back does nothing.
  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (wall) return true;
      if (insights) { setInsights(false); return true; }
      if (intro) { setIntro(false); return true; }
      if (settings) { setSettings(false); return true; }
      return false;
    });
    return () => sub.remove();
  }, [wall, settings, insights, intro]);

  const finish = (id: string, tag: string, account: string | null, share: number, x: Extra = {}, refund?: number) => {
    Tally.classify(id, tag, account, share, x);
    rememberGroup(x.group, tag);
    if (refund != null) Tally.patchTxn(id, { refund });
    const all = Tally.listTxns(); setTxns(all);
    // Budget nudge: at 80% and again once it's blown.
    const limit = config.budgets[tag];
    if (limit > 0 && Platform.OS === 'android') {
      const spent = monthSpend(all, tag); const pct = spent / limit;
      const label = config.tags.find(c => c.id === tag)?.label ?? tag;
      if (pct >= 1) ToastAndroid.show(`${label}: over budget, ${rupees(spent)} of ${rupees(limit)}`, ToastAndroid.LONG);
      else if (pct >= 0.8) ToastAndroid.show(`${label}: ${Math.round(pct * 100)}% of ${rupees(limit)} used this month`, ToastAndroid.LONG);
    }
  };
  const settle = (ids: string[], settled: boolean) => { ids.forEach(i => Tally.patchTxn(i, { settled })); setTxns(Tally.listTxns()); };
  const saveAccounts = (a: Account[]) => { Tally.saveAccounts(a); setAccounts(a); setEditingAccounts(false); };
  const setBalance = (id: string, balance: number) => saveAccountsQuiet(accounts.map(a => (a.id === id ? { ...a, base: balance, asOf: Date.now() } : a)));
  const saveAccountsQuiet = (a: Account[]) => { Tally.saveAccounts(a); setAccounts(a); };
  const restore = async (): Promise<string> => {
    const r = await DocumentPicker.getDocumentAsync({ type: '*/*', copyToCacheDirectory: true });
    if (r.canceled) return '';
    const b = parseBackup(await (await fetch(r.assets[0].uri)).text());
    Tally.restoreTxns(b.txns); Tally.saveAccounts(b.accounts);
    updateConfig(parseConfig(JSON.stringify(b.config)));
    setTxns(Tally.listTxns()); setAccounts(Tally.listAccounts());
    return `Restored ${b.txns.length} payments and ${b.accounts.length} accounts`;
  };
  const askAlerts = async () => {
    const r = await PermissionsAndroid.request(NOTIF_PERM as any);
    if (r === PermissionsAndroid.RESULTS.NEVER_ASK_AGAIN) Tally.openAppInfo();
    reload();
  };

  const firstRun = !config.introSeen;
  const endIntro = () => { setIntro(false); if (firstRun) updateConfig({ ...config, introSeen: true }); };

  return (
    <ThemeProvider pref={config.theme}>
    <ConfigCtx.Provider value={ctx}>
    <Shell>
      <View style={s.fill}>
        {config.lock && !unlocked && !firstRun ? (
          <Lock onUnlock={() => setUnlocked(true)} />
        ) : firstRun || intro ? (
          <Intro onDone={endIntro} firstRun={firstRun} act={{
            get: async () => ({ access: Tally.hasAccess(), alerts: await canPostCheck(), overlay: Tally.canOverlay(), full: Tally.canFullScreen() }),
            access: Tally.openAccessSettings, alerts: askAlerts, overlay: Tally.openOverlaySettings, full: Tally.openFullScreenSettings, appInfo: Tally.openAppInfo,
          }} />
        ) : !setupDone ? (
          <Setup access={access} alerts={alerts} onAccess={Tally.openAccessSettings} onAlerts={askAlerts} onAppInfo={Tally.openAppInfo} />
        ) : accounts.length === 0 ? (
          <Onboarding onSave={saveAccounts} />
        ) : queue.length > 0 ? (
          <Gate queue={queue} accounts={accounts} history={txns} onDone={finish} onAdd={() => openAdd()} />
        ) : nightlyDue ? (
          <Nightly onBalance={setBalance} today={today} txns={txns} accounts={accounts} onEdit={setEditing} onAdd={() => openAdd()} onDone={finishNightly} />
        ) : insights ? (
          <Insights txns={txns} accounts={accounts} onSettle={settle} onClose={() => setInsights(false)} />
        ) : settings ? (
          <Settings accounts={accounts} onRestore={restore} onIntro={() => setIntro(true)} onInsights={() => { setSettings(false); setInsights(true); }} onClose={() => setSettings(false)} onAccounts={() => setEditingAccounts(true)} onReview={setReview} onPreview={() => { setSettings(false); setPreview(true); }} onExport={k => (k === 'csv' ? exportCsv(txns, accounts, config) : exportBackup(txns, accounts, config))} />
        ) : (
          <Clear onBalance={setBalance} recent={recent} txns={txns} accounts={accounts} onEdit={setEditing} onAdd={openAdd} onAccounts={() => setEditingAccounts(true)} onSettings={() => setSettings(true)} onInsights={() => setInsights(true)} />
        )}
      </View>
      <AddSheet visible={adding} preset={addGroupName} accounts={accounts} history={txns} onClose={() => setAdding(false)}
        onSave={(amount, t, account, share, x) => { Tally.addManual(amount, t, account, share, x); rememberGroup(x.group, t); setTxns(Tally.listTxns()); setAdding(false); Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {}); }} />
      <EditSheet txn={editing} accounts={accounts} onClose={() => setEditing(null)}
        onPick={(t, account, note, refund) => { if (editing) finish(editing.id, t, account, editing.share ?? editing.amount, { note, group: editing.group }, refund); setEditing(null); }} />
      <AccountsSheet visible={editingAccounts} accounts={accounts} onClose={() => setEditingAccounts(false)} onSave={saveAccounts} />
    </Shell>
    </ConfigCtx.Provider>
    </ThemeProvider>
  );
}

function Shell({ children }: { children: React.ReactNode }) {
  const t = useTheme();
  return (
    <SafeAreaView style={[s.fill, { backgroundColor: t.bg }]} edges={['top', 'bottom']}>
      <StatusBar style={t.isDark ? 'light' : 'dark'} />
      {children}
    </SafeAreaView>
  );
}

const s = StyleSheet.create({ fill: { flex: 1 } });
