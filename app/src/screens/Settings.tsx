import React, { useEffect, useState } from 'react';
import { BackHandler, Linking, Pressable, ScrollView, StyleSheet, Switch, Text, TextInput, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Archive, Check, Palette, RotateCcw, Smartphone, BarChart3, Bell, ChevronLeft, ChevronRight, FileSpreadsheet, Layers, LayoutGrid, BookOpen, Info, Lock as LockIcon, Repeat, SquareArrowOutUpRight, Minus, Moon, PiggyBank, Plus, Sparkles, Sun, Tally4, Users, Wallet, X } from 'lucide-react-native';
import * as Tally from '../../modules/tally-capture/src';
import type { Account } from '../../modules/tally-capture/src';
import * as LocalAuth from 'expo-local-authentication';
import { authenticate } from './Lock';
import { AccountRow } from '../components/AccountRow';
import { TagGrid } from '../components/TagGrid';
import { CategoryForm } from '../components/CategoryForm';
import { DragList } from '../components/DragList';
import { ICONS, tagIn, useConfig, type Cat, type Review, type Section } from '../config';
import { APP_VERSION, GITHUB_URL } from '../about';
import { mono, useStyles, useTheme, type Theme, type ThemePref } from '../theme';

type Page = 'recurring' | 'about' | 'guide' | 'home' | 'nightly' | 'cats' | 'sections' | 'groups' | 'budgets' | 'theme' | 'apps';
type Props = {
  onClose: () => void; onAccounts: () => void; onReview: (r: Review) => void; onPreview: () => void;
  accounts: Account[]; onExport: (kind: 'csv' | 'backup') => string; onIntro: () => void; onInsights: () => void; onRestore: () => Promise<string>;
};

export const fmtTime = (h: number, m: number) => `${h % 12 || 12}:${String(m).padStart(2, '0')} ${h < 12 ? 'am' : 'pm'}`;

