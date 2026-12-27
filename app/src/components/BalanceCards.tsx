import React, { useEffect, useRef, useState } from 'react';
import { AppState, Keyboard, Modal, Pressable, StyleSheet, useWindowDimensions, View, type NativeScrollEvent, type NativeSyntheticEvent } from 'react-native';

type ViewRef = React.ComponentRef<typeof View>;
import { Text, TextInput } from '../ui';
import Animated, { Easing, FadeIn, interpolate, useAnimatedStyle, useSharedValue, withTiming, type SharedValue } from 'react-native-reanimated';
import { Check, Eye, EyeOff, X } from 'lucide-react-native';
import * as Haptics from 'expo-haptics';
import type { Account, Txn } from '../../modules/tally-capture/src';
import { LinearGradient } from 'expo-linear-gradient';
import { iconOf } from './AccountIcon';
import { balanceOf, bankStyle, cycleSpend, isCard, liquid, owed, safePerDay } from '../accounts';
import { useConfig } from '../config';
import { rupees } from '../format';
import { mono, useStyles, useTheme, type Theme } from '../theme';
import { Badge } from './AccountsEditor';

type Props = { accounts: Account[]; txns: Txn[]; onUpdate: (id: string, balance: number) => void; showTotal?: boolean };

/**
 * Keeps a row that is being edited above the keyboard. `box` goes on the view that holds the scroller, `onScroll` tracks the
 * offset, and `reveal` scrolls just far enough once the keyboard is up.
 */
export function useKeyboardReveal(scrollTo: (y: number) => void) {
  const box = useRef<ViewRef>(null);
  const off = useRef(0);
  const kbTop = useRef<number | null>(null);
  // Extra room under the list while the keyboard is up, so the last rows can scroll clear of it.
  const [pad, setPad] = useState(0);
  useEffect(() => {
    const show = Keyboard.addListener('keyboardDidShow', e => { kbTop.current = e.endCoordinates.screenY; setPad(e.endCoordinates.height); });
    const hide = Keyboard.addListener('keyboardDidHide', () => { kbTop.current = null; setPad(0); });
    return () => { show.remove(); hide.remove(); };
  }, []);
  const onScroll = (e: NativeSyntheticEvent<NativeScrollEvent>) => { off.current = e.nativeEvent.contentOffset.y; };
  const run = (row: ViewRef) => {
    box.current?.measureInWindow((_x, by, _w, bh) => {
      row.measureInWindow((_x2, ry, _w2, rh) => {
        // The window does not shrink for the keyboard here, so its top edge is the real floor.
        const floor = Math.min(by + bh, kbTop.current ?? Infinity);
        const over = ry + rh + 16 - floor;
        if (over > 0) scrollTo(off.current + over);
      });
    });
  };
  const reveal = (row: ViewRef) => {
    // Wait a beat after the keyboard shows so the extra padding has laid out and the scroll is not clamped.
    if (kbTop.current != null) { setTimeout(() => run(row), 120); return; }
    const sub = Keyboard.addListener('keyboardDidShow', e => { kbTop.current = e.endCoordinates.screenY; sub.remove(); setTimeout(() => run(row), 120); });
    setTimeout(() => sub.remove(), 2500);
  };
  return { box, onScroll, reveal, pad };
}

const MASK = '₹ ••••••';

/** An eye that blinks shut and open: the lid closes while one icon fades into the other. */
function EyeToggle({ shown, onPress, label, tint }: { shown: boolean; onPress: () => void; label: string; tint?: { on: string; off: string } }) {
  const s = useStyles(mk);
  const t = useTheme();
  const v = useSharedValue(shown ? 1 : 0);
  useEffect(() => { v.value = withTiming(shown ? 1 : 0, { duration: 260 }); }, [shown]);
  const lid = useAnimatedStyle(() => ({ transform: [{ scaleY: interpolate(v.value, [0, 0.5, 1], [1, 0.12, 1]) }] }));
  const open = useAnimatedStyle(() => ({ opacity: interpolate(v.value, [0, 0.5, 1], [0, 0, 1]) }));
  const shut = useAnimatedStyle(() => ({ opacity: interpolate(v.value, [0, 0.5, 1], [1, 0, 0]) }));
  return (
    <Pressable onPress={onPress} style={[s.ibtn, tint && { borderColor: 'rgba(255,255,255,0.35)' }]} hitSlop={4} accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ selected: shown }}>
      <Animated.View style={[s.eye, lid]}>
        <Animated.View style={[s.eyeIcon, shut]}><EyeOff size={18} color={tint?.off ?? t.mid} /></Animated.View>
        <Animated.View style={[s.eyeIcon, open]}><Eye size={18} color={tint?.on ?? t.text} /></Animated.View>
      </Animated.View>
    </Pressable>
  );
}

