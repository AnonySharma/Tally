import React, { useEffect, useState } from 'react';
import { Image, Linking, Pressable, StyleSheet, View } from 'react-native';
import { Bell, Check, Code2, Minus, Moon, Plus, Repeat, ShieldCheck, Sparkles, Sun, X, SquareArrowOutUpRight, Layers, Bug, type LucideIcon } from 'lucide-react-native';
import * as Tally from '../../../modules/tally-capture/src';
import type { Account } from '../../../modules/tally-capture/src';
import { AccountRow } from '../../components/AccountRow';
import { TagGrid } from '../../components/TagGrid';
import { FormSheet, fmtTime, Label, Note, Page, Row, Toggle } from '../../components/SettingsKit';
import { ICONS, tagIn, useConfig, type Review } from '../../config';
import { lastPosted } from '../../recurring';
import { APP_VERSION, AUTHOR, GITHUB_URL, ISSUES_URL, PACKAGE_ID, REPO_URL } from '../../about';
import { mono, THEMES, useStyles, useTheme, type Theme, type ThemePref } from '../../theme';
import { Btn, Cap, IconBtn, Leader, Mark, Rule, Seg, Slip, Text, TextInput } from '../../ui';

/* ───────────── nightly ───────────── */
export function Nightly({ review: r, onChange, onPreview }: { review: Review; onChange: (r: Review) => void; onPreview: () => void }) {
  return (
    <Page footer={<Btn kind="ghost" label="Preview the nightly screen" onPress={onPreview} />}>
      <Slip><NightlyCard r={r} onChange={onChange} /></Slip>
    </Page>
  );
}

function NightlyCard({ r, onChange }: { r: Review; onChange: (r: Review) => void }) {
  const s = useStyles(mk); const t = useTheme();
  const [perm, setPerm] = useState({ overlay: Tally.canOverlay(), full: Tally.canFullScreen() });
  useEffect(() => { const i = setInterval(() => setPerm({ overlay: Tally.canOverlay(), full: Tally.canFullScreen() }), 1500); return () => clearInterval(i); }, []);
  const step = (dh: number, dm: number) => {
    const total = (((r.hour * 60 + r.minute + dh * 60 + dm) % 1440) + 1440) % 1440;
    onChange({ ...r, hour: Math.floor(total / 60), minute: total % 60 });
  };
  return (
    <View>
      <Row icon={Bell} label="Nightly check" sub="Every night: tag what is left, add cash you spent, mark the day done." right={<Toggle value={r.on} onChange={on => onChange({ ...r, on })} label="Nightly check" />} last />
      <Rule />
      <View style={[s.timeBox, !r.on && { opacity: 0.4 }]} pointerEvents={r.on ? 'auto' : 'none'} accessibilityLabel={`Check time ${fmtTime(r.hour, r.minute)}`}>
        <Text style={s.time}>{fmtTime(r.hour, r.minute)}</Text>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignSelf: 'stretch' }}>
          <Stepper label="Hour" onMinus={() => step(-1, 0)} onPlus={() => step(1, 0)} />
          <Stepper label="Minute" onMinus={() => step(0, -5)} onPlus={() => step(0, 5)} />
        </View>
      </View>
      <Rule />
      <Row icon={Moon} label="Full-screen takeover" sub="Opens over everything, even the lock screen, like an alarm." right={<Toggle value={r.takeover} onChange={takeover => onChange({ ...r, takeover })} label="Full-screen takeover" />} last />
      {r.takeover && (
        <View>
          <Label>Permissions</Label>
          <Perm label="Display over other apps" ok={perm.overlay} onFix={Tally.openOverlaySettings} />
          <Perm label="Full-screen alerts" ok={perm.full} onFix={Tally.openFullScreenSettings} last />
          <Text style={[s.sub, { marginTop: 10 }]}>Without “display over other apps”, Android only shows a heads-up notification while you are in another app. On the lock screen it still takes over.</Text>
        </View>
      )}
    </View>
  );
}

