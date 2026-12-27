import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { AppState, BackHandler, Linking, PermissionsAndroid, Platform, ToastAndroid, StyleSheet, View } from 'react-native';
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
import { History } from './src/screens/History';
import { Summary } from './src/screens/Summary';
import { Lock } from './src/screens/Lock';
import { dueRecurring } from './src/recurring';
import { nudges } from './src/budgets';
import { ThemeProvider, useTheme } from './src/theme';
import { AddSheet, EditSheet } from './src/screens/Sheets';
import { UpdateSheet } from './src/components/UpdateSheet';
import { isNewer, latestRelease, type Release } from './src/updates';
import { APP_VERSION } from './src/about';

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
  const [addSection, setAddSection] = useState<string | null>(null);
  const openAdd = (sectionId?: string) => { setAddSection(sectionId ?? null); setAdding(true); };
  const [editing, setEditing] = useState<Txn | null>(null);
  const [config, setConfig] = useState<Config>(() => parseConfig(Tally.loadConfig()));
  const updateConfig = (c: Config) => { setConfig(c); Tally.saveConfig(JSON.stringify(c)); };
  const [unlocked, setUnlocked] = useState(false);
  const leftAt = React.useRef(0);
  // Screens opened on top of home, newest last. Back pops one; opening Insights from Settings returns to Settings.
  const [layers, setLayers] = useState<Layer[]>([]);
  const push = (l: Layer) => setLayers(ls => (ls.includes(l) ? ls : [...ls, l]));
  const pop = () => setLayers(ls => ls.slice(0, -1));
  const settingsBack = React.useRef<(() => boolean) | null>(null);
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

  // The home-screen widget's + button opens the app with tally://add: show the Add sheet once the app is usable (set up, and unlocked if the app lock is on).
  const [wantAdd, setWantAdd] = useState(false);
  useEffect(() => {
    const isAdd = (u?: string | null) => u === 'tally://add';
    Linking.getInitialURL().then(u => { if (isAdd(u)) setWantAdd(true); }).catch(() => {});
    const sub = Linking.addEventListener('url', e => { if (isAdd(e.url)) setWantAdd(true); });
    return () => sub.remove();
  }, []);

  // Update check (opt-in, Settings): asked in the background when the app opens, and again on return after a few hours. Failing quietly is the point.
  const [update, setUpdate] = useState<Release | null>(null);
  const lastCheck = React.useRef(0);
  const cfgRef = React.useRef(config);
  cfgRef.current = config;
  const autoCheck = useCallback(() => {
    if (!cfgRef.current.updateCheck || Date.now() - lastCheck.current < 6 * 3600 * 1000) return;
    lastCheck.current = Date.now();
    latestRelease().then(r => { if (typeof r !== 'string' && isNewer(r.version) && r.version !== cfgRef.current.updateSkip) setUpdate(r); });
  }, []);
  useEffect(() => {
    autoCheck();
    const sub = AppState.addEventListener('change', st => { if (st === 'active') autoCheck(); });
    return () => sub.remove();
  }, [autoCheck, config.updateCheck]);
  const checkNow = async () => {
    const r = await latestRelease();
    if (r === 'error') return 'Could not reach GitHub. Check your connection';
    if (r === 'none') return 'No release found. The project page may not be public yet';
    if (isNewer(r.version)) { setUpdate(r); return `Tally ${r.version} is available`; }
    return `You have the latest version, ${APP_VERSION}`;
  };

  // Oldest first: a payment that arrives while one is being tagged joins the end instead of replacing the slip under the finger.
  const queue = useMemo(() => txns.filter(t => !t.tag).sort((a, b) => a.ts - b.ts), [txns]);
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
  const nightlyDue = (rv.on && rv.doneDay !== dayKey(now) && now.getHours() * 60 + now.getMinutes() >= rv.hour * 60 + rv.minute);
  const setReview = (next: Review) => {
    const n = new Date();
    const passed = n.getHours() * 60 + n.getMinutes() >= next.hour * 60 + next.minute;
    // Turning it on or moving the time after it has already passed today shouldn't ambush you immediately.
    const moved = next.on !== rv.on || next.hour !== rv.hour || next.minute !== rv.minute;
    updateConfig({ ...config, review: moved && passed && next.on ? { ...next, doneDay: dayKey(n) } : next });
  };
  const finishNightly = () => { updateConfig({ ...config, review: { ...rv, doneDay: dayKey(new Date()) } }); };
  const today = useMemo(() => txns.filter(t => t.tag && dayKey(new Date(t.ts)) === dayKey(now)).sort((a, b) => b.ts - a.ts), [txns, now]);
  const wall = setupDone && (queue.length > 0 || nightlyDue);

  // Rent, EMIs and other fixed payments post themselves once their day arrives (when the app opens).
  const dayStr = now.toDateString();
  useEffect(() => {
    const due = dueRecurring(config.recurring, now);
    if (!due.length) return;
    due.forEach(d => Tally.addManual(d.r.amount, d.r.tag, d.r.account, d.r.amount, { note: 'Recurring' }, d.r.name, d.at));
    const posted = new Map<string, string>();
    due.forEach(d => posted.set(d.r.id, d.month));
    updateConfig({ ...config, recurring: config.recurring.map(r => (posted.has(r.id) ? { ...r, last: posted.get(r.id)! } : r)) });
    setTxns(Tally.listTxns());
  }, [dayStr, config.recurring]);
  useEffect(() => { Tally.scheduleReview(rv.on, rv.hour, rv.minute, rv.takeover); }, [rv.on, rv.hour, rv.minute, rv.takeover]);
  useEffect(() => { Tally.lockScreen(nightlyDue && setupDone); }, [nightlyDue, setupDone]);
  useEffect(() => { const t = setInterval(() => setNow(new Date()), 30000); return () => clearInterval(t); }, []);


  // A wall (something to tag, or the nightly check) sweeps away anything opened on top of home.
  useEffect(() => { if (wall && layers.length) setLayers([]); }, [wall, layers.length]);

  // While anything is untagged, Back does nothing. Otherwise it closes the top layer, or steps back inside Settings first.
  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (wall) return true;
      if (!layers.length) return false;
      if (layers[layers.length - 1] === 'settings' && settingsBack.current?.()) return true;
      pop();
      return true;
    });
    return () => sub.remove();
  }, [wall, layers]);

  const afterTag = (all: Txn[], tag: string, added: number) => {
    if (Platform.OS !== 'android') return;
    const msgs = nudges(all, config, tag, added);
    if (msgs.length) ToastAndroid.show(msgs.join('\n'), ToastAndroid.LONG);
  };

  const finish = (id: string, tag: string, account: string | null, share: number, x: Extra = {}, refund?: number, quiet = false) => {
    Tally.classify(id, tag, account, share, x);
    if (refund != null) Tally.patchTxn(id, { refund });
    const all = Tally.listTxns(); setTxns(all);
    if (!quiet) afterTag(all, tag, share);
  };
  const remove = (ids: string[]) => { Tally.deleteTxns(ids); setTxns(Tally.listTxns()); };
  const settle = (ids: string[], settled: boolean) => { ids.forEach(i => Tally.patchTxn(i, { settled })); setTxns(Tally.listTxns()); };
  const saveAccounts = (a: Account[]) => { Tally.saveAccounts(a); setAccounts(a); };
  const setBalance = (id: string, balance: number) => saveAccountsQuiet(accounts.map(a => (a.id === id ? { ...a, base: balance, asOf: Date.now() } : a)));
  const saveAccountsQuiet = (a: Account[]) => { Tally.saveAccounts(a); setAccounts(a); };
  const restore = async (): Promise<string> => {
    const r = await DocumentPicker.getDocumentAsync({ type: '*/*', copyToCacheDirectory: true });
    if (r.canceled) return '';
    const b = parseBackup(await (await fetch(r.assets[0].uri)).text());
    const kept = Tally.restoreTxns(b.txns); Tally.saveAccounts(b.accounts);
    if (b.config) updateConfig(parseConfig(JSON.stringify(b.config)));
    setTxns(Tally.listTxns()); setAccounts(Tally.listAccounts());
    const skipped = b.txns.length - kept;
    return `Restored ${kept} payments and ${b.accounts.length} accounts${skipped > 0 ? ` (${skipped} unreadable rows skipped)` : ''}${b.config ? '' : ', categories kept as they were'}`;
  };
  const askAlerts = async () => {
    const r = await PermissionsAndroid.request(NOTIF_PERM as any);
    if (r === PermissionsAndroid.RESULTS.NEVER_ASK_AGAIN) Tally.openAppInfo();
    reload();
  };

  const firstRun = !config.introSeen;
  useEffect(() => {
    if (wantAdd && setupDone && accounts.length > 0 && !firstRun && (!config.lock || unlocked)) { setWantAdd(false); openAdd(); }
  }, [wantAdd, setupDone, accounts.length, firstRun, config.lock, unlocked]);
  const endIntro = () => { if (firstRun) updateConfig({ ...config, introSeen: true }); else pop(); };
  const introAct = {
    get: async () => ({ access: Tally.hasAccess(), alerts: await canPostCheck(), overlay: Tally.canOverlay(), full: Tally.canFullScreen() }),
    access: Tally.openAccessSettings, alerts: askAlerts, overlay: Tally.openOverlaySettings, full: Tally.openFullScreenSettings, appInfo: Tally.openAppInfo,
  };

  return (
    <ThemeProvider pref={config.theme}>
    <ConfigCtx.Provider value={ctx}>
    <Shell>
      <View style={s.fill}>
        {config.lock && !unlocked && !firstRun ? (
          <Lock onUnlock={() => setUnlocked(true)} />
        ) : firstRun ? (
          <Intro onDone={endIntro} firstRun act={introAct} />
        ) : !setupDone ? (
          <Setup access={access} alerts={alerts} onAccess={Tally.openAccessSettings} onAlerts={askAlerts} onAppInfo={Tally.openAppInfo} />
        ) : accounts.length === 0 ? (
          <Onboarding onSave={saveAccounts} />
        ) : queue.length > 0 ? (
          <Gate queue={queue} accounts={accounts} history={txns} onDone={finish} onAdd={() => openAdd()} />
        ) : nightlyDue ? (
          <Nightly onBalance={setBalance} today={today} txns={txns} accounts={accounts} onEdit={setEditing} onAdd={() => openAdd()} onDone={finishNightly} />
        ) : (
          <>
            <Clear onBalance={setBalance} recent={recent} txns={txns} accounts={accounts} onEdit={setEditing} onAdd={openAdd} onSettings={() => push('settings')} onInsights={() => push('insights')} onHistory={() => push('history')} onSummary={() => push('summary')} />
            {layers.map(l => (
              <Layer key={l}>
                {l === 'insights' ? <Insights txns={txns} accounts={accounts} onSettle={settle} onClose={pop} onSummary={() => push('summary')} />
                  : l === 'history' ? <History txns={txns} accounts={accounts} onEdit={setEditing} onDelete={remove} onClose={pop} />
                  : l === 'summary' ? <Summary txns={txns} accounts={accounts} onClose={pop} />
                  : l === 'settings' ? <Settings backRef={settingsBack} onCheckUpdate={checkNow} accounts={accounts} onRestore={restore} onIntro={() => push('intro')} onInsights={() => push('insights')} onClose={pop} onSaveAccounts={saveAccounts} onReview={setReview} onPreview={() => push('preview')} onExport={k => (k === 'csv' ? exportCsv(txns, accounts, config) : exportBackup(txns, accounts, config))} />
                  : l === 'preview' ? <Nightly preview onBalance={setBalance} today={today} txns={txns} accounts={accounts} onEdit={setEditing} onAdd={() => openAdd()} onDone={pop} />
                  : <Intro onDone={endIntro} firstRun={false} act={introAct} />}
              </Layer>
            ))}
          </>
        )}
      </View>
      <UpdateSheet release={setupDone && !wall && (!config.lock || unlocked) ? update : null} onLater={() => setUpdate(null)} onSkip={() => { if (update) updateConfig({ ...config, updateSkip: update.version }); setUpdate(null); }} />
      <AddSheet visible={adding} preset={addSection} accounts={accounts} history={txns} onClose={() => setAdding(false)}
        onSave={(amount, tag, account, share, x, merchant, ts) => {
          Tally.addManual(amount, tag, account, share, x, merchant, ts);
          const all = Tally.listTxns(); setTxns(all); setAdding(false);
          Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
          afterTag(all, tag, share);
        }} />
      <EditSheet txn={editing} accounts={accounts} onClose={() => setEditing(null)}
        onPick={(t, account, note, refund, keep, ts, title, to) => { if (editing) { const nm = title.trim(); if ((ts && ts !== editing.ts) || (nm && nm !== editing.merchant)) Tally.patchTxn(editing.id, { ...(ts && ts !== editing.ts ? { ts } : {}), ...(nm && nm !== editing.merchant ? { merchant: nm } : {}) }); finish(editing.id, t, account, editing.share ?? editing.amount, { note, group: editing.group, parts: keep ? editing.parts : undefined, ...(to !== (editing.to ?? null) ? { to } : {}) }, refund, keep || editing.tag === t); } setEditing(null); }} />
    </Shell>
    </ConfigCtx.Provider>
    </ThemeProvider>
  );
}

type Layer = 'settings' | 'insights' | 'preview' | 'intro' | 'history' | 'summary';
/** A screen laid over home. Opaque, so the screen beneath never shows through. */
function Layer({ children }: { children: React.ReactNode }) {
  const t = useTheme();
  return <View style={[StyleSheet.absoluteFill, { backgroundColor: t.bg }]}>{children}</View>;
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
