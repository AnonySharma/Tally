import React, { useEffect, useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import Animated, { Extrapolation, interpolate, useAnimatedScrollHandler, useAnimatedStyle, useSharedValue, type SharedValue } from 'react-native-reanimated';
import { LinearGradient } from 'expo-linear-gradient';
import { Bell, BellRing, Check, Layers, Lock, Moon, ShieldCheck, Smartphone, Tally4 } from 'lucide-react-native';
import * as Haptics from 'expo-haptics';
import { useStyles, useTheme, type Theme } from '../theme';

const PILLS = [['Chai', '#fbbf24', -92, -70], ['Rent', '#818cf8', 78, -86], ['Fuel', '#f87171', -118, 96], ['Groceries', '#34d399', 40, 112]] as const;

function Art({ i }: { i: number }) {
  const s = useStyles(mk);
  const t = useTheme();
  if (i === 0) return (
    <View style={s.art}>
      <LinearGradient colors={['#34d399', '#2dd4bf']} style={s.logo}><Tally4 size={70} color="#04140d" strokeWidth={2.6} /></LinearGradient>
      {PILLS.map(([l, c, x, y]) => <View key={l} style={[s.floater, { backgroundColor: c + '26', borderColor: c + '88', transform: [{ translateX: x }, { translateY: y }] }]}><Text style={[s.floaterText, { color: c }]}>{l}</Text></View>)}
    </View>
  );
  if (i === 1) return (
    <View style={s.art}>
      {[150, 112].map(r => <View key={r} style={[s.ring, { width: r * 2, height: r * 2, borderRadius: r, borderColor: t.accent + (r > 120 ? '22' : '44') }]} />)}
      <LinearGradient colors={['#34d399', '#2dd4bf']} style={s.orb}><Bell size={46} color="#04140d" strokeWidth={2.4} /></LinearGradient>
      <View style={[s.notif, { transform: [{ translateY: 98 }] }]}><View style={s.notifDot} /><View style={{ flex: 1 }}><Text style={s.notifTitle}>₹240 · Blue Tokai</Text><Text style={s.notifSub}>Tap to tag it</Text></View></View>
    </View>
  );
  if (i === 2) return (
    <View style={s.art}>
      <View style={s.mock}>
        <Text style={s.mockKicker}>YOU PAID</Text><Text style={s.mockAmt}>₹1,260</Text><Text style={s.mockMerchant}>Swiggy Instamart</Text>
        <View style={s.mockGrid}>{[['#34d399', 'Groceries'], ['#fb923c', 'Delivery'], ['#a78bfa', 'Dining'], ['#f472b6', 'Shared']].map(([c, l]) => <View key={l} style={[s.mockCell, { backgroundColor: c + '26', borderColor: c + '88' }]}><Text style={[s.mockCellText, { color: t.text }]}>{l}</Text></View>)}</View>
      </View>
      <View style={s.lock}><Lock size={22} color="#0b0b0f" strokeWidth={2.6} /></View>
    </View>
  );
  return (
    <View style={s.art}>
      <LinearGradient colors={['#a78bfa', '#818cf8']} style={s.logo}><Moon size={64} color="#0b0b1a" strokeWidth={2.4} /></LinearGradient>
      <View style={[s.badge, { transform: [{ translateX: 84 }, { translateY: 70 }] }]}><ShieldCheck size={26} color="#04140d" strokeWidth={2.6} /></View>
    </View>
  );
}

const SLIDES = [
  { title: 'Every rupee,\ntagged.', text: 'Tally has one job: make sure no payment goes untagged. No budgets, no charts to maintain.' },
  { title: 'It spots payments\nby itself.', text: 'GPay, PhonePe, Paytm, BHIM, CRED, super.money and bank alerts. Even the small ones banks never SMS.' },
  { title: 'Tag it before\nyou move on.', text: 'One payment at a time, one tap on a category. Paid from which account? Group bill? It takes seconds.' },
  { title: 'Nightly check.\nPrivate by design.', text: 'Before sleep, a full-screen check makes sure nothing slipped. Everything stays on this phone. Nothing is uploaded.' },
  { title: 'Four quick\npermissions.', text: 'Tally needs these to do its one job. Nothing leaves your phone.' },
];

export type Perms = { access: boolean; alerts: boolean; overlay: boolean; full: boolean };
export type PermActions = { get: () => Promise<Perms>; access: () => void; alerts: () => void; overlay: () => void; full: () => void; appInfo: () => void };

const ROWS = [
  { k: 'access', icon: Bell, c: '#34d399', title: 'Notification access', req: true, why: 'To read UPI and bank notifications (GPay, PhonePe, Paytm, BHIM, CRED, super.money). This is how even ₹20 payments get caught. Only amount and merchant are kept, never the full text.' },
  { k: 'alerts', icon: BellRing, c: '#60a5fa', title: 'Show alerts', req: true, why: 'So a payment pops up the moment it is detected, and a reminder stays until you tag it.' },
  { k: 'overlay', icon: Layers, c: '#fbbf24', title: 'Display over other apps', req: false, why: 'Optional. Lets the nightly check open over whatever you are doing, like an alarm.' },
  { k: 'full', icon: Smartphone, c: '#a78bfa', title: 'Full-screen alerts', req: false, why: 'Optional. Lets the nightly check take over the lock screen at your chosen time.' },
] as const;

function PermPanel({ perms, act }: { perms: Perms; act: PermActions }) {
  const s = useStyles(mk);
  const t = useTheme();
  return (
    <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ gap: 10, paddingBottom: 8 }}>
      {ROWS.map(r => { const ok = perms[r.k]; const I = r.icon; return (
        <View key={r.k} style={[s.perm, ok && { opacity: 0.6 }]}>
          <View style={[s.permIcon, { backgroundColor: r.c + '26' }]}>{ok ? <Check size={20} color={t.accent} strokeWidth={3} /> : <I size={20} color={r.c} />}</View>
          <View style={{ flex: 1 }}>
            <Text style={s.permTitle}>{r.title}{r.req ? '' : '  · optional'}</Text>
            <Text style={s.permWhy}>{r.why}</Text>
          </View>
          {!ok && <Pressable onPress={act[r.k]} style={s.allow} accessibilityRole="button"><Text style={s.allowText}>Allow</Text></Pressable>}
        </View>); })}
      {!perms.access && <Pressable onPress={act.appInfo}><Text style={s.help}>Toggle greyed out? Open App info → ⋮ → “Allow restricted settings”, then try again.</Text></Pressable>}
    </ScrollView>
  );
}