function Stepper({ label, onMinus, onPlus }: { label: string; onMinus: () => void; onPlus: () => void }) {
  return (
    <View style={{ alignItems: 'center', gap: 6 }}>
      <Cap>{label}</Cap>
      <View style={{ flexDirection: 'row', gap: 8 }}>
        <IconBtn icon={Minus} size={48} label={`${label} down`} onPress={onMinus} />
        <IconBtn icon={Plus} size={48} label={`${label} up`} onPress={onPlus} />
      </View>
    </View>
  );
}

function Perm({ label, ok, onFix, last }: { label: string; ok: boolean; onFix: () => void; last?: boolean }) {
  const t = useTheme();
  return <Row label={label} last={last} right={ok ? <Text style={{ color: t.ok, fontFamily: mono, fontWeight: '600', fontSize: 13 }}>ALLOWED</Text> : <Btn size="md" label="Allow" onPress={onFix} />} />;
}

/* ───────────── theme ───────────── */
const THEME_INFO: Record<ThemePref, { name: string; icon: LucideIcon; blurb: string }> = {
  dark: { name: 'Dark', icon: Moon, blurb: 'Ink desk, cream bills. Easy on the eyes at night.' },
  light: { name: 'Light', icon: Sun, blurb: 'Pale desk, white bills. Best in daylight.' },
  auto: { name: 'Auto', icon: Sparkles, blurb: 'Follows your phone: light by day, dark at night.' },
};

export function ThemePage() {
  const { config, setConfig } = useConfig();
  return (
    <Page>
      <Slip>
        {(['dark', 'light', 'auto'] as ThemePref[]).map((k, i) => (
          <View key={k}>
            <ThemeChoice k={k} on={config.theme === k} onPress={() => setConfig({ ...config, theme: k })} />
            {i < 2 && <Rule />}
          </View>
        ))}
      </Slip>
    </Page>
  );
}

function ThemeChoice({ k, on, onPress }: { k: ThemePref; on: boolean; onPress: () => void }) {
  const s = useStyles(mk); const t = useTheme();
  const info = THEME_INFO[k];
  const Mini = ({ p }: { p: Theme }) => (
    <View style={{ flex: 1, backgroundColor: p.bg, padding: 8, justifyContent: 'center' }}>
      <View style={{ backgroundColor: p.paper, padding: 6, gap: 4 }}>
        <View style={{ height: 5, width: '50%', backgroundColor: p.ink }} />
        <View style={{ height: 4, width: '85%', backgroundColor: p.ink2 }} />
        <View style={{ height: 4, width: '60%', backgroundColor: p.ink2 }} />
        <View style={{ height: 5, width: '30%', backgroundColor: p.accent }} />
      </View>
    </View>
  );
  return (
    <Pressable onPress={onPress} style={s.themeRow} accessibilityRole="radio" accessibilityState={{ selected: on }} accessibilityLabel={`${info.name} theme. ${info.blurb}`}>
      <View style={[s.themeBox, on && { borderColor: t.accent }]}>
        {k === 'auto' ? <View style={{ flex: 1, flexDirection: 'row' }}><Mini p={THEMES.light} /><Mini p={THEMES.dark} /></View> : <Mini p={THEMES[k]} />}
      </View>
      <View style={{ flex: 1 }}>
        <Text style={s.themeName}>{info.name}</Text>
        <Text style={s.sub}>{info.blurb}</Text>
      </View>
      <View style={[s.radio, on && { backgroundColor: t.accent, borderColor: t.accent }]}>{on && <Check size={16} color={t.onAccent} strokeWidth={3.2} />}</View>
    </Pressable>
  );
}

/* ───────────── payment apps ───────────── */
export function Apps() {
  const [apps] = useState(() => { try { return Tally.installedUpi(); } catch { return []; } });
  const want = ['GPay', 'PhonePe', 'Paytm', 'BHIM', 'CRED', 'super.money'];
  const missing = want.filter(w => !apps.some(a => a.label.toLowerCase().includes(w.toLowerCase().replace('.money', ''))));
  return (
    <Page>
      <Slip><AppsList apps={apps} missing={missing} /></Slip>
    </Page>
  );
}

