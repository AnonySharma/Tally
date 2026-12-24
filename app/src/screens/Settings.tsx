import React, { useEffect, useState } from 'react';
import { Linking, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { Archive, Check, Palette, RotateCcw, Smartphone, BarChart3, Bell, ChevronRight, FileSpreadsheet, Layers, LayoutGrid, BookOpen, Info, Lock as LockIcon, Repeat, SquareArrowOutUpRight, Minus, Moon, PiggyBank, Plus, Sparkles, Sun, Users, Wallet, X, type LucideIcon } from 'lucide-react-native';
import * as Tally from '../../modules/tally-capture/src';
import type { Account } from '../../modules/tally-capture/src';
import * as LocalAuth from 'expo-local-authentication';
import { authenticate } from './Lock';
import { AccountRow } from '../components/AccountRow';
import { TagGrid } from '../components/TagGrid';
import { CategoryForm } from '../components/CategoryForm';
import { DragList } from '../components/DragList';
import { ICONS, otherLabel, tagIn, useConfig, withOthers, type Cat, type Review, type Section } from '../config';
import { APP_VERSION, GITHUB_URL } from '../about';
import { mono, THEMES, useStyles, useTheme, type Theme, type ThemePref } from '../theme';
import { Btn, Cap, Chip, Header, IconBtn, Mark, Rule, Seg, Slip, Text, TextInput } from '../ui';

type Page = 'recurring' | 'about' | 'guide' | 'home' | 'nightly' | 'cats' | 'sections' | 'groups' | 'budgets' | 'theme' | 'apps';
type Props = {
  onClose: () => void; onAccounts: () => void; onReview: (r: Review) => void; onPreview: () => void;
  accounts: Account[]; onExport: (kind: 'csv' | 'backup') => string; onIntro: () => void; onInsights: () => void; onRestore: () => Promise<string>;
  /** App asks this before it handles Back: return true when Settings stepped back to its own list itself. */
  backRef: React.MutableRefObject<(() => boolean) | null>;
};

export const fmtTime = (h: number, m: number) => `${h % 12 || 12}:${String(m).padStart(2, '0')} ${h < 12 ? 'am' : 'pm'}`;

const TITLES: Record<Page, string> = { home: 'Settings', nightly: 'Nightly check', cats: 'Categories', sections: 'Sections', groups: 'Split groups', budgets: 'Monthly budgets', recurring: 'Recurring payments', guide: 'Setup guide', about: 'About', theme: 'Theme', apps: 'Payment apps' };
const HINTS: Record<Page, string> = {
  home: '', nightly: '', budgets: '', guide: '', about: '', theme: '',
  cats: 'Hold the grip and drag to reorder. This is the order in the tagging grid.',
  sections: 'Drag to reorder the tabs above the grid. Tap to edit. Every section keeps its own “Other” category.',
  groups: 'Drag to reorder. Shown when you mark a payment as a group bill.',
  recurring: 'These post themselves on their day each month, the next time you open Tally.',
  apps: 'Found the way web checkouts do it: every app on this phone that can handle a UPI payment. Tally watches their notifications.',
};

/** Everything configurable lives here. */
export function Settings({ accounts, onClose, onAccounts, onReview, onPreview, onExport, onIntro, onInsights, onRestore, backRef }: Props) {
  const s = useStyles(mk);
  const { config, setConfig } = useConfig();
  const [page, setPage] = useState<Page>('home');
  const [msg, setMsg] = useState('');
  const [sure, setSure] = useState(false);
  const run = (kind: 'csv' | 'backup') => { try { setMsg(`Saved to Downloads: ${onExport(kind)}`); } catch (e: any) { setMsg(`Export failed: ${e?.message ?? 'unknown error'}`); } };
  const restoreTap = async () => {
    if (!sure) { setSure(true); setMsg('Restore replaces all payments, accounts and categories on this phone with the backup file.'); return; }
    setSure(false);
    try { const m = await onRestore(); setMsg(m || 'Restore cancelled'); } catch (e: any) { setMsg(`Restore failed: ${e?.message ?? 'unknown error'}`); }
  };
  // Hardware Back steps from a sub-page to this list; from the list itself App closes Settings.
  backRef.current = () => { if (page === 'home') return false; setPage('home'); return true; };
  useEffect(() => () => { backRef.current = null; }, [backRef]);
  const hint = HINTS[page];
  const r = config.review;
  return (
    <View style={s.wrap}>
      <Header title={TITLES[page]} onBack={() => (page === 'home' ? onClose() : setPage('home'))} right={page === 'home' ? <IconBtn icon={Sparkles} label="Replay intro" onPress={onIntro} /> : undefined} />
      {!!hint && <Text style={s.note}>{hint}</Text>}
      {page === 'home' && (
        <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 40 }}>
          <Slip>
            <HomeList go={setPage} onAccounts={onAccounts} onInsights={onInsights} onIntro={onIntro} run={run} restoreTap={restoreTap} sure={sure} setMsg={setMsg} />
          </Slip>
          {!!msg && <Text style={[s.note, { marginTop: 12 }, /failed/.test(msg) && s.err]} accessibilityLiveRegion="polite">{msg}</Text>}
          <Text style={s.foot}>Tally · everything stays on this phone</Text>
        </ScrollView>
      )}
      {page === 'nightly' && <Nightly review={r} onChange={onReview} onPreview={onPreview} />}
      {page === 'theme' && (
        <View style={s.themes}>
          {(['dark', 'light', 'auto'] as ThemePref[]).map(k => <ThemeTile key={k} k={k} on={config.theme === k} onPress={() => setConfig({ ...config, theme: k })} />)}
        </View>
      )}
      {page === 'apps' && <Apps />}
      {page === 'cats' && <Categories />}
      {page === 'sections' && <Sections />}
      {page === 'groups' && <Groups />}
      {page === 'budgets' && <Budgets />}
      {page === 'guide' && <Guide />}
      {page === 'recurring' && <Recurring accounts={accounts} />}
      {page === 'about' && <About />}
    </View>
  );
}