/** The figure fades in when it is revealed or hidden again. */
function Figure({ shown, text, style, ...rest }: { shown: boolean; text: string; style: any } & Record<string, any>) {
  return <Animated.View key={shown ? 'shown' : 'hidden'} entering={FadeIn.duration(220)}><Text style={style} {...rest}>{shown ? text : MASK}</Text></Animated.View>;
}

/** One card per account: name on the left, live balance on the right (tap it to correct it), and an eye to show or hide it. */
export function BalanceCards({ accounts, txns, onUpdate, showTotal = true }: Props) {
  const s = useStyles(mk);
  const { config } = useConfig();
  const [all, setAll] = useState(!config.hideBalances);
  const [some, setSome] = useState<Set<string>>(new Set());
  // Leaving the app hides everything again, so a balance shown a moment ago is not still on screen when it is opened later.
  useEffect(() => {
    if (!config.hideBalances) return;
    const sub = AppState.addEventListener('change', st => { if (st === 'background') { setAll(false); setSome(new Set()); } });
    return () => sub.remove();
  }, [config.hideBalances]);
  const total = liquid(accounts, txns);
  const safe = showTotal ? safePerDay(config.payday, accounts, txns, Date.now()) : null;
  const toggleAll = () => { Haptics.selectionAsync().catch(() => {}); setAll(!all); setSome(new Set()); };
  const toggleOne = (id: string) => {
    Haptics.selectionAsync().catch(() => {});
    setSome(prev => { const n = new Set(prev); if (n.has(id)) n.delete(id); else n.add(id); return n; });
  };
  // With everything revealed, tapping a row's eye hides just that row; so a row is shown when (all XOR it was toggled).
  const shownOf = (id: string) => (all ? !some.has(id) : some.has(id));
  return (
    <View>
      {showTotal && accounts.length > 1 && (
        <View style={s.total}>
          <Text style={s.totalLabel}>ACCOUNTS</Text>
          <View style={s.totalRow}>
            <Text style={s.totalSub}>{accounts.length} total</Text>
            <View style={s.totalRight}>
              <Figure shown={all} text={rupees(total)} style={s.totalAmt} />
              <EyeToggle shown={all} onPress={toggleAll} label={all ? 'Hide all balances' : 'Show all balances'} />
            </View>
          </View>
        </View>
      )}
      {safe && (
        <View style={s.safe} accessible accessibilityLabel={all ? `About ${rupees(safe.perDay)} a day is safe to spend for ${safe.days} days until payday` : 'Safe to spend per day, hidden'}>
          <View style={{ flex: 1 }}>
            <Text style={s.totalLabel}>SAFE PER DAY</Text>
            <Text style={s.safeSub}>{safe.days} day{safe.days > 1 ? 's' : ''} to payday{safe.due > 0 ? ' · after card bills' : ''} · a rough guess, income is not tracked</Text>
          </View>
          <Figure shown={all} text={rupees(safe.perDay)} style={s.totalAmt} />
        </View>
      )}
      <Stack accounts={accounts} txns={txns} shownOf={shownOf} onEye={toggleOne} onUpdate={onUpdate} />
    </View>
  );
}

/** `hex` mixed towards black by `k` (0 to 1). */
const shade = (hex: string, k: number) => {
  const n = parseInt(hex.slice(1), 16);
  const f = (v: number) => Math.round(v * (1 - k)).toString(16).padStart(2, '0');
  return `#${f(n >> 16)}${f((n >> 8) & 255)}${f(n & 255)}`;
};
const faces = (name: string, kind: Account['kind']) => { const c = bankStyle(name, kind).color; return [shade(c, 0.38), shade(c, 0.68)] as const; };
const PEEK = 40;
const STRIP = PEEK + 14;
const SOFT = 'rgba(255,255,255,0.72)';