function AppsList({ apps, missing }: { apps: Tally.UpiApp[]; missing: string[] }) {
  const s = useStyles(mk); const t = useTheme();
  return (
    <View>
      <Text style={s.lead}>Tally watches the notifications of every app on this phone that can take a UPI payment. It finds them the way web checkouts do.</Text>
      <Cap style={{ marginTop: 14 }}>On this phone · {apps.length}</Cap>
      {apps.length === 0 && <Text style={[s.sub, { paddingVertical: 14 }]}>No UPI apps found.</Text>}
      {apps.map((a, i) => (
        <Row key={a.pkg} label={a.label} sub={a.pkg} last={i === apps.length - 1}
          right={<View style={[s.tile, { backgroundColor: t.accent + '26' }]}><Check size={18} color={t.accent} strokeWidth={3} /></View>} />
      ))}
      <Text style={[s.sub, { marginTop: 12 }]}>
        {missing.length ? `Not seeing ${missing.join(', ')}? Either it is not installed, or it does not offer UPI payments to other apps.` : 'All the common ones are here.'}
      </Text>
    </View>
  );
}

/* ───────────── budgets ───────────── */
export function Budgets() {
  const { config } = useConfig();
  const [kind, setKind] = useState<'cat' | 'sec'>('sec');
  const limits = kind === 'cat' ? config.budgets : config.sectionBudgets;
  const total = Object.values(limits).reduce((n, v) => n + (v > 0 ? v : 0), 0);
  return (
    <Page>
      <Seg options={[{ id: 'sec' as const, label: 'Sections' }, { id: 'cat' as const, label: 'Categories' }]} value={kind} onChange={setKind} style={{ marginBottom: 12 }} />
      <Slip><BudgetList kind={kind} total={total} /></Slip>
      <Slip style={{ marginTop: 12 }}><Payday /></Slip>
    </Page>
  );
}

/** The day the salary arrives. The home screen counts down to it for "safe per day". */
function Payday() {
  const s = useStyles(mk); const t = useTheme();
  const { config, setConfig } = useConfig();
  const set = (v: string) => {
    const n = parseInt(v.replace(/\D/g, ''), 10);
    setConfig({ ...config, payday: n >= 1 && n <= 31 ? n : 0 });
  };
  return (
    <View>
      <Text style={s.lead}>Set the day your salary arrives and the home screen shows a safe amount to spend each day until then. It only knows today's balances (not money coming in), minus what your credit cards will ask for, so treat it as a guess.</Text>
      <View style={[s.budgetRow, { borderBottomWidth: 0 }]}>
        <View style={{ flex: 1 }}><Text style={s.rowLabel}>Payday</Text><Text style={s.sub}>Day of the month, 1 to 31</Text></View>
        <TextInput defaultValue={config.payday ? String(config.payday) : ''} onChangeText={set} keyboardType="number-pad" maxLength={2} placeholder="Not set" placeholderTextColor={t.faint} accessibilityLabel="Payday, day of the month" style={[s.input, { width: 108, textAlign: 'right', fontFamily: mono }]} />
      </View>
    </View>
  );
}