/** The one long receipt that lists every setting. Lives inside a Slip, so it reads paper colours. */
function HomeList({ go, onAccounts, onInsights, onIntro, run, restoreTap, sure, setMsg }: {
  go: (p: Page) => void; onAccounts: () => void; onInsights: () => void; onIntro: () => void; run: (k: 'csv' | 'backup') => void; restoreTap: () => void; sure: boolean; setMsg: (m: string) => void;
}) {
  const s = useStyles(mk);
  const t = useTheme();
  const { config, setConfig } = useConfig();
  const r = config.review;
  const budgets = Object.values(config.budgets).filter(v => v > 0).length + Object.values(config.sectionBudgets).filter(v => v > 0).length;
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
      <Row icon={LayoutGrid} label="Categories" value={`${config.tags.length}`} onPress={() => go('cats')} />
      <Row icon={Layers} label="Sections" value={`${config.sections.length}`} onPress={() => go('sections')} />
      <Row icon={Users} label="Split groups" value={`${config.groups.length}`} onPress={() => go('groups')} last />
      <Label>Money</Label>
      <Row icon={Wallet} label="Accounts and balances" onPress={onAccounts} />
      <Row icon={Repeat} label="Recurring payments" value={`${config.recurring.length || 'None'}`} onPress={() => go('recurring')} />
      <Row icon={PiggyBank} label="Monthly budgets" value={`${budgets || 'None'}`} onPress={() => go('budgets')} />
      <Row icon={BarChart3} label="Insights" onPress={onInsights} />
      <Row icon={Smartphone} label="Payment apps" onPress={() => go('apps')} last />
      <Label>Data</Label>
      <Row icon={FileSpreadsheet} label="Export transactions" value="CSV" onPress={() => run('csv')} />
      <Row icon={Archive} label="Full backup" value="JSON" onPress={() => run('backup')} />
      <Row icon={RotateCcw} label={sure ? 'Tap again to replace everything' : 'Restore from backup'} onPress={restoreTap} last />
      <Label>Privacy</Label>
      <View style={[s.row, s.rowLast]}>
        <View style={s.tile}><LockIcon size={18} color={t.mid} strokeWidth={2} /></View>
        <View style={{ flex: 1 }}><Text style={s.rowLabel}>App lock</Text><Text style={s.sub}>Fingerprint, face or phone PIN to open Tally</Text></View>
        <Toggle value={config.lock} onChange={setLock} label="App lock" />
      </View>
      <Label>Appearance</Label>
      <Row icon={Palette} label="Theme" value={config.theme === 'auto' ? 'Auto' : config.theme === 'dark' ? 'Dark' : 'Light'} onPress={() => go('theme')} last />
      <Label>About</Label>
      <Row icon={BookOpen} label="Setup guide" onPress={() => go('guide')} />
      <Row icon={Sparkles} label="Replay intro" onPress={onIntro} />
      <Row icon={Info} label="About Tally" onPress={() => go('about')} last />
    </View>
  );
}

function Label({ children, first }: { children: string; first?: boolean }) {
  const s = useStyles(mk);
  return <Cap style={[s.group, first && { marginTop: 0 }]}>{children}</Cap>;
}
const Group = ({ children }: { children: React.ReactNode }) => { const s = useStyles(mk); return <View style={s.card}>{children}</View>; };