/** Everything configurable lives here. */
export function Settings({ accounts, onClose, onAccounts, onReview, onPreview, onExport, onIntro, onInsights, onRestore }: Props) {
  const s = useStyles(mk);
  const t = useTheme();
  const { config, setConfig } = useConfig();
  const [page, setPage] = useState<Page>('home');
  const [msg, setMsg] = useState('');
  const run = (kind: 'csv' | 'backup') => { try { setMsg(`Saved to Downloads: ${onExport(kind)}`); } catch (e: any) { setMsg(`Export failed: ${e?.message ?? 'unknown error'}`); } };
  const [sure, setSure] = useState(false);
  const restoreTap = async () => {
    if (!sure) { setSure(true); setMsg('Restore replaces all payments, accounts and categories on this phone with the backup file.'); return; }
    setSure(false);
    try { const m = await onRestore(); setMsg(m || 'Restore cancelled'); } catch (e: any) { setMsg(`Restore failed: ${e?.message ?? 'unknown error'}`); }
  };
  const r = config.review;
  useEffect(() => {
    if (page === 'home') return;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => { setPage('home'); return true; });
    return () => sub.remove();
  }, [page]);
  const title = { home: 'Settings', nightly: 'Nightly check', cats: 'Categories', sections: 'Sections', groups: 'Split groups', budgets: 'Monthly budgets', recurring: 'Recurring payments', guide: 'Setup guide', about: 'About', theme: 'Theme', apps: 'Payment apps' }[page];
  const hint = { home: '', nightly: '', cats: 'Hold the grip and drag to reorder. This is the order in the tagging grid.', sections: 'Drag to reorder the chips above the grid. Tap to edit.', groups: 'Drag to reorder. Shown when you mark a payment as a group bill.', budgets: '', recurring: 'These post themselves on their day each month, the next time you open Tally.', guide: '', about: '', theme: '', apps: 'Found the way web checkouts do it: every app on this phone that can handle a UPI payment. Tally watches their notifications.' }[page];
  return (
    <View style={s.wrap}>
      <View style={s.top}>
        <Pressable onPress={() => (page === 'home' ? onClose() : setPage('home'))} hitSlop={12} accessibilityLabel="Back" style={s.backBtn}><ChevronLeft size={22} color={t.text} /></Pressable>
        <Text style={s.h1}>{title}</Text>
        {page === 'home' && <Pressable onPress={onIntro} hitSlop={10} accessibilityLabel="Replay intro"><View style={s.logo}><Tally4 size={22} color={t.onAccent} strokeWidth={2.4} /></View></Pressable>}
      </View>
      {!!hint && <Text style={s.note}>{hint}</Text>}
      {page === 'home' && (
        <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 30 }}>
          <Label>REMINDERS</Label>
          <Group>
            <Row icon={Bell} c="#fbbf24" label="Nightly check" value={r.on ? `On · ${fmtTime(r.hour, r.minute)}` : 'Off'} onPress={() => setPage('nightly')} />
          </Group>
          <Label>ORGANISE</Label>
          <Group>
            <Row icon={LayoutGrid} c="#34d399" label="Categories" value={`${config.tags.length}`} onPress={() => setPage('cats')} />
            <Row icon={Layers} c="#a78bfa" label="Sections" value={`${config.sections.length}`} onPress={() => setPage('sections')} />
            <Row icon={Users} c="#f472b6" label="Split groups" value={`${config.groups.length}`} onPress={() => setPage('groups')} last />
          </Group>
          <Label>MONEY</Label>
          <Group>
            <Row icon={Wallet} c="#60a5fa" label="Accounts and balances" onPress={onAccounts} />
            <Row icon={Repeat} c="" label="Recurring payments" value={`${config.recurring.length || 'None'}`} onPress={() => setPage('recurring')} />
            <Row icon={PiggyBank} c="#34d399" label="Monthly budgets" value={`${Object.values(config.budgets).filter(v => v > 0).length || 'None'}`} onPress={() => setPage('budgets')} />
            <Row icon={BarChart3} c="#fb923c" label="Insights" onPress={onInsights} />
            <Row icon={Smartphone} c="#818cf8" label="Payment apps" onPress={() => setPage('apps')} last />
          </Group>
          <Label>DATA</Label>
          <Group>
            <Row icon={FileSpreadsheet} c="#2dd4bf" label="Export transactions" value="CSV" onPress={() => run('csv')} />
            <Row icon={Archive} c="#818cf8" label="Full backup" value="JSON" onPress={() => run('backup')} />
            <Row icon={RotateCcw} c="#f472b6" label={sure ? 'Tap again to replace everything' : 'Restore from backup'} onPress={restoreTap} last />
          </Group>
          {!!msg && <Text style={[s.note, { marginTop: 8 }, /failed/.test(msg) && { color: t.danger }]}>{msg}</Text>}
          <Label>PRIVACY</Label>
          <Group>
            <View style={s.row}>
              <View style={s.tile}><LockIcon size={18} color={t.mid} strokeWidth={2} /></View>
              <View style={{ flex: 1 }}><Text style={s.rowLabel}>App lock</Text><Text style={s.sub}>Fingerprint, face or phone PIN to open Tally</Text></View>
              <Switch value={config.lock} onValueChange={async on => {
                if (on) {
                  if ((await LocalAuth.getEnrolledLevelAsync().catch(() => 0)) === 0) { setMsg('Set a screen lock on this phone first'); return; }
                  if (!(await authenticate('Turn on app lock'))) return;
                }
                setConfig({ ...config, lock: on });
              }} trackColor={{ false: t.fill2, true: t.accent }} thumbColor="#fff" />
            </View>
          </Group>
          <Label>APPEARANCE</Label>
          <Group>
            <Row icon={Palette} c="#f59e0b" label="Theme" value={config.theme === 'auto' ? 'Auto' : config.theme === 'dark' ? 'Dark' : 'Light'} onPress={() => setPage('theme')} last />
          </Group>
          <Label>ABOUT</Label>
          <Group>
            <Row icon={BookOpen} c="" label="Setup guide" onPress={() => setPage('guide')} />
            <Row icon={Sparkles} c="" label="Replay intro" onPress={onIntro} />
            <Row icon={Info} c="" label="About Tally" onPress={() => setPage('about')} last />
          </Group>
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

const Label = ({ children }: { children: string }) => { const s = useStyles(mk); return <Text style={s.group}>{children}</Text>; };
const Group = ({ children }: { children: React.ReactNode }) => { const s = useStyles(mk); return <View style={s.card}>{children}</View>; };

function Row({ icon: I, c, label, value, onPress, last }: { icon: any; c: string; label: string; value?: string; onPress: () => void; last?: boolean }) {
  const s = useStyles(mk); const t = useTheme();
  return (
    <Pressable onPress={onPress} style={[s.row, !last && s.rowLine]} accessibilityRole="button" android_ripple={{ color: t.fill }}>
      <View style={s.tile}><I size={18} color={t.mid} strokeWidth={2} /></View>
      <Text style={s.rowLabel}>{label}</Text>
      {!!value && <Text style={s.rowValue}>{value}</Text>}
      <ChevronRight size={18} color={t.faint} />
    </Pressable>
  );
}

function ThemeTile({ k, on, onPress }: { k: ThemePref; on: boolean; onPress: () => void }) {
  const s = useStyles(mk); const t = useTheme();
  const dark = { bg: '#0b0b0f', card: '#1d1d27', line: '#ffffff22' };
  const light = { bg: '#f3f4f8', card: '#ffffff', line: '#00000014' };
  const Mini = ({ p, style }: { p: typeof dark; style?: object }) => (
    <View style={[{ flex: 1, backgroundColor: p.bg, padding: 8, gap: 5, justifyContent: 'center' }, style]}>
      <View style={{ height: 8, width: '60%', borderRadius: 4, backgroundColor: p === dark ? '#fff' : '#111', opacity: 0.85 }} />
      <View style={{ height: 22, borderRadius: 7, backgroundColor: p.card, borderWidth: 1, borderColor: p.line }} />
      <View style={{ height: 6, width: '40%', borderRadius: 3, backgroundColor: '#34d399' }} />
    </View>
  );
  const Icon = k === 'dark' ? Moon : k === 'light' ? Sun : Sparkles;
  return (
    <Pressable onPress={onPress} style={s.themeWrap} accessibilityRole="radio" accessibilityState={{ selected: on }} accessibilityLabel={`${k} theme`}>
      <View style={[s.themeBox, on && { borderColor: t.accent }]}>
        {k === 'auto' ? <View style={{ flex: 1, flexDirection: 'row' }}><Mini p={light} /><Mini p={dark} /></View> : <Mini p={k === 'dark' ? dark : light} />}
      </View>
      <View style={s.themeName}><Icon size={14} color={on ? t.accent : t.dim} /><Text style={[s.themeText, on && { color: t.text }]}>{k === 'auto' ? 'Auto' : k === 'dark' ? 'Dark' : 'Light'}</Text></View>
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
  const ok = name.trim() && amt > 0 && tag && acct;
  const add = () => {
    if (!ok) return;
    setConfig({ ...config, recurring: [...config.recurring, { id: String(Date.now()), name: name.trim(), amount: amt, tag: tag!, account: acct, day: d, last: '' }] });
    setName(''); setAmount(''); setTag(null);
  };
  const input = { height: 44, borderRadius: 12, paddingHorizontal: 12, backgroundColor: t.fill, color: t.text, fontSize: 15, fontWeight: '600' as const };
  return (
    <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 40 }} keyboardShouldPersistTaps="handled">
      {config.recurring.length > 0 && (
        <Group>
          {config.recurring.map((r, i) => (
            <View key={r.id} style={[s.row, i < config.recurring.length - 1 && s.rowLine]}>
              <View style={{ flex: 1 }}><Text style={s.rowLabel}>{r.name}</Text><Text style={s.sub}>₹{r.amount} · day {r.day} · {tagIn(config, r.tag)?.label ?? r.tag}</Text></View>
              <Pressable hitSlop={10} onPress={() => setConfig({ ...config, recurring: config.recurring.filter(x => x.id !== r.id) })} accessibilityLabel={`Delete ${r.name}`}><X size={18} color={t.dim} /></Pressable>
            </View>
          ))}
        </Group>
      )}
      <Label>NEW</Label>
      <Group>
        <View style={{ padding: 14, gap: 10 }}>
          <TextInput value={name} onChangeText={setName} placeholder="Name (e.g. Rent, Home loan EMI)" placeholderTextColor={t.faint} maxLength={30} style={input} />
          <View style={{ flexDirection: 'row', gap: 10 }}>
            <TextInput value={amount} onChangeText={v => setAmount(v.replace(/[^0-9.]/g, ''))} keyboardType="decimal-pad" placeholder="Amount ₹" placeholderTextColor={t.faint} style={[input, { flex: 1 }]} />
            <TextInput value={day} onChangeText={v => setDay(v.replace(/[^0-9]/g, ''))} keyboardType="number-pad" placeholder="Day" placeholderTextColor={t.faint} maxLength={2} style={[input, { width: 80 }]} accessibilityLabel="Day of month" />
          </View>
          <AccountRow accounts={accounts} value={acct} onChange={setAcct} />
          <TagGrid compact maxHeight={220} selected={tag ?? undefined} onPick={setTag} />
          <Pressable onPress={add} disabled={!ok} style={{ height: 46, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: ok ? t.accent : t.fill }}>
            <Text style={{ color: ok ? t.onAccent : t.faint, fontWeight: '800', fontSize: 15 }}>Add recurring payment</Text>
          </Pressable>
        </View>
      </Group>
    </ScrollView>
  );
}