function Slide({ i, x, w, perms, act }: { i: number; x: SharedValue<number>; w: number; perms: Perms; act: PermActions }) {
  const s = useStyles(mk);
  const art = useAnimatedStyle(() => ({
    opacity: interpolate(x.value, [(i - 1) * w, i * w, (i + 1) * w], [0, 1, 0], Extrapolation.CLAMP),
    transform: [{ scale: interpolate(x.value, [(i - 1) * w, i * w, (i + 1) * w], [0.7, 1, 0.7], Extrapolation.CLAMP) }, { translateX: interpolate(x.value, [(i - 1) * w, i * w, (i + 1) * w], [w * 0.25, 0, -w * 0.25], Extrapolation.CLAMP) }],
  }));
  const txt = useAnimatedStyle(() => ({ opacity: interpolate(x.value, [(i - 0.6) * w, i * w, (i + 0.6) * w], [0, 1, 0], Extrapolation.CLAMP) }));
  return (
    <View style={{ width: w, paddingHorizontal: 28 }}>
      {i < 4 ? (
        <>
          <Animated.View style={[{ flex: 1.15, alignItems: 'center', justifyContent: 'center' }, art]}><Art i={i} /></Animated.View>
          <Animated.View style={[{ flex: 1 }, txt]}><Text style={s.title}>{SLIDES[i].title}</Text><Text style={s.text}>{SLIDES[i].text}</Text></Animated.View>
        </>
      ) : (
        <Animated.View style={[{ flex: 1 }, txt]}>
          <Text style={[s.title, { fontSize: 30, lineHeight: 34 }]}>{SLIDES[i].title}</Text><Text style={[s.text, { marginBottom: 12, marginTop: 8 }]}>{SLIDES[i].text}</Text>
          <PermPanel perms={perms} act={act} />
        </Animated.View>
      )}
    </View>
  );
}

/** First-run walkthrough (and "Replay intro" in Settings). */
export function Intro({ onDone, act, firstRun }: { onDone: () => void; act: PermActions; firstRun: boolean }) {
  const s = useStyles(mk);
  const { width } = useWindowDimensions();
  const x = useSharedValue(0);
  const ref = useRef<Animated.ScrollView>(null);
  const [idx, setIdx] = useState(0);
  const [perms, setPerms] = useState<Perms>({ access: false, alerts: false, overlay: false, full: false });
  useEffect(() => { let on = true; const poll = () => act.get().then(p => on && setPerms(p)); poll(); const i = setInterval(poll, 1200); return () => { on = false; clearInterval(i); }; }, []);
  const onScroll = useAnimatedScrollHandler(e => { x.value = e.contentOffset.x; });
  const last = idx === SLIDES.length - 1;
  const blocked = last && firstRun && !(perms.access && perms.alerts);
  const next = () => {
    Haptics.selectionAsync().catch(() => {});
    if (last) return onDone();
    ref.current?.scrollTo({ x: (idx + 1) * width, animated: true });
  };
  return (
    <View style={s.wrap}>
      <View style={s.top}>{!last ? <Pressable onPress={() => ref.current?.scrollTo({ x: (SLIDES.length - 1) * width, animated: true })} hitSlop={12}><Text style={s.skip}>{firstRun ? 'Skip to permissions' : 'Skip'}</Text></Pressable> : <View />}</View>
      <Animated.ScrollView ref={ref} horizontal pagingEnabled showsHorizontalScrollIndicator={false} onScroll={onScroll} scrollEventThrottle={16} style={{ flex: 1 }}
        onMomentumScrollEnd={e => setIdx(Math.round(e.nativeEvent.contentOffset.x / width))}>
        {SLIDES.map((_, i) => <Slide key={i} i={i} x={x} w={width} perms={perms} act={act} />)}
      </Animated.ScrollView>
      <View style={s.bottom}>
        <View style={s.dots}>{SLIDES.map((_, i) => <View key={i} style={[s.dot, i === idx && s.dotOn]} />)}</View>
        <Pressable onPress={next} disabled={blocked} style={[s.cta, blocked && { opacity: 0.35 }]} accessibilityRole="button"><Text style={s.ctaText}>{blocked ? 'Allow the first two to continue' : last ? (firstRun ? 'Get started' : 'Done') : 'Next'}</Text></Pressable>
      </View>
    </View>
  );
}