function BudgetList({ kind, total }: { kind: 'cat' | 'sec'; total: number }) {
  const s = useStyles(mk); const t = useTheme();
  const { config, setConfig } = useConfig();
  const set = (id: string, v: string) => {
    const n = Math.round(parseFloat(v.replace(/[^0-9.]/g, '')) || 0);
    const key = kind === 'cat' ? 'budgets' : 'sectionBudgets';
    const b = { ...config[key] }; if (n > 0) b[id] = n; else delete b[id];
    setConfig({ ...config, [key]: b });
  };
  const rows = kind === 'cat'
    ? config.tags.map(c => ({ id: c.id, label: c.label, color: c.color, icon: ICONS[c.icon] ?? ICONS.dots, limit: config.budgets[c.id], sub: '' }))
    : config.sections.map(x => ({ id: x.id, label: x.name, color: t.accent, icon: Layers, limit: config.sectionBudgets[x.id], sub: `${x.tags.length} categories` }));
  return (
    <View>
      <Text style={s.lead}>{kind === 'sec' ? 'A monthly limit for everything tagged under a section. ' : 'A monthly limit for one category. '}Tally shows a quick warning when a payment takes it past 80%, and again once it is over.</Text>
      <Leader left="Total of limits set" right={total > 0 ? `₹${total.toLocaleString('en-IN')}` : '—'} style={{ marginVertical: 14 }} rightStyle={{ fontFamily: mono, fontWeight: '700' }} />
      <Rule />
      {rows.map((c, i) => {
        const I = c.icon;
        return (
          <View key={kind + c.id} style={[s.budgetRow, i === rows.length - 1 && { borderBottomWidth: 0 }]}>
            <View style={[s.tile, { backgroundColor: c.color + '26' }]}><I size={18} color={c.color} /></View>
            <View style={{ flex: 1 }}><Text style={s.rowLabel} numberOfLines={1}>{c.label}</Text>{!!c.sub && <Text style={s.sub}>{c.sub}</Text>}</View>
            <Text style={s.rowValue}>₹</Text>
            <TextInput defaultValue={c.limit ? String(c.limit) : ''} onChangeText={v => set(c.id, v)} keyboardType="number-pad" placeholder="No limit" placeholderTextColor={t.faint} accessibilityLabel={`Monthly limit for ${c.label}`} style={[s.input, { width: 108, textAlign: 'right', fontFamily: mono }]} />
          </View>
        );
      })}
    </View>
  );
}

/* ───────────── recurring ───────────── */
export function Recurring({ accounts }: { accounts: Account[] }) {
  const { config } = useConfig();
  const [open, setOpen] = useState(false);
  return (
    <Page footer={<Btn kind="accent" label="New recurring payment" icon={Plus} onPress={() => setOpen(true)} />}>
      <Slip><RecurringList /></Slip>
      <Note style={{ marginTop: 12 }}>{config.recurring.length ? 'Each one posts itself on its day, the next time you open Tally.' : ''}</Note>
      {open && <RecurringSheet accounts={accounts} onClose={() => setOpen(false)} />}
    </Page>
  );
}

function RecurringList() {
  const s = useStyles(mk); const t = useTheme();
  const { config, setConfig } = useConfig();
  if (config.recurring.length === 0) return (
    <View style={{ paddingVertical: 10, gap: 8 }}>
      <View style={s.emptyIcon}><Repeat size={22} color={t.mid} /></View>
      <Text style={s.emptyTitle}>Nothing recurring yet</Text>
      <Text style={s.lead}>Rent, EMIs, subscriptions: add them once and they post themselves on their day each month, already tagged.</Text>
    </View>
  );
  return (
    <View>
      {config.recurring.map((r, i) => (
        <Row key={r.id} label={r.name} sub={`₹${r.amount} · day ${r.day} · ${tagIn(config, r.tag)?.label ?? r.tag}`} last={i === config.recurring.length - 1}
          right={<IconBtn icon={X} size={44} label={`Delete ${r.name}`} onPress={() => setConfig({ ...config, recurring: config.recurring.filter(x => x.id !== r.id) })} />} />
      ))}
    </View>
  );
}

function RecurringSheet({ accounts, onClose }: { accounts: Account[]; onClose: () => void }) {
  const { config, setConfig } = useConfig();
  const [name, setName] = useState(''); const [amount, setAmount] = useState(''); const [day, setDay] = useState('1');
  const [tag, setTag] = useState<string | null>(null); const [acct, setAcct] = useState<string | null>(accounts[0]?.id ?? null);
  const amt = Number(amount); const d = Math.min(28, Math.max(1, Math.round(Number(day)) || 1));
  const ok = !!name.trim() && amt > 0 && !!tag && !!acct;
  const add = () => {
    if (!ok) return;
    setConfig({ ...config, recurring: [...config.recurring, { id: String(Date.now()), name: name.trim(), amount: amt, tag: tag!, account: acct, day: d, last: lastPosted(d) }] });
    onClose();
  };
  return (
    <FormSheet visible title="New recurring payment" onClose={onClose} footer={<Btn label="Add recurring payment" disabled={!ok} onPress={add} />}>
      <RecurringFields accounts={accounts} name={name} setName={setName} amount={amount} setAmount={setAmount} day={day} setDay={setDay} tag={tag} setTag={setTag} acct={acct} setAcct={setAcct} />
    </FormSheet>
  );
}