function Guide() {
  const s = useStyles(mk); const t = useTheme();
  return (
    <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 40 }}>
      <Group>
        {GUIDE.map((g, i) => (
          <View key={g.title} style={[{ padding: 16 }, i < GUIDE.length - 1 && s.rowLine]}>
            <View style={{ flexDirection: 'row', gap: 12 }}>
              <Text style={[s.rowValue, { fontFamily: 'monospace', width: 22 }]}>{i + 1}</Text>
              <View style={{ flex: 1 }}>
                <Text style={s.rowLabel}>{g.title}</Text>
                <Text style={[s.sub, { fontSize: 13.5, lineHeight: 20, marginTop: 4 }]}>{g.body}</Text>
                {g.action && (
                  <Pressable onPress={() => (g.action === 'access' ? Tally.openAccessSettings() : Tally.openAppInfo())} style={{ alignSelf: 'flex-start', marginTop: 10, paddingHorizontal: 14, paddingVertical: 8, borderRadius: 10, backgroundColor: t.fill2 }}>
                    <Text style={{ color: t.text, fontWeight: '700', fontSize: 13 }}>{g.action === 'access' ? 'Open notification access' : 'Open App info'}</Text>
                  </Pressable>
                )}
              </View>
            </View>
          </View>
        ))}
      </Group>
    </ScrollView>
  );
}