const mk = (t: Theme) => StyleSheet.create({
  wrap: { flex: 1 },
  perm: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12, borderRadius: 18, backgroundColor: t.card, borderWidth: 1, borderColor: t.line },
  permIcon: { width: 40, height: 40, borderRadius: 13, alignItems: 'center', justifyContent: 'center' },
  permTitle: { color: t.text, fontWeight: '800', fontSize: 14.5 },
  permWhy: { color: t.dim, fontSize: 12.5, lineHeight: 17, marginTop: 2 },
  allow: { backgroundColor: t.btn, borderRadius: 14, paddingHorizontal: 14, paddingVertical: 8 },
  allowText: { color: t.onBtn, fontWeight: '800', fontSize: 13 },
  help: { color: t.link, fontSize: 12.5, lineHeight: 17, textAlign: 'center', marginTop: 4 },
  top: { height: 44, paddingHorizontal: 24, alignItems: 'flex-end', justifyContent: 'center' },
  skip: { color: t.dim, fontWeight: '700', fontSize: 15 },
  art: { width: 300, height: 300, alignItems: 'center', justifyContent: 'center' },
  logo: { width: 150, height: 150, borderRadius: 44, alignItems: 'center', justifyContent: 'center', shadowColor: '#34d399', shadowOpacity: t.glow, shadowRadius: 40, elevation: 18 },
  floater: { position: 'absolute', paddingHorizontal: 14, height: 34, borderRadius: 17, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center' },
  floaterText: { fontWeight: '800', fontSize: 14 },
  ring: { position: 'absolute', borderWidth: 1.5 },
  orb: { width: 110, height: 110, borderRadius: 55, alignItems: 'center', justifyContent: 'center', shadowColor: '#34d399', shadowOpacity: t.glow, shadowRadius: 36, elevation: 16 },
  notif: { position: 'absolute', flexDirection: 'row', alignItems: 'center', gap: 10, width: 250, padding: 12, borderRadius: 18, backgroundColor: t.card, borderWidth: 1, borderColor: t.line, ...t.elev },
  notifDot: { width: 34, height: 34, borderRadius: 10, backgroundColor: t.accent },
  notifTitle: { color: t.text, fontWeight: '800', fontSize: 14 },
  notifSub: { color: t.dim, fontSize: 12.5, marginTop: 1 },
  mock: { width: 250, padding: 18, borderRadius: 28, backgroundColor: t.card, borderWidth: 1, borderColor: t.line, alignItems: 'center', ...t.elev },
  mockKicker: { color: t.dim, fontSize: 10.5, fontWeight: '800', letterSpacing: 1.8 },
  mockAmt: { color: t.text, fontSize: 38, fontWeight: '800', letterSpacing: -1.2 },
  mockMerchant: { color: t.mid, fontWeight: '700', marginBottom: 12 },
  mockGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, justifyContent: 'center' },
  mockCell: { width: 104, height: 40, borderRadius: 14, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center' },
  mockCellText: { fontWeight: '800', fontSize: 13 },
  lock: { position: 'absolute', right: 6, top: 18, width: 52, height: 52, borderRadius: 26, backgroundColor: '#fbbf24', alignItems: 'center', justifyContent: 'center' },
  badge: { position: 'absolute', width: 54, height: 54, borderRadius: 27, backgroundColor: t.accent, alignItems: 'center', justifyContent: 'center', borderWidth: 4, borderColor: t.bg },
  title: { color: t.text, fontSize: 36, fontWeight: '800', letterSpacing: -1.1, lineHeight: 40, marginTop: 8 },
  text: { color: t.dim, fontSize: 16, lineHeight: 23, marginTop: 14 },
  bottom: { paddingHorizontal: 24, paddingBottom: 16, gap: 18 },
  dots: { flexDirection: 'row', gap: 7, justifyContent: 'center' },
  dot: { width: 7, height: 7, borderRadius: 4, backgroundColor: t.fill2 },
  dotOn: { width: 24, backgroundColor: t.accent },
  cta: { height: 58, borderRadius: 20, backgroundColor: t.btn, alignItems: 'center', justifyContent: 'center' },
  ctaText: { color: t.onBtn, fontWeight: '800', fontSize: 17 },
});