function RecurringFields(p: { accounts: Account[]; name: string; setName: (v: string) => void; amount: string; setAmount: (v: string) => void; day: string; setDay: (v: string) => void; tag: string | null; setTag: (v: string) => void; acct: string | null; setAcct: (v: string) => void }) {
  const s = useStyles(mk); const t = useTheme();
  return (
    <View style={{ gap: 12, paddingBottom: 8 }}>
      <TextInput value={p.name} onChangeText={p.setName} placeholder="Name (e.g. Rent, Home loan EMI)" placeholderTextColor={t.faint} maxLength={30} style={s.input} accessibilityLabel="Name" />
      <Cap>Amount, and day of the month (1 to 28)</Cap>
      <View style={{ flexDirection: 'row', gap: 10 }}>
        <TextInput value={p.amount} onChangeText={v => p.setAmount(v.replace(/[^0-9.]/g, ''))} keyboardType="decimal-pad" placeholder="Amount ₹" placeholderTextColor={t.faint} style={[s.input, { flex: 1 }]} accessibilityLabel="Amount in rupees" />
        <TextInput value={p.day} onChangeText={v => p.setDay(v.replace(/[^0-9]/g, ''))} keyboardType="number-pad" placeholder="Day" placeholderTextColor={t.faint} maxLength={2} style={[s.input, { width: 80 }]} accessibilityLabel="Day of month, 1 to 28" />
      </View>
      <Cap>Paid from</Cap>
      <AccountRow accounts={p.accounts} value={p.acct} onChange={p.setAcct} />
      <Cap>Category</Cap>
      <TagGrid compact selected={p.tag ?? undefined} onPick={p.setTag} />
    </View>
  );
}

/* ───────────── setup guide ───────────── */
const GUIDE: { title: string; body: string; action?: 'access' | 'info' }[] = [
  { title: 'Allow notification access', body: 'This is how Tally sees a UPI payment the moment it happens. Open the page below, find Tally and switch it on. Only the amount, merchant, app and time are kept, never the notification text.', action: 'access' },
  { title: 'If the switch is greyed out', body: 'Android blocks this for apps installed from a file rather than a store ("Restricted setting"). Open App info below, tap the ⋮ menu at the top right, choose Allow restricted settings and confirm with your PIN or fingerprint. The menu item only appears after you have tried to switch access on once. Then go back and switch it on.', action: 'info' },
  { title: 'Keep alerts on', body: 'Allow Tally to post notifications, so you get a nudge to tag each payment. Display over other apps and Full-screen alerts are optional and only used for the nightly check.' },
  { title: 'Stop the phone killing Tally', body: 'Some phones stop background apps to save battery. In App info, open Battery and choose Unrestricted. If payments stop being caught, switch notification access off and on again.', action: 'info' },
  { title: 'Add your accounts', body: 'Under Money, add each bank account and cash with today\'s balance. Tally subtracts what you tag from it. Salary and other credits are not tracked, so use the pencil on the home screen to correct a balance any time.' },
  { title: 'Bank SMS alerts', body: 'Tally never reads your SMS. If your bank texts you, the message still reaches Tally as a notification from your messaging app, as long as that app is allowed to show notifications. The same payment from an app and an SMS is merged into one.' },
  { title: 'Home-screen widget', body: 'Long-press the home screen, choose Widgets, and add Tally to see today\'s spend and how many payments still need a tag.' },
];

export function Guide() {
  return <Page><Slip><GuideSteps /></Slip></Page>;
}