/** What an account shows on its card: money held, or what is owed for a credit card. */
const figureOf = (a: Account, txns: Txn[]) => (isCard(a) ? owed(a, txns) : balanceOf(a, txns));
const kindLabel = (a: Account) => (a.kind === 'cash' ? 'CASH' : isCard(a) ? 'CREDIT CARD · OWED' : 'BANK ACCOUNT');

/**
 * Accounts as cards in a wallet: they keep their order, each showing a strip with its amount. Tapping one lifts it out of the
 * wallet as a pop-up over a dimmed backdrop; tapping the backdrop (or Back) puts it back.
 */
type Rect = { x: number; y: number; w: number };
type Lift = { id: string; at: Rect; front: (Rect & { id: string })[] };

/** What a strip shows: its colour, icon, name and amount. The wallet and the pop-up's copies of the strips in front share it. */
function StripBody({ a, shown, bal }: { a: Account; shown: boolean; bal: number }) {
  const s = useStyles(mk);
  const [c1, c2] = faces(a.name, a.kind);
  const Icon = iconOf(a);
  return (
    <>
      <LinearGradient colors={[c1, c2]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={StyleSheet.absoluteFill} />
      <View style={s.stripRow}>
        {Icon && <Icon size={15} color={SOFT} strokeWidth={2.2} />}
        <Text style={s.stripName} numberOfLines={1}>{a.name}</Text>
        <Text style={s.stripAmt} numberOfLines={1}>{shown ? rupees(bal) : MASK}</Text>
      </View>
    </>
  );
}

function Stack({ accounts, txns, shownOf, onEye, onUpdate }: { accounts: Account[]; txns: Txn[]; shownOf: (id: string) => boolean; onEye: (id: string) => void; onUpdate: Props['onUpdate'] }) {
  const s = useStyles(mk);
  const [open, setOpen] = useState<Lift | null>(null);
  const strips = useRef<Record<string, ViewRef | null>>({});
  const opened = accounts.find(a => a.id === open?.id);
  // The card comes out where its strip is, from behind the strips after it, so note where those sit on screen before opening.
  const lift = (id: string) => {
    Haptics.selectionAsync().catch(() => {});
    const from = accounts.findIndex(a => a.id === id);
    const ids = accounts.slice(from).map(a => a.id);
    const got: Record<string, Rect> = {};
    const done = () => {
      const at = got[id] ?? { x: 16, y: 0, w: 0 };
      setOpen({ id, at, front: ids.slice(1).filter(i => got[i]).map(i => ({ id: i, ...got[i] })) });
    };
    let left = ids.length;
    ids.forEach(i => {
      const el = strips.current[i];
      if (!el) { if (--left === 0) done(); return; }
      el.measureInWindow((x, y, w) => { got[i] = { x, y, w }; if (--left === 0) done(); });
    });
  };
  return (
    <View style={s.stack}>
      {accounts.map((a, i) => {
        const out = open?.id === a.id;
        // While its card is out the slot stays, empty, so it is plain where the card goes back.
        return (
          <Pressable key={a.id} ref={el => { strips.current[a.id] = el; }} collapsable={false} onPress={() => lift(a.id)} disabled={out} accessibilityRole="button" accessibilityLabel={`Open ${a.name}`}
            style={[s.strip, { zIndex: i }, i === accounts.length - 1 && s.stripLast, out && s.slot]}>
            {!out && <StripBody a={a} shown={shownOf(a.id)} bal={figureOf(a, txns)} />}
          </Pressable>
        );
      })}
      {opened && open && (
        <Popup at={open.at} onClose={() => setOpen(null)}
          front={open.front.map(f => { const a = accounts.find(x => x.id === f.id)!; return { ...f, a, last: a.id === accounts[accounts.length - 1].id, shown: shownOf(a.id), bal: figureOf(a, txns) }; })}>
          <Face a={opened} bal={figureOf(opened, txns)} cyc={isCard(opened) ? cycleSpend(opened, txns, Date.now()) : 0} shown={shownOf(opened.id)} onEye={() => onEye(opened.id)} onUpdate={onUpdate} />
        </Popup>
      )}
    </View>
  );
}

/**
 * A copy of a strip that sits in front of the card being pulled out, drawn over it so the card seems to come out from behind. It is dimmed
 * like the rest of the wallet and fades away as the card pops forward, leaving the real (dimmed) strip behind it.
 */
function FrontStrip({ f, z, p }: { f: Rect & { id: string; a: Account; last: boolean; shown: boolean; bal: number }; z: number; p: SharedValue<number> }) {
  const s = useStyles(mk);
  const gone = useAnimatedStyle(() => ({ opacity: interpolate(p.value, [0, 0.45, 0.8], [1, 1, 0]) }));
  const dim = useAnimatedStyle(() => ({ opacity: p.value }));
  return (
    <Animated.View pointerEvents="none" style={[s.strip, s.frontStrip, { left: f.x, top: f.y, width: f.w, zIndex: z }, f.last && s.stripLast, gone]}>
      <StripBody a={f.a} shown={f.shown} bal={f.bal} />
      <Animated.View style={[StyleSheet.absoluteFill, s.backdrop, dim]} />
    </Animated.View>
  );
}

/**
 * A card drawn out of its sleeve: it starts as its own strip, rises out of the wallet and unfolds as it travels to the middle of the
 * screen, while the backdrop fades in. Closing plays it backwards, back into the sleeve. While a balance is being typed it rides up
 * just enough to stay clear of the keyboard.
 */
function Popup({ at, front, onClose, children }: { at: Rect; front: (Rect & { id: string; a: Account; last: boolean; shown: boolean; bal: number })[]; onClose: () => void; children: React.ReactNode }) {
  const s = useStyles(mk);
  const { height: screen } = useWindowDimensions();
  const p = useSharedValue(0);
  const closing = useRef(false);
  const [h, setH] = useState(150);
  const [kb, setKb] = useState(0);
  useEffect(() => { p.value = withTiming(1, { duration: 420, easing: Easing.out(Easing.cubic) }); }, [p]);
  useEffect(() => {
    const show = Keyboard.addListener('keyboardDidShow', e => setKb(e.endCoordinates.height));
    const hide = Keyboard.addListener('keyboardDidHide', () => setKb(0));
    return () => { show.remove(); hide.remove(); };
  }, []);
  const close = () => {
    if (closing.current) return;
    closing.current = true;
    Keyboard.dismiss();
    p.value = withTiming(0, { duration: 300, easing: Easing.in(Easing.cubic) });
    setTimeout(onClose, 300);
  };
  const floor = screen - kb - (kb ? 12 : 56);
  const y = Math.max(48, Math.min(Math.round((screen - h) / 2), floor - h));
  const back = useAnimatedStyle(() => ({ opacity: p.value }));
  // The card starts as tall as its strip, sitting exactly on it, then grows and moves to the centre; closing sends it back.
  const card = useAnimatedStyle(() => ({ top: interpolate(p.value, [0, 1], [at.y, y]), height: interpolate(p.value, [0, 1], [STRIP, h]), opacity: interpolate(p.value, [0, 0.2, 1], [0, 1, 1]) }));
  return (
    <Modal transparent animationType="none" statusBarTranslucent onRequestClose={close}>
      <View style={s.popWrap}>
        <Animated.View style={[StyleSheet.absoluteFill, s.backdrop, back]}>
          <Pressable style={StyleSheet.absoluteFill} onPress={close} accessibilityRole="button" accessibilityLabel="Close card" />
        </Animated.View>
        <Animated.View style={[s.popCard, at.w ? { left: at.x, width: at.w } : { left: 16, right: 16 }, card]}>
          <View style={s.popInner} onLayout={e => setH(e.nativeEvent.layout.height)}>{children}</View>
        </Animated.View>
        {front.map((f, i) => <FrontStrip key={f.id} f={f} z={i + 1} p={p} />)}
      </View>
    </Modal>
  );
}

function Face({ a, bal, cyc, shown, onEye, onUpdate }: { a: Account; bal: number; /** A card's spend this statement cycle (for its limit and goal). */ cyc: number; shown: boolean; onEye: () => void; onUpdate: Props['onUpdate'] }) {
  const s = useStyles(mk);
  const card = isCard(a);
  const Icon = iconOf(a);
  const [editing, setEditing] = useState(false);
  const [text, setText] = useState('');
  const [c1, c2] = faces(a.name, a.kind);
  // A hidden balance stays hidden while it is being corrected: the box starts empty rather than leaking the figure.
  const open = () => { setText(shown ? String(Math.round(bal * 100) / 100) : ''); setEditing(true); };
  const save = () => {
    const n = Number(text.replace(/[^0-9.\-]/g, ''));
    if (Number.isFinite(n) && text.trim()) { onUpdate(a.id, Math.round(n * 100) / 100); Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {}); }
    setEditing(false);
  };
  return (
    <View style={s.face}>
        <LinearGradient colors={[c1, c2]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={StyleSheet.absoluteFill} />
        <LinearGradient colors={['rgba(255,255,255,0.16)', 'rgba(255,255,255,0)']} start={{ x: 0, y: 0 }} end={{ x: 0.7, y: 0.7 }} style={StyleSheet.absoluteFill} pointerEvents="none" />
        <View style={s.faceTop}>
          {Icon && <View style={s.faceIcon}><Icon size={18} color="#fff" strokeWidth={2} /></View>}
          <Text style={s.faceKind} numberOfLines={1}>{kindLabel(a)}</Text>
          {!editing && <EyeToggle shown={shown} onPress={onEye} label={shown ? `Hide ${a.name} ${card ? 'amount owed' : 'balance'}` : `Show ${a.name} ${card ? 'amount owed' : 'balance'}`} tint={{ on: '#fff', off: SOFT }} />}
        </View>
        {card && shown && (
          <View style={{ marginTop: 4 }}>
            {!!a.cap && <Meter label="Card limit" value={cyc} of={a.cap} over={cyc >= a.cap} />}
            {!!a.goal && <Meter label="Goal" value={cyc} of={a.goal} />}
            <Text style={[s.meterText, { marginTop: 6 }]}>Spent this cycle · {rupees(cyc)}</Text>
          </View>
        )}
        <View style={s.faceBottom}>
          <Text style={s.faceName} numberOfLines={1}>{a.name}</Text>
          {editing ? (
            <View style={s.editRow}>
              <Text style={s.faceRs}>₹</Text>
              <TextInput value={text} onChangeText={setText} autoFocus keyboardType="decimal-pad" selectTextOnFocus onSubmitEditing={save} placeholder={card ? "Owed now" : "New balance"} placeholderTextColor="rgba(255,255,255,0.6)" style={s.faceInput} accessibilityLabel={`${a.name} balance`} />
              <Pressable onPress={save} style={[s.ibtn, { backgroundColor: '#fff' }]} accessibilityLabel="Save balance"><Check size={18} color="#111" strokeWidth={3} /></Pressable>
              <Pressable onPress={() => setEditing(false)} style={s.ibtn} accessibilityLabel="Cancel"><X size={18} color="#fff" /></Pressable>
            </View>
          ) : (
            <Pressable onPress={open} style={s.faceBal} accessibilityRole="button"
              accessibilityLabel={card ? (shown ? `${a.name} owes ${rupees(bal)}. Tap to change` : `${a.name} amount owed hidden. Tap to change`) : shown ? `${a.name} balance ${rupees(bal)}. Tap to change` : `${a.name} balance hidden. Tap to change`}>
              <Figure shown={shown} text={rupees(bal)} style={[s.faceAmt, shown && !card && bal < 0 && { color: '#ffb4a8' }]} numberOfLines={1} adjustsFontSizeToFit />
            </Pressable>
          )}
        </View>
    </View>
  );
}

/** A thin progress bar with "₹spent of ₹target" beneath, drawn on a card face. */
function Meter({ label, value, of, over }: { label: string; value: number; of: number; over?: boolean }) {
  const s = useStyles(mk);
  const pct = Math.min(1, value / of);
  return (
    <View style={{ marginTop: 6 }} accessible accessibilityLabel={`${label}: ${rupees(value)} of ${rupees(of)}`}>
      <View style={s.track}><View style={[s.fill, { width: `${Math.round(pct * 100)}%`, backgroundColor: over ? '#ffb4a8' : '#fff' }]} /></View>
      <Text style={s.meterText}>{label} · {rupees(value)} of {rupees(of)}{value >= of ? (label === 'Goal' ? ' · reached' : ' · over') : ''}</Text>
    </View>
  );
}

const mk = (t: Theme) => StyleSheet.create({
  safe: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: t.line2 },
  safeSub: { color: t.dim, fontSize: 11.5, marginTop: 3 },
  stack: { marginTop: 10, marginBottom: 6 },
  strip: { height: PEEK + 14, marginBottom: -14, borderTopLeftRadius: 14, borderTopRightRadius: 14, overflow: 'hidden', paddingHorizontal: 16, justifyContent: 'flex-start', paddingTop: 10, borderWidth: StyleSheet.hairlineWidth, borderColor: 'rgba(255,255,255,0.18)' },
  popWrap: { flex: 1 },
  frontStrip: { position: 'absolute', marginBottom: 0 },
  backdrop: { backgroundColor: 'rgba(0,0,0,0.62)' },
  popInner: { position: 'absolute', top: 0, left: 0, right: 0 },
  popCard: { position: 'absolute', borderRadius: 16, overflow: 'hidden', shadowColor: '#000', shadowOpacity: 0.5, shadowRadius: 24, shadowOffset: { width: 0, height: 12 }, elevation: 16 },
  slot: { backgroundColor: 'rgba(0,0,0,0.28)', borderColor: 'rgba(0,0,0,0.5)', borderTopWidth: 2 },
  stripLast: { marginBottom: 0, borderBottomLeftRadius: 14, borderBottomRightRadius: 14 },
  stripRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  stripName: { flex: 1, color: 'rgba(255,255,255,0.92)', fontSize: 13.5, fontWeight: '700' },
  stripAmt: { color: SOFT, fontSize: 13.5, fontFamily: mono, fontWeight: '700' },
  face: { borderRadius: 16, overflow: 'hidden', paddingHorizontal: 16, paddingTop: 8, paddingBottom: 14, minHeight: 132, justifyContent: 'space-between', borderWidth: StyleSheet.hairlineWidth, borderColor: 'rgba(255,255,255,0.25)' },
  faceTop: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 44 },
  faceIcon: { width: 32, height: 32, borderRadius: 8, backgroundColor: 'rgba(255,255,255,0.16)', alignItems: 'center', justifyContent: 'center' },
  faceKind: { flex: 1, color: SOFT, fontFamily: mono, fontSize: 10.5, fontWeight: '700', letterSpacing: 1.6 },
  faceBottom: { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', gap: 12, marginTop: 14 },
  faceName: { flexShrink: 1, color: '#fff', fontSize: 16, fontWeight: '700', paddingBottom: 4 },
  faceBal: { minHeight: 44, justifyContent: 'flex-end', alignItems: 'flex-end', flexShrink: 0, maxWidth: '65%' },
  faceAmt: { color: '#fff', fontSize: 28, fontFamily: mono, fontWeight: '700', letterSpacing: -1 },
  faceRs: { color: '#fff', fontSize: 20, fontWeight: '800' },
  faceInput: { flex: 1, minWidth: 90, height: 44, borderRadius: 6, backgroundColor: 'rgba(255,255,255,0.18)', color: '#fff', paddingHorizontal: 10, fontSize: 18, fontWeight: '700', fontFamily: mono },
  track: { height: 5, borderRadius: 3, backgroundColor: 'rgba(255,255,255,0.25)', overflow: 'hidden' },
  fill: { height: 5, borderRadius: 3 },
  meterText: { color: 'rgba(255,255,255,0.85)', fontSize: 11.5, fontFamily: mono, marginTop: 3 },
  total: { borderBottomWidth: 1, borderBottomColor: t.line2, paddingBottom: 8 },
  totalLabel: { color: t.accent, fontSize: 11.5, fontFamily: mono, fontWeight: '700', letterSpacing: 2 },
  totalRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 6 },
  totalRight: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  totalSub: { color: t.dim, fontSize: 12, fontFamily: mono },
  totalAmt: { color: t.text, fontSize: 24, fontFamily: mono, fontWeight: '700', letterSpacing: -1 },
  ibtn: { width: 44, height: 44, borderRadius: 6, borderWidth: 1, borderColor: t.line2, alignItems: 'center', justifyContent: 'center' },
  eye: { width: 22, height: 22, alignItems: 'center', justifyContent: 'center' },
  eyeIcon: { position: 'absolute', alignItems: 'center', justifyContent: 'center' },
  editRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
});