function Row({ icon: I, label, value, onPress, last }: { icon: LucideIcon; label: string; value?: string; onPress: () => void; last?: boolean }) {
  const s = useStyles(mk); const t = useTheme();
  return (
    <Pressable onPress={onPress} style={[s.row, last && s.rowLast]} accessibilityRole="button" accessibilityLabel={value ? `${label}, ${value}` : label} android_ripple={{ color: t.fill }}>
      <View style={s.tile}><I size={18} color={t.mid} strokeWidth={2} /></View>
      <Text style={[s.rowLabel, { flex: 1 }]}>{label}</Text>
      {!!value && <Text style={s.rowValue}>{value}</Text>}
      <ChevronRight size={18} color={t.faint} />
    </Pressable>
  );
}

function Toggle({ value, onChange, label }: { value: boolean; onChange: (v: boolean) => void; label: string }) {
  const s = useStyles(mk);
  return (
    <Pressable onPress={() => onChange(!value)} hitSlop={10} accessibilityRole="switch" accessibilityState={{ checked: value }} accessibilityLabel={label} style={[s.tog, value && s.togOn]}>
      <View style={[s.knob, value && s.knobOn]} />
    </Pressable>
  );
}

function ThemeTile({ k, on, onPress }: { k: ThemePref; on: boolean; onPress: () => void }) {
  const s = useStyles(mk); const t = useTheme();
  const Mini = ({ p }: { p: Theme }) => (
    <View style={{ flex: 1, backgroundColor: p.bg, padding: 10, justifyContent: 'center' }}>
      <View style={{ backgroundColor: p.paper, padding: 8, gap: 5 }}>
        <View style={{ height: 6, width: '45%', backgroundColor: p.ink }} />
        <View style={{ height: 5, width: '80%', backgroundColor: p.ink2 }} />
        <View style={{ height: 5, width: '60%', backgroundColor: p.ink2 }} />
        <View style={{ height: 6, width: '30%', backgroundColor: p.accent }} />
      </View>
    </View>
  );
  const Icon = k === 'dark' ? Moon : k === 'light' ? Sun : Sparkles;
  const name = k === 'auto' ? 'Auto' : k === 'dark' ? 'Dark' : 'Light';
  return (
    <Pressable onPress={onPress} style={s.themeWrap} accessibilityRole="radio" accessibilityState={{ selected: on }} accessibilityLabel={`${name} theme`}>
      <View style={[s.themeBox, on && { borderColor: t.accent }]}>
        {k === 'auto' ? <View style={{ flex: 1, flexDirection: 'row' }}><Mini p={THEMES.light} /><Mini p={THEMES.dark} /></View> : <Mini p={THEMES[k]} />}
      </View>
      <View style={s.themeName}>{on ? <Check size={14} color={t.accent} strokeWidth={3} /> : <Icon size={14} color={t.dim} />}<Text style={[s.themeText, on && { color: t.text }]}>{name}</Text></View>
    </Pressable>
  );
}

const GUIDE: { title: string; body: string; action?: 'access' | 'info' }[] = [
  { title: 'Allow notification access', body: 'This is how Tally sees a UPI payment the moment it happens. Open the page below, find Tally and switch it on. Only the amount, merchant, app and time are kept, never the notification text.', action: 'access' },
  { title: 'If the switch is greyed out', body: 'Android blocks this for apps installed from a file rather than a store ("Restricted setting"). Open App info below, tap the ⋮ menu at the top right, choose Allow restricted settings and confirm with your PIN or fingerprint. The menu item only appears after you have tried to switch access on once. Then go back and switch it on.', action: 'info' },
  { title: 'Keep alerts on', body: 'Allow Tally to post notifications, so you get a nudge to tag each payment. Display over other apps and Full-screen alerts are optional and only used for the nightly check.' },
  { title: 'Stop the phone killing Tally', body: 'Some phones stop background apps to save battery. In App info, open Battery and choose Unrestricted. If payments stop being caught, switch notification access off and on again.', action: 'info' },
  { title: 'Add your accounts', body: 'Under Money, add each bank account and cash with today\'s balance. Tally subtracts what you tag from it. Salary and other credits are not tracked, so use the pencil on the home screen to correct a balance any time.' },
  { title: 'Bank SMS alerts', body: 'Tally never reads your SMS. If your bank texts you, the message still reaches Tally as a notification from your messaging app, as long as that app is allowed to show notifications. The same payment from an app and an SMS is merged into one.' },
  { title: 'Home-screen widget', body: 'Long-press the home screen, choose Widgets, and add Tally to see today\'s spend and how many payments still need a tag.' },
];