function About() {
  const s = useStyles(mk); const t = useTheme();
  const facts = ['Works fully offline. This build has no internet permission.', 'Everything is stored in the app on this phone only. No account, no cloud, no analytics, no backup to Google.', 'Only amount, merchant, app and time are saved from a notification. The text itself is thrown away.', 'Files leave the phone only when you export them.'];
  return (
    <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 40 }}>
      <View style={{ alignItems: 'center', paddingVertical: 24 }}>
        <View style={[s.logo, { width: 72, height: 72, borderRadius: 20 }]}><Tally4 size={38} color={t.onAccent} strokeWidth={2.4} /></View>
        <Text style={[s.h1, { flex: 0, marginTop: 14 }]}>Tally</Text>
        <Text style={s.sub}>Version {APP_VERSION} · tag every payment</Text>
      </View>
      <Label>PRIVACY</Label>
      <Group>
        {facts.map((f, i) => <View key={f} style={[{ padding: 16 }, i < facts.length - 1 && s.rowLine]}><Text style={[s.sub, { fontSize: 14, lineHeight: 20, marginTop: 0, color: t.mid }]}>{f}</Text></View>)}
      </Group>
      {!!GITHUB_URL && (<><Label>MADE BY</Label><Group><Row icon={SquareArrowOutUpRight} c="" label="GitHub profile" onPress={() => Linking.openURL(GITHUB_URL)} last /></Group></>)}
    </ScrollView>
  );
}