function GuideSteps() {
  const s = useStyles(mk);
  return (
    <View>
      {GUIDE.map((g, i) => (
        <View key={g.title}>
          <View style={s.step}>
            <View style={s.stepNo}><Text style={s.stepNoText}>{i + 1}</Text></View>
            <View style={{ flex: 1 }}>
              <Text style={s.rowLabel}>{g.title}</Text>
              <Text style={s.body}>{g.body}</Text>
              {g.action && <Btn size="md" kind="ghost" label={g.action === 'access' ? 'Open notification access' : 'Open App info'} onPress={() => (g.action === 'access' ? Tally.openAccessSettings() : Tally.openAppInfo())} style={{ marginTop: 12 }} />}
            </View>
          </View>
          {i < GUIDE.length - 1 && <Rule />}
        </View>
      ))}
    </View>
  );
}

/* ───────────── about ───────────── */
const FACTS = ['Works offline. The one network use is an optional update check, off until you switch it on. It only asks GitHub for the latest release and sends nothing from your phone. Tapping Update downloads that release file and checks it before Android installs it.', 'Everything is stored in the app on this phone only. No account, no cloud, no analytics, no backup to Google.', 'Only amount, merchant, app and time are saved from a notification. The text itself is thrown away.', 'Files leave the phone only when you export them.'];

export function About({ onIntro }: { onIntro: () => void }) {
  return (
    <Page>
      <AboutHero />
      <Slip><MakerCard /></Slip>
      <View style={{ height: 18 }} />
      <Slip><PrivacyCard /></Slip>
      <View style={{ height: 18 }} />
      <Slip><CodeCard onIntro={onIntro} /></Slip>
    </Page>
  );
}

function AboutHero() {
  const s = useStyles(mk);
  return (
    <View style={{ alignItems: 'center', paddingTop: 8, paddingBottom: 24, gap: 10 }}>
      <Mark size={56} />
      <Text style={s.aboutName}>TALLY</Text>
      <Text style={s.heroSub}>Version {APP_VERSION}</Text>
      <Text style={[s.heroSub, { fontSize: 14 }]}>Tag every payment. Nothing else.</Text>
    </View>
  );
}

/** The maker, signed like the foot of a bill: avatar, name, one line, two links. */
function MakerCard() {
  const s = useStyles(mk);
  const open = (u: string) => Linking.openURL(u).catch(() => {});
  return (
    <View>
      <Cap>Made by</Cap>
      <View style={s.maker}>
        <Image source={require('../../../assets/author.png')} style={s.avatar} accessibilityIgnoresInvertColors accessibilityLabel="Author avatar" />
        <View style={{ flex: 1 }}>
          <Text style={s.makerName}>{AUTHOR}</Text>
          <Text style={s.body}>Designed and built by one person, for a phone full of UPI apps.</Text>
        </View>
      </View>
      {!!GITHUB_URL && <Row icon={SquareArrowOutUpRight} label="GitHub profile" sub={GITHUB_URL.replace('https://', '')} onPress={() => open(GITHUB_URL)} last />}
    </View>
  );
}

function PrivacyCard() {
  const s = useStyles(mk); const t = useTheme();
  return (
    <View>
      <Cap>Privacy</Cap>
      {FACTS.map((f, i) => (
        <View key={f}>
          <View style={s.fact2}><ShieldCheck size={16} color={t.mid} style={{ marginTop: 2 }} /><Text style={[s.body, { flex: 1, marginTop: 0, color: t.mid }]}>{f}</Text></View>
          {i < FACTS.length - 1 && <Rule />}
        </View>
      ))}
    </View>
  );
}