function Recurring({ accounts }: { accounts: Account[] }) {
  const s = useStyles(mk); const t = useTheme();
  const { config, setConfig } = useConfig();
  const [name, setName] = useState(''); const [amount, setAmount] = useState(''); const [day, setDay] = useState('1');
  const [tag, setTag] = useState<string | null>(null); const [acct, setAcct] = useState<string | null>(accounts[0]?.id ?? null);
  const amt = Number(amount); const d = Math.min(28, Math.max(1, Math.round(Number(day)) || 1));
  const ok = !!name.trim() && amt > 0 && !!tag && !!acct;
  const add = () => {
    if (!ok) return;
    setConfig({ ...config, recurring: [...config.recurring, { id: String(Date.now()), name: name.trim(), amount: amt, tag: tag!, account: acct, day: d, last: '' }] });
    setName(''); setAmount(''); setTag(null);
  };
  return (
    <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 40 }} keyboardShouldPersistTaps="handled">
      {config.recurring.length > 0 && (
        <Group>
          {config.recurring.map((r, i) => (
            <View key={r.id} style={[s.row, i === config.recurring.length - 1 && s.rowLast]}>
              <View style={{ flex: 1 }}><Text style={s.rowLabel}>{r.name}</Text><Text style={s.sub}>₹{r.amount} · day {r.day} · {tagIn(config, r.tag)?.label ?? r.tag}</Text></View>
              <IconBtn icon={X} size={44} label={`Delete ${r.name}`} onPress={() => setConfig({ ...config, recurring: config.recurring.filter(x => x.id !== r.id) })} />
            </View>
          ))}
        </Group>
      )}
      <Label>New</Label>
      <View style={{ gap: 10 }}>
        <TextInput value={name} onChangeText={setName} placeholder="Name (e.g. Rent, Home loan EMI)" placeholderTextColor={t.faint} maxLength={30} style={s.input} accessibilityLabel="Name" />
        <View style={{ flexDirection: 'row', gap: 10 }}>
          <TextInput value={amount} onChangeText={v => setAmount(v.replace(/[^0-9.]/g, ''))} keyboardType="decimal-pad" placeholder="Amount ₹" placeholderTextColor={t.faint} style={[s.input, { flex: 1 }]} accessibilityLabel="Amount in rupees" />
          <TextInput value={day} onChangeText={v => setDay(v.replace(/[^0-9]/g, ''))} keyboardType="number-pad" placeholder="Day" placeholderTextColor={t.faint} maxLength={2} style={[s.input, { width: 80 }]} accessibilityLabel="Day of month" />
        </View>
        <AccountRow accounts={accounts} value={acct} onChange={setAcct} />
        <TagGrid compact maxHeight={220} selected={tag ?? undefined} onPick={setTag} />
        <Btn label="Add recurring payment" disabled={!ok} onPress={add} />
      </View>
    </ScrollView>
  );
}

function Guide() {
  const s = useStyles(mk);
  return (
    <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 40 }}>
      <Slip>
        {GUIDE.map((g, i) => (
          <View key={g.title}>
            <View style={{ flexDirection: 'row', gap: 12, paddingVertical: 14 }}>
              <Text style={[s.rowValue, { width: 22 }]}>{i + 1}</Text>
              <View style={{ flex: 1 }}>
                <Text style={s.rowLabel}>{g.title}</Text>
                <Text style={[s.sub, { fontSize: 13.5, lineHeight: 20, marginTop: 4 }]}>{g.body}</Text>
                {g.action && <Btn size="md" kind="ghost" label={g.action === 'access' ? 'Open notification access' : 'Open App info'} onPress={() => (g.action === 'access' ? Tally.openAccessSettings() : Tally.openAppInfo())} style={{ alignSelf: 'flex-start', marginTop: 10 }} />}
              </View>
            </View>
            {i < GUIDE.length - 1 && <Rule />}
          </View>
        ))}
      </Slip>
    </ScrollView>
  );
}

function About() {
  const s = useStyles(mk);
  const t = useTheme();
  const facts = ['Works fully offline. This build has no internet permission.', 'Everything is stored in the app on this phone only. No account, no cloud, no analytics, no backup to Google.', 'Only amount, merchant, app and time are saved from a notification. The text itself is thrown away.', 'Files leave the phone only when you export them.'];
  return (
    <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 40 }}>
      <View style={{ alignItems: 'center', paddingVertical: 24, gap: 12 }}>
        <Mark size={56} />
        <Text style={s.aboutName}>TALLY</Text>
        <Text style={s.sub}>Version {APP_VERSION} · tag every payment</Text>
      </View>
      <Slip>
        <Cap>Privacy</Cap>
        {facts.map((f, i) => <View key={f}><Text style={[s.sub, { fontSize: 14, lineHeight: 20, paddingVertical: 12, color: t.mid }]}>{f}</Text>{i < facts.length - 1 && <Rule />}</View>)}
        {!!GITHUB_URL && (<><Cap style={{ marginTop: 16 }}>Made by</Cap><Row icon={SquareArrowOutUpRight} label="GitHub profile" onPress={() => Linking.openURL(GITHUB_URL)} last /></>)}
      </Slip>
    </ScrollView>
  );
}