function Apps() {
  const s = useStyles(mk); const t = useTheme();
  const [apps] = useState(() => { try { return Tally.installedUpi(); } catch { return []; } });
  const want = ['GPay', 'PhonePe', 'Paytm', 'BHIM', 'CRED', 'super.money'];
  return (
    <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 30 }}>
      <Label>ON THIS PHONE</Label>
      <Group>
        {apps.length === 0 && <Text style={[s.sub, { padding: 16 }]}>No UPI apps found.</Text>}
        {apps.map((a, i) => (
          <View key={a.pkg} style={[s.row, i < apps.length - 1 && s.rowLine]}>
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
    <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 30 }}>
      <Text style={s.note}>Every night at this time Tally opens a full-screen check: tag anything left, add cash you spent, then mark the day done.</Text>
      <LinearGradient colors={t.hero} style={[s.timeCard, !r.on && { opacity: 0.5 }]}>
        <Stepper label="Hour" onMinus={() => step(-1, 0)} onPlus={() => step(1, 0)} off={!r.on} />
        <Text style={s.time}>{fmtTime(r.hour, r.minute)}</Text>
        <Stepper label="Minute" onMinus={() => step(0, -5)} onPlus={() => step(0, 5)} off={!r.on} />
      </LinearGradient>
      <Group>
        <View style={[s.row, s.rowLine]}><View style={[s.tile, { backgroundColor: '#fbbf2426' }]}><Bell size={19} color="#fbbf24" /></View><Text style={s.rowLabel}>Nightly check</Text><Switch value={r.on} onValueChange={on => onChange({ ...r, on })} trackColor={{ true: t.accent, false: t.fill2 }} thumbColor="#fff" /></View>
        <View style={s.row}><View style={s.tile}><Moon size={18} color={t.mid} /></View>
          <View style={{ flex: 1 }}><Text style={s.rowLabel}>Full-screen takeover</Text><Text style={s.sub}>Opens over everything, even the lock screen, like an alarm.</Text></View>
          <Switch value={r.takeover} onValueChange={takeover => onChange({ ...r, takeover })} trackColor={{ true: t.accent, false: t.fill2 }} thumbColor="#fff" /></View>
      </Group>
      {r.takeover && (
        <>
          <Label>PERMISSIONS</Label>
          <Group>
            <Perm label="Display over other apps" ok={perm.overlay} onFix={Tally.openOverlaySettings} />
            <Perm label="Full-screen alerts" ok={perm.full} onFix={Tally.openFullScreenSettings} last />
          </Group>
          <Text style={[s.note, { marginTop: 8 }]}>Without “display over other apps”, Android only shows a heads-up notification while you’re using another app. On the lock screen it still takes over.</Text>
        </>
      )}
      <Pressable onPress={onPreview} style={s.cta}><Text style={s.ctaText}>Preview the nightly screen</Text></Pressable>
    </ScrollView>
  );
}

function Stepper({ label, onMinus, onPlus, off }: { label: string; onMinus: () => void; onPlus: () => void; off?: boolean }) {
  const s = useStyles(mk); const t = useTheme();
  return (
    <View style={{ alignItems: 'center', gap: 6 }} pointerEvents={off ? 'none' : 'auto'}>
      <Text style={s.sub}>{label}</Text>
      <View style={{ flexDirection: 'row', gap: 8 }}>
        <Pressable onPress={onMinus} style={s.step} accessibilityLabel={`${label} down`}><Minus size={20} color={t.text} /></Pressable>
        <Pressable onPress={onPlus} style={s.step} accessibilityLabel={`${label} up`}><Plus size={20} color={t.text} /></Pressable>
      </View>
    </View>
  );
}