function CodeCard({ onIntro }: { onIntro: () => void }) {
  const s = useStyles(mk); const t = useTheme();
  const open = (u: string) => Linking.openURL(u).catch(() => {});
  return (
    <View>
      <Cap>The app</Cap>
      {!!REPO_URL && <Row icon={Code2} label="Source code" sub={REPO_URL.replace('https://', '')} onPress={() => open(REPO_URL)} />}
      {!!ISSUES_URL && <Row icon={Bug} label="Report a problem or idea" sub="Open an issue on the repository" onPress={() => open(ISSUES_URL)} />}
      <Row icon={Sparkles} label="Replay intro" sub="The welcome tour you saw on first launch" onPress={onIntro} last />
      <Text style={[s.sub, { marginTop: 8, marginBottom: 6 }]}>The repository may be private. If a link says “not found”, it is not public yet.</Text>
      <Rule />
      <Leader left="Package" right={PACKAGE_ID} style={s.fact} size={13.5} leftStyle={{ color: t.dim }} rightStyle={s.factVal} />
      <Leader left="Built with" right="Expo SDK 58 · React Native 0.88" style={s.fact} size={13.5} leftStyle={{ color: t.dim }} rightStyle={s.factVal} />
      <Leader left="Language" right="TypeScript · Kotlin" style={s.fact} size={13.5} leftStyle={{ color: t.dim }} rightStyle={s.factVal} />
      <Leader left="Fonts" right="IBM Plex · OFL 1.1" style={s.fact} size={13.5} leftStyle={{ color: t.dim }} rightStyle={s.factVal} />
    </View>
  );
}

const mk = (t: Theme) => StyleSheet.create({
  rowLabel: { color: t.text, fontSize: 15.5, fontWeight: '600' },
  rowValue: { color: t.dim, fontSize: 13.5, fontWeight: '600', fontFamily: mono },
  sub: { color: t.dim, fontSize: 12.5, marginTop: 2, lineHeight: 17 },
  lead: { color: t.dim, fontSize: 14, lineHeight: 20 },
  body: { color: t.dim, fontSize: 13.5, lineHeight: 20, marginTop: 4 },
  tile: { width: 36, height: 36, borderRadius: 4, borderWidth: 1, borderColor: t.line2, alignItems: 'center', justifyContent: 'center' },
  input: { minHeight: 48, borderRadius: 6, borderWidth: 1.5, borderColor: t.line2, color: t.text, paddingHorizontal: 12, fontSize: 16, fontWeight: '600' },
  timeBox: { alignItems: 'center', gap: 14, paddingVertical: 18 },
  time: { color: t.text, fontSize: 44, fontWeight: '700', letterSpacing: -1, fontFamily: mono },
  themeRow: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingVertical: 14, minHeight: 88 },
  themeBox: { width: 112, height: 72, borderRadius: 6, overflow: 'hidden', borderWidth: 2, borderColor: t.line2, flexDirection: 'row' },
  themeName: { color: t.text, fontFamily: mono, fontWeight: '700', fontSize: 14, letterSpacing: 1.6, textTransform: 'uppercase' },
  radio: { width: 28, height: 28, borderRadius: 14, borderWidth: 2, borderColor: t.line2, alignItems: 'center', justifyContent: 'center' },
  budgetRow: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 62, paddingVertical: 8, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: t.line2 },
  emptyIcon: { width: 44, height: 44, borderRadius: 4, borderWidth: 1.5, borderColor: t.line2, alignItems: 'center', justifyContent: 'center' },
  emptyTitle: { color: t.text, fontSize: 17, fontWeight: '700' },
  step: { flexDirection: 'row', gap: 14, paddingVertical: 16 },
  stepNo: { width: 28, height: 28, borderRadius: 4, borderWidth: 1.5, borderColor: t.text, alignItems: 'center', justifyContent: 'center' },
  stepNoText: { color: t.text, fontFamily: mono, fontWeight: '700', fontSize: 13 },
  aboutName: { color: t.text, fontFamily: mono, fontWeight: '700', fontSize: 22, letterSpacing: 4 },
  heroSub: { color: t.dim, fontFamily: mono, fontSize: 12.5, letterSpacing: 0.6 },
  maker: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingVertical: 16 },
  avatar: { width: 72, height: 72, borderRadius: 36, borderWidth: 1.5, borderColor: t.line2 },
  makerName: { color: t.text, fontFamily: mono, fontWeight: '700', fontSize: 18, letterSpacing: 1 },
  fact: { paddingVertical: 9 },
  factVal: { fontFamily: mono, fontWeight: '600', fontSize: 13, color: t.text },
  fact2: { flexDirection: 'row', gap: 10, paddingVertical: 12 },
});