function Apps() {
  const s = useStyles(mk); const t = useTheme();
  const [apps] = useState(() => { try { return Tally.installedUpi(); } catch { return []; } });
  const want = ['GPay', 'PhonePe', 'Paytm', 'BHIM', 'CRED', 'super.money'];
  return (
    <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 30 }}>
      <Label>On this phone</Label>
      <Group>
        {apps.length === 0 && <Text style={[s.sub, { padding: 16 }]}>No UPI apps found.</Text>}
        {apps.map((a, i) => (
          <View key={a.pkg} style={[s.row, i === apps.length - 1 && s.rowLast]}>
            <View style={[s.tile, { backgroundColor: t.accent + '26' }]}><Check size={19} color={t.accent} strokeWidth={3} /></View>
            <View style={{ flex: 1 }}><Text style={s.rowLabel}>{a.label}</Text><Text style={s.sub} numberOfLines={1}>{a.pkg}</Text></View>
          </View>
        ))}
      </Group>
      <Text style={[s.note, { marginTop: 10 }]}>Every app above is watched, including ones Tally has never heard of. Missing one you expect ({want.filter(w => !apps.some(a => a.label.toLowerCase().includes(w.toLowerCase().replace('.money', '')))).join(', ') || 'none'})? It is either not installed or not offering UPI payments to other apps.</Text>
    </ScrollView>
  );
}

function Nightly({ review: r, onChange, onPreview }: { review: Review; onChange: (r: Review) => void; onPreview: () => void }) {
  const s = useStyles(mk); const t = useTheme();
  const [perm, setPerm] = useState({ overlay: Tally.canOverlay(), full: Tally.canFullScreen() });
  useEffect(() => { const i = setInterval(() => setPerm({ overlay: Tally.canOverlay(), full: Tally.canFullScreen() }), 1500); return () => clearInterval(i); }, []);
  const step = (dh: number, dm: number) => {
    const total = (((r.hour * 60 + r.minute + dh * 60 + dm) % 1440) + 1440) % 1440;
    onChange({ ...r, hour: Math.floor(total / 60), minute: total % 60 });
  };
  return (
    <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 30 }}>
      <Text style={s.note}>Every night at this time Tally opens a full-screen check: tag anything left, add cash you spent, then mark the day done.</Text>
      <View style={[s.timeCard, !r.on && { opacity: 0.5 }]} accessibilityLabel={`Check time ${fmtTime(r.hour, r.minute)}`}>
        <Stepper label="Hour" onMinus={() => step(-1, 0)} onPlus={() => step(1, 0)} off={!r.on} />
        <Text style={s.time}>{fmtTime(r.hour, r.minute)}</Text>
        <Stepper label="Minute" onMinus={() => step(0, -5)} onPlus={() => step(0, 5)} off={!r.on} />
      </View>
      <Group>
        <View style={s.row}><View style={s.tile}><Bell size={18} color={t.mid} /></View><Text style={[s.rowLabel, { flex: 1 }]}>Nightly check</Text><Toggle value={r.on} onChange={on => onChange({ ...r, on })} label="Nightly check" /></View>
        <View style={[s.row, s.rowLast]}><View style={s.tile}><Moon size={18} color={t.mid} /></View>
          <View style={{ flex: 1 }}><Text style={s.rowLabel}>Full-screen takeover</Text><Text style={s.sub}>Opens over everything, even the lock screen, like an alarm.</Text></View>
          <Toggle value={r.takeover} onChange={takeover => onChange({ ...r, takeover })} label="Full-screen takeover" /></View>
      </Group>
      {r.takeover && (
        <>
          <Label>Permissions</Label>
          <Group>
            <Perm label="Display over other apps" ok={perm.overlay} onFix={Tally.openOverlaySettings} />
            <Perm label="Full-screen alerts" ok={perm.full} onFix={Tally.openFullScreenSettings} last />
          </Group>
          <Text style={[s.note, { marginTop: 8 }]}>Without “display over other apps”, Android only shows a heads-up notification while you’re using another app. On the lock screen it still takes over.</Text>
        </>
      )}
      <Btn kind="ghost" label="Preview the nightly screen" onPress={onPreview} style={{ marginTop: 18 }} />
    </ScrollView>
  );
}

function Stepper({ label, onMinus, onPlus, off }: { label: string; onMinus: () => void; onPlus: () => void; off?: boolean }) {
  const s = useStyles(mk);
  return (
    <View style={{ alignItems: 'center', gap: 6 }} pointerEvents={off ? 'none' : 'auto'}>
      <Cap>{label}</Cap>
      <View style={{ flexDirection: 'row', gap: 8 }}>
        <IconBtn icon={Minus} size={48} label={`${label} down`} onPress={onMinus} />
        <IconBtn icon={Plus} size={48} label={`${label} up`} onPress={onPlus} />
      </View>
    </View>
  );
}