function Perm({ label, ok, onFix, last }: { label: string; ok: boolean; onFix: () => void; last?: boolean }) {
  const s = useStyles(mk); const t = useTheme();
  return <View style={[s.row, !last && s.rowLine]}><Text style={s.rowLabel}>{label}</Text><View style={{ flex: 1 }} />{ok ? <Text style={[s.rowValue, { color: t.accent }]}>Allowed</Text> : <Pressable onPress={onFix} style={s.fix}><Text style={s.fixText}>Allow</Text></Pressable>}</View>;
}

function AddRow({ label, onPress }: { label: string; onPress: () => void }) {
  const s = useStyles(mk); const t = useTheme();
  return <Pressable onPress={onPress} style={s.add}><View style={[s.tile, { backgroundColor: t.accent + '26' }]}><Plus size={19} color={t.accent} /></View><Text style={[s.rowLabel, { color: t.accent }]}>{label}</Text></Pressable>;
}

function Categories() {
  const s = useStyles(mk); const t = useTheme();
  const { config, setConfig } = useConfig();
  const [edit, setEdit] = useState<Cat | 'new' | null>(null);
  const names = config.tags.map(x => x.label.toLowerCase());
  const sectionsOf = (id: string) => config.sections.filter(x => x.tags.includes(id)).map(x => x.name).join(', ') || 'No section';
  if (edit) return (
    <ScrollView keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
      <CategoryForm initial={edit === 'new' ? undefined : edit} submit={edit === 'new' ? 'Create' : 'Save'} existing={names} onCancel={() => setEdit(null)}
        onSubmit={c => { setConfig({ ...config, tags: edit === 'new' ? [...config.tags, c] : config.tags.map(x => (x.id === c.id ? c : x)) }); setEdit(null); }}
        onDelete={edit === 'new' ? undefined : () => { setConfig({ ...config, tags: config.tags.filter(x => x.id !== edit.id), sections: config.sections.map(x => ({ ...x, tags: x.tags.filter(i => i !== edit.id) })) }); setEdit(null); }} />
    </ScrollView>
  );
  return (
    <DragList items={config.tags} keyOf={c => c.id} rowHeight={64} onReorder={tags => setConfig({ ...config, tags })}
      header={<AddRow label="New category" onPress={() => setEdit('new')} />}
      renderItem={(c, grip, dragging) => { const I = ICONS[c.icon] ?? ICONS.dots; return (
        <View style={s.dragWrap}>
          <View style={[s.dragRow, dragging && { borderColor: t.accent }]}>
            {grip}
            <Pressable onPress={() => setEdit(c)} style={s.dragBody}>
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
    const sec: Section = edit === 'new' || !edit ? { id: 's_' + Date.now(), name: name.trim(), tags: picked } : { ...edit, name: name.trim(), tags: picked };
    setConfig({ ...config, sections: edit === 'new' ? [...config.sections, sec] : config.sections.map(x => (x.id === sec.id ? sec : x)) });
    setEdit(null);
  };
  if (edit) return (
    <ScrollView keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 30 }}>
      <Text style={s.note}>Pick which categories live in this section. A category can be in several sections, and unsectioned ones show under “More”.</Text>
      <TextInput value={name} onChangeText={setName} placeholder="Section name (e.g. Weekend)" placeholderTextColor={t.faint} maxLength={20} style={s.input} />
      <View style={s.pills}>
        {config.tags.map(c => { const on = picked.includes(c.id); return (
          <Pressable key={c.id} onPress={() => setPicked(on ? picked.filter(i => i !== c.id) : [...picked, c.id])} style={[s.pill, on && { backgroundColor: c.color, borderColor: c.color }]} accessibilityState={{ selected: on }}>
            <Text style={[s.pillText, on && { color: '#0b0b0f' }]}>{c.label}</Text>
          </Pressable>); })}
      </View>
      <Pressable disabled={!name.trim()} onPress={save} style={[s.cta, !name.trim() && { opacity: 0.35 }]}><Text style={s.ctaText}>Save section</Text></Pressable>
      {edit !== 'new' && <Pressable onPress={() => { if (!sure) return setSure(true); setConfig({ ...config, sections: config.sections.filter(x => x.id !== edit.id) }); setEdit(null); }} style={{ alignItems: 'center', padding: 16 }}><Text style={{ color: t.danger, fontWeight: '700' }}>{sure ? 'Tap again to delete. Categories are kept.' : 'Delete section'}</Text></Pressable>}
      <Pressable onPress={() => setEdit(null)} style={{ alignItems: 'center', padding: 8 }}><Text style={{ color: t.dim, fontWeight: '700' }}>Cancel</Text></Pressable>
    </ScrollView>
  );
  return (
    <DragList items={config.sections} keyOf={x => x.id} rowHeight={64} onReorder={sections => setConfig({ ...config, sections })}
      header={<AddRow label="New section" onPress={() => open('new')} />}
      renderItem={(x, grip, dragging) => (
        <View style={s.dragWrap}>
          <View style={[s.dragRow, dragging && { borderColor: t.accent }]}>
            {grip}
            <Pressable onPress={() => open(x)} style={s.dragBody}>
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
        <View style={{ flexDirection: 'row', gap: 8, marginBottom: 12 }}>
          <TextInput value={draft} onChangeText={setDraft} onSubmitEditing={add} placeholder="New group (e.g. Flatmates)" placeholderTextColor={t.faint} maxLength={24} style={[s.input, { flex: 1 }]} />
          <Pressable onPress={add} style={[s.step, { backgroundColor: t.accent }]} accessibilityLabel="Add group"><Plus size={20} color={t.onAccent} /></Pressable>
        </View>}
      renderItem={(g, grip, dragging) => (
        <View style={s.dragWrap}>
          <View style={[s.dragRow, dragging && { borderColor: t.accent }]}>
            {grip}
            <View style={s.dragBody}>
              <Text style={[s.rowLabel, { flex: 1 }]} numberOfLines={1}>{g}</Text>
              <Pressable hitSlop={10} onPress={() => setConfig({ ...config, groups: config.groups.filter(x => x !== g) })} accessibilityLabel={`Delete ${g}`}><X size={18} color={t.dim} /></Pressable>
            </View>
          </View>
        </View>)} />
  );
}

function Budgets() {
  const s = useStyles(mk); const t = useTheme();
  const { config, setConfig } = useConfig();
  const set = (id: string, v: string) => {
    const n = Math.round(Number(v.replace(/[^0-9]/g, '')));
    const b = { ...config.budgets }; if (n > 0) b[id] = n; else delete b[id];
    setConfig({ ...config, budgets: b });
  };
  return (
    <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 40 }} keyboardShouldPersistTaps="handled">
      <Text style={s.note}>Set a monthly limit for any category. Tally shows a quick warning when you tag a payment that takes it past 80%.</Text>
      <View style={s.card}>
        {config.tags.map((c, i) => {
          const I = ICONS[c.icon] ?? ICONS.dots;
          return (
            <View key={c.id} style={[s.row, i < config.tags.length - 1 && s.rowLine]}>
              <View style={[s.tile, { backgroundColor: c.color + '26' }]}><I size={18} color={c.color} /></View>
              <Text style={[s.rowLabel, { flex: 1 }]} numberOfLines={1}>{c.label}</Text>
              <Text style={s.rowValue}>₹</Text>
              <TextInput defaultValue={config.budgets[c.id] ? String(config.budgets[c.id]) : ''} onEndEditing={e => set(c.id, e.nativeEvent.text)} keyboardType="number-pad" placeholder="No limit" placeholderTextColor={t.faint} style={{ width: 96, height: 38, borderRadius: 10, paddingHorizontal: 10, backgroundColor: t.fill, color: t.text, fontSize: 15, fontWeight: '700', textAlign: 'right' }} />
            </View>
          );
        })}
      </View>
    </ScrollView>
  );
}