function Perm({ label, ok, onFix, last }: { label: string; ok: boolean; onFix: () => void; last?: boolean }) {
  const s = useStyles(mk); const t = useTheme();
  return <View style={[s.row, last && s.rowLast]}><Text style={[s.rowLabel, { flex: 1 }]}>{label}</Text>{ok ? <Text style={[s.rowValue, { color: t.ok }]}>ALLOWED</Text> : <Btn size="md" label="Allow" onPress={onFix} />}</View>;
}

function AddRow({ label, onPress }: { label: string; onPress: () => void }) {
  const s = useStyles(mk); const t = useTheme();
  return <Pressable onPress={onPress} style={s.add} accessibilityRole="button" accessibilityLabel={label}><View style={[s.tile, { backgroundColor: t.accent + '26', borderColor: t.accent }]}><Plus size={19} color={t.accent} /></View><Text style={[s.rowLabel, { color: t.accent }]}>{label}</Text></Pressable>;
}

function Categories() {
  const s = useStyles(mk); const t = useTheme();
  const { config, setConfig } = useConfig();
  const [edit, setEdit] = useState<Cat | 'new' | null>(null);
  const names = config.tags.map(x => x.label.toLowerCase());
  const sectionsOf = (id: string) => config.sections.filter(x => x.tags.includes(id)).map(x => x.name).join(', ') || 'No section';
  // Deleting a section's Other leaves that section without one (the grid then shows no default for it).
  const remove = (id: string) => setConfig({ ...config, tags: config.tags.filter(x => x.id !== id), sections: config.sections.map(x => ({ ...x, tags: x.tags.filter(i => i !== id), other: x.other === id ? null : x.other })) });
  if (edit) return (
    <ScrollView keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 16 }}>
      <CategoryForm initial={edit === 'new' ? undefined : edit} submit={edit === 'new' ? 'Create' : 'Save'} existing={names} onCancel={() => setEdit(null)}
        onSubmit={c => { setConfig({ ...config, tags: edit === 'new' ? [...config.tags, c] : config.tags.map(x => (x.id === c.id ? c : x)) }); setEdit(null); }}
        onDelete={edit === 'new' ? undefined : () => { remove(edit.id); setEdit(null); }} />
    </ScrollView>
  );
  return (
    <DragList items={config.tags} keyOf={c => c.id} rowHeight={64} onReorder={tags => setConfig({ ...config, tags })}
      header={<AddRow label="New category" onPress={() => setEdit('new')} />}
      renderItem={(c, grip, dragging) => { const I = ICONS[c.icon] ?? ICONS.dots; return (
        <View style={s.dragWrap}>
          <View style={[s.dragRow, dragging && { borderColor: t.accent }]}>
            {grip}
            <Pressable onPress={() => setEdit(c)} style={s.dragBody} accessibilityRole="button" accessibilityLabel={`Edit ${c.label}`}>
              <View style={[s.catDot, { backgroundColor: c.color + '26' }]}><I size={18} color={c.color} /></View>
              <View style={{ flex: 1 }}><Text style={s.rowLabel} numberOfLines={1}>{c.label}</Text><Text style={s.sub} numberOfLines={1}>{sectionsOf(c.id)}</Text></View>
              <ChevronRight size={18} color={t.faint} />
            </Pressable>
          </View>
        </View>); }} />
  );
}

function Sections() {
  const s = useStyles(mk); const t = useTheme();
  const { config, setConfig } = useConfig();
  const [edit, setEdit] = useState<Section | 'new' | null>(null);
  const [name, setName] = useState('');
  const [picked, setPicked] = useState<string[]>([]);
  const [sure, setSure] = useState(false);
  const open = (x: Section | 'new') => { setEdit(x); setName(x === 'new' ? '' : x.name); setPicked(x === 'new' ? [] : x.tags); setSure(false); };
  const save = () => {
    const clean = name.trim();
    if (edit === 'new' || !edit) {
      // A new section gets its own “Other · name” category straight away.
      const sec: Section = { id: 's_' + Date.now(), name: clean, tags: picked };
      const next = withOthers(config.tags, [...config.sections, sec]);
      setConfig({ ...config, tags: next.tags, sections: next.sections });
    } else {
      const was = config.tags.find(c => c.id === edit.other);
      // Keep a generated “Other · old name” label in step with the section's new name. A category the user named themselves is left alone.
      const rename = !!was && was.label === otherLabel(edit.name) && clean !== edit.name;
      const sec: Section = { ...edit, name: clean, tags: edit.other && !picked.includes(edit.other) ? [...picked, edit.other] : picked };
      setConfig({ ...config, tags: rename ? config.tags.map(c => (c.id === was!.id ? { ...c, label: otherLabel(clean) } : c)) : config.tags, sections: config.sections.map(x => (x.id === sec.id ? sec : x)) });
    }
    setEdit(null);
  };
  const del = () => {
    if (!sure) return setSure(true);
    if (!edit || edit === 'new') return;
    // The section's generated Other goes with it, unless another section also lists it.
    const o = config.tags.find(c => c.id === edit.other);
    const orphan = !!o && o.label.startsWith('Other · ') && !config.sections.some(x => x.id !== edit.id && x.tags.includes(o.id));
    setConfig({ ...config, sections: config.sections.filter(x => x.id !== edit.id), tags: orphan ? config.tags.filter(c => c.id !== o!.id) : config.tags });
    setEdit(null);
  };
  if (edit) return (
    <ScrollView keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 30 }}>
      <Text style={s.note}>Pick which categories live in this section. A category can be in several sections, and unsectioned ones show under “More”.</Text>
      <TextInput value={name} onChangeText={setName} placeholder="Section name (e.g. Weekend)" placeholderTextColor={t.faint} maxLength={20} style={s.input} accessibilityLabel="Section name" />
      <View style={s.pills}>
        {config.tags.map(c => {
          const locked = edit !== 'new' && edit.other === c.id;
          const on = locked || picked.includes(c.id);
          return <Chip key={c.id} label={c.label} on={on} color={c.color} a11y={locked ? `${c.label}, this section's default, always included` : c.label} onPress={() => { if (!locked) setPicked(on ? picked.filter(i => i !== c.id) : [...picked, c.id]); }} />;
        })}
      </View>
      <Btn label="Save section" disabled={!name.trim()} onPress={save} />
      {edit !== 'new' && <Btn kind="danger" size="md" label={sure ? 'Tap again to delete. Categories are kept.' : 'Delete section'} onPress={del} style={{ marginTop: 12 }} />}
      <Btn kind="ghost" size="md" label="Cancel" onPress={() => setEdit(null)} style={{ marginTop: 8 }} />
    </ScrollView>
  );
  return (
    <DragList items={config.sections} keyOf={x => x.id} rowHeight={64} onReorder={sections => setConfig({ ...config, sections })}
      header={<AddRow label="New section" onPress={() => open('new')} />}
      renderItem={(x, grip, dragging) => (
        <View style={s.dragWrap}>
          <View style={[s.dragRow, dragging && { borderColor: t.accent }]}>
            {grip}
            <Pressable onPress={() => open(x)} style={s.dragBody} accessibilityRole="button" accessibilityLabel={`Edit ${x.name}, ${x.tags.length} categories`}>
              <Text style={[s.rowLabel, { flex: 1 }]} numberOfLines={1}>{x.name}</Text>
              <Text style={s.rowValue}>{x.tags.length}</Text>
              <ChevronRight size={18} color={t.faint} />
            </Pressable>
          </View>
        </View>)} />
  );
}

function Groups() {
  const s = useStyles(mk); const t = useTheme();
  const { config, setConfig, addGroup } = useConfig();
  const [draft, setDraft] = useState('');
  const add = () => { const n = draft.trim(); if (n) addGroup(n); setDraft(''); };
  return (
    <DragList items={config.groups} keyOf={g => g} rowHeight={60} onReorder={groups => setConfig({ ...config, groups })}
      header={
        <View style={{ flexDirection: 'row', gap: 8, marginBottom: 12, alignItems: 'center' }}>
          <TextInput value={draft} onChangeText={setDraft} onSubmitEditing={add} placeholder="New group (e.g. Flatmates)" placeholderTextColor={t.faint} maxLength={24} style={[s.input, { flex: 1 }]} accessibilityLabel="New group name" />
          <IconBtn icon={Plus} label="Add group" onPress={add} filled />
        </View>}
      renderItem={(g, grip, dragging) => (
        <View style={s.dragWrap}>
          <View style={[s.dragRow, dragging && { borderColor: t.accent }]}>
            {grip}
            <View style={s.dragBody}>
              <Text style={[s.rowLabel, { flex: 1 }]} numberOfLines={1}>{g}</Text>
              <IconBtn icon={X} size={44} label={`Delete ${g}`} onPress={() => setConfig({ ...config, groups: config.groups.filter(x => x !== g) })} />
            </View>
          </View>
        </View>)} />
  );
}