const mk = (t: Theme) => StyleSheet.create({
  wrap: { flex: 1, paddingHorizontal: 18, paddingBottom: 6 },
  top: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingTop: 12, paddingBottom: 14 },
  backBtn: { width: 40, height: 40, borderRadius: 8, backgroundColor: t.fill, alignItems: 'center', justifyContent: 'center' },
  h1: { flex: 1, color: t.text, fontSize: 24, fontFamily: mono, fontWeight: '700', letterSpacing: 1, textTransform: 'uppercase' },
  logo: { width: 40, height: 40, borderRadius: 8, backgroundColor: t.accent, alignItems: 'center', justifyContent: 'center' },
  group: { color: t.accent, fontSize: 11.5, fontFamily: mono, fontWeight: '700', letterSpacing: 2, marginTop: 26, marginBottom: 4, marginLeft: 2 },
  card: { borderTopWidth: 1, borderBottomWidth: 1, borderColor: t.line2, overflow: 'hidden' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 2, minHeight: 58, paddingVertical: 8 },
  rowLine: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: t.line2 },
  tile: { width: 34, height: 34, borderRadius: 6, borderWidth: 1, borderColor: t.line2, alignItems: 'center', justifyContent: 'center' },
  rowLabel: { color: t.text, fontSize: 15.5, fontWeight: '700' },
  rowValue: { color: t.dim, fontSize: 14, fontWeight: '600' },
  sub: { color: t.dim, fontSize: 12.5, marginTop: 2, lineHeight: 17 },
  note: { color: t.dim, fontSize: 13.5, lineHeight: 19, marginBottom: 12, marginHorizontal: 4 },
  foot: { color: t.faint, textAlign: 'center', fontSize: 12.5, marginTop: 26, fontWeight: '600' },
  themes: { flexDirection: 'row', gap: 10 },
  themeWrap: { flex: 1, gap: 8 },
  themeBox: { height: 92, borderRadius: 18, overflow: 'hidden', borderWidth: 2, borderColor: t.line },
  themeName: { flexDirection: 'row', gap: 6, justifyContent: 'center', alignItems: 'center' },
  themeText: { color: t.dim, fontWeight: '800', fontSize: 14 },
  timeCard: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', padding: 18, borderRadius: 8, marginBottom: 14, borderWidth: 1, borderColor: t.line },
  time: { color: t.text, fontSize: 36, fontWeight: '700', letterSpacing: -1, fontFamily: mono },
  step: { width: 44, height: 44, borderRadius: 22, backgroundColor: t.fill, alignItems: 'center', justifyContent: 'center' },
  fix: { backgroundColor: t.btn, borderRadius: 14, paddingHorizontal: 14, paddingVertical: 7 },
  fixText: { color: t.onBtn, fontWeight: '800', fontSize: 13 },
  cta: { height: 54, borderRadius: 10, backgroundColor: t.btn, alignItems: 'center', justifyContent: 'center', marginTop: 18 },
  ctaText: { color: t.onBtn, fontWeight: '800', fontSize: 15.5 },
  add: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 8, marginBottom: 8 },
  dragWrap: { flex: 1, paddingVertical: 4 },
  dragRow: { flex: 1, flexDirection: 'row', alignItems: 'center', borderRadius: 8, backgroundColor: t.card, borderWidth: 1.5, borderColor: t.line, paddingLeft: 2 },
  dragBody: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 12, paddingRight: 14, height: '100%' },
  catDot: { width: 36, height: 36, borderRadius: 8, alignItems: 'center', justifyContent: 'center' },
  input: { height: 48, borderRadius: 14, backgroundColor: t.fill, color: t.text, paddingHorizontal: 14, fontSize: 16, fontWeight: '700' },
  pills: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginVertical: 14 },
  pill: { paddingHorizontal: 12, height: 34, borderRadius: 17, borderWidth: 1.5, borderColor: t.line, backgroundColor: t.fill, justifyContent: 'center' },
  pillText: { color: t.mid, fontWeight: '700', fontSize: 13 },
});