function Budgets() {
  const s = useStyles(mk); const t = useTheme();
  const { config, setConfig } = useConfig();
  const [kind, setKind] = useState<'cat' | 'sec'>('sec');
  const set = (id: string, v: string) => {
    const n = Math.round(Number(v.replace(/[^0-9]/g, '')));
    const key = kind === 'cat' ? 'budgets' : 'sectionBudgets';
    const b = { ...config[key] }; if (n > 0) b[id] = n; else delete b[id];
    setConfig({ ...config, [key]: b });
  };
  const rows = kind === 'cat'
    ? config.tags.map(c => ({ id: c.id, label: c.label, color: c.color, icon: ICONS[c.icon] ?? ICONS.dots, limit: config.budgets[c.id], sub: '' }))
    : config.sections.map(x => ({ id: x.id, label: x.name, color: t.accent, icon: Layers, limit: config.sectionBudgets[x.id], sub: `${x.tags.length} categories` }));
  return (
    <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 40 }} keyboardShouldPersistTaps="handled">
      <Seg options={[{ id: 'sec' as const, label: 'Sections' }, { id: 'cat' as const, label: 'Categories' }]} value={kind} onChange={setKind} style={{ marginBottom: 12 }} />
      <Text style={s.note}>{kind === 'sec' ? 'A monthly limit for everything tagged under a section. ' : 'A monthly limit for one category. '}Tally shows a quick warning when a payment takes it past 80%, and again once it is over.</Text>
      <Group>
        {rows.map((c, i) => {
          const I = c.icon;
          return (
            <View key={kind + c.id} style={[s.row, i === rows.length - 1 && s.rowLast]}>
              <View style={[s.tile, { backgroundColor: c.color + '26' }]}><I size={18} color={c.color} /></View>
              <View style={{ flex: 1 }}><Text style={s.rowLabel} numberOfLines={1}>{c.label}</Text>{!!c.sub && <Text style={s.sub}>{c.sub}</Text>}</View>
              <Text style={s.rowValue}>₹</Text>
              <TextInput defaultValue={c.limit ? String(c.limit) : ''} onEndEditing={e => set(c.id, e.nativeEvent.text)} keyboardType="number-pad" placeholder="No limit" placeholderTextColor={t.faint} accessibilityLabel={`Monthly limit for ${c.label}`} style={[s.input, { width: 108, textAlign: 'right', fontFamily: mono }]} />
            </View>
          );
        })}
      </Group>
    </ScrollView>
  );
}

const mk = (t: Theme) => StyleSheet.create({
  wrap: { flex: 1, backgroundColor: t.bg },
  group: { marginTop: 22, marginBottom: 2 },
  card: { borderTopWidth: 1.5, borderBottomWidth: 1.5, borderColor: t.line2 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 58, paddingVertical: 8, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: t.line2 },
  rowLast: { borderBottomWidth: 0 },
  tile: { width: 36, height: 36, borderRadius: 4, borderWidth: 1, borderColor: t.line2, alignItems: 'center', justifyContent: 'center' },
  rowLabel: { color: t.text, fontSize: 15.5, fontWeight: '600' },
  rowValue: { color: t.dim, fontSize: 13.5, fontWeight: '600', fontFamily: mono },
  sub: { color: t.dim, fontSize: 12.5, marginTop: 2, lineHeight: 17 },
  note: { color: t.dim, fontSize: 13.5, lineHeight: 19, marginBottom: 12, marginHorizontal: 16 },
  err: { color: t.danger },
  foot: { color: t.faint, textAlign: 'center', fontSize: 12, marginTop: 22, fontFamily: mono, letterSpacing: 1 },
  aboutName: { color: t.text, fontFamily: mono, fontWeight: '700', fontSize: 22, letterSpacing: 4 },
  tog: { width: 52, height: 30, borderRadius: 4, borderWidth: 1.5, borderColor: t.line2, justifyContent: 'center', padding: 3 },
  togOn: { backgroundColor: t.btn, borderColor: t.btn },
  knob: { width: 20, height: 20, borderRadius: 2, backgroundColor: t.dim },
  knobOn: { backgroundColor: t.onBtn, alignSelf: 'flex-end' },
  themes: { flexDirection: 'row', gap: 10, paddingHorizontal: 16 },
  themeWrap: { flex: 1, gap: 8 },
  themeBox: { height: 110, borderRadius: 6, overflow: 'hidden', borderWidth: 2, borderColor: t.line2 },
  themeName: { flexDirection: 'row', gap: 6, justifyContent: 'center', alignItems: 'center', minHeight: 32 },
  themeText: { color: t.dim, fontFamily: mono, fontWeight: '700', fontSize: 13, letterSpacing: 1.2, textTransform: 'uppercase' },
  timeCard: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', padding: 16, borderRadius: 6, marginBottom: 14, borderWidth: 1.5, borderColor: t.line2 },
  time: { color: t.text, fontSize: 34, fontWeight: '700', letterSpacing: -1, fontFamily: mono },
  add: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 52, marginBottom: 8 },
  dragWrap: { flex: 1, paddingVertical: 4 },
  dragRow: { flex: 1, flexDirection: 'row', alignItems: 'center', borderRadius: 6, backgroundColor: t.card, borderWidth: 1.5, borderColor: t.line2, paddingLeft: 2 },
  dragBody: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 12, paddingRight: 8, height: '100%' },
  catDot: { width: 36, height: 36, borderRadius: 4, alignItems: 'center', justifyContent: 'center' },
  input: { minHeight: 48, borderRadius: 6, borderWidth: 1.5, borderColor: t.line2, color: t.text, paddingHorizontal: 12, fontSize: 16, fontWeight: '600' },
  pills: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginVertical: 14 },
});
