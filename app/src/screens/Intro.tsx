import React, { useEffect, useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, { Extrapolation, interpolate, useAnimatedScrollHandler, useAnimatedStyle, useSharedValue, type SharedValue } from 'react-native-reanimated';
import { Bell, BellRing, Check, Layers, Smartphone, type LucideIcon } from 'lucide-react-native';
import * as Haptics from 'expo-haptics';
import { mono, onPaper, useStyles, useTheme, type Theme } from '../theme';
import { Barcode, Btn, Cap, Leader, Mark, Rule, Slip, Stamp, Text } from '../ui';

const SLIDES = [
  { title: 'Every rupee,\ntagged.', text: 'Tally has one job: make sure no payment goes untagged. No budgets to maintain, no feeds to scroll.' },
  { title: 'It spots payments\nby itself.', text: 'GPay, PhonePe, Paytm, BHIM, CRED, super.money and bank alerts. Even the small ones banks never SMS.' },
  { title: 'Tag it before\nyou move on.', text: 'One payment at a time, one tap on a category. Paid from which account? Group bill? It takes seconds.' },
  { title: 'Nightly check.\nPrivate by design.', text: 'Before sleep, a full-screen check makes sure nothing slipped. Everything stays on this phone. Nothing is uploaded.' },
  { title: 'Four quick\npermissions.', text: 'Tally needs these to do its one job. Nothing leaves your phone.' },
];

/** A small bill for each slide. Category colours are data, so they stay fixed. */
function ArtBody({ i }: { i: number }) {
  const p = useStyles(mkSlip);
  const t = onPaper(useTheme());
  if (i === 0) return (
    <View>
      <View style={p.brand}><Mark size={22} color={t.text} /><Text style={p.brandText}>TALLY</Text></View>
      <Rule style={{ marginVertical: 10 }} />
      <Leader left="Chai" right="₹40" />
      <Leader left="Auto" right="₹120" />
      <Leader left="Rent" right="₹18,000" />
      <Rule double style={{ marginVertical: 10 }} />
      <Leader left="TOTAL" right="₹18,160" leftStyle={{ fontWeight: '700' }} rightStyle={{ fontWeight: '700' }} />
      <View style={p.stampRow}><Stamp label="ALL TAGGED" color={t.ok} tilt={-6} /></View>
    </View>
  );
  if (i === 1) return (
    <View>
      <View style={p.notif}><View style={p.notifIcon}><Bell size={20} color={t.text} /></View>
        <View style={{ flex: 1 }}><Text style={p.notifTitle}>₹240 · Blue Tokai</Text><Text style={p.notifSub}>Tap to tag it</Text></View></View>
      <Rule style={{ marginVertical: 12 }} />
      <Cap>Caught from</Cap>
      <Text style={p.apps}>GPay · PhonePe · Paytm · BHIM · CRED · super.money</Text>
      <View style={p.stampRow}><Stamp label="UNTAGGED" color={t.danger} tilt={-6} /></View>
    </View>
  );
  if (i === 2) return (
    <View>
      <Cap>You paid</Cap>
      <Text style={p.amt}>₹1,260</Text>
      <Text style={p.merchant}>Swiggy Instamart</Text>
      <Rule style={{ marginVertical: 10 }} />
      <View style={p.grid}>{[['#34d399', 'Groceries'], ['#fb923c', 'Delivery'], ['#a78bfa', 'Dining'], ['#f472b6', 'Shared']].map(([c, l], k) => (
        <View key={l} style={[p.cell, { backgroundColor: c + '30', borderColor: k === 0 ? c : c + '88' }]}>{k === 0 && <Check size={14} color={t.text} strokeWidth={3} />}<Text style={p.cellText}>{l}</Text></View>
      ))}</View>
    </View>
  );
  return (
    <View>
      <Cap>Nightly check</Cap>
      <Text style={p.amt}>10:30 pm</Text>
      <Rule style={{ marginVertical: 10 }} />
      <Leader left="Untagged" right="0" />
      <Leader left="Cash spent today?" right="ask" />
      <Leader left="Uploaded" right="never" />
      <View style={p.stampRow}><Stamp label="ON THIS PHONE" color={t.accent} tilt={-5} /></View>
      <View style={{ marginTop: 10 }}><Barcode seed="tally-private" height={26} /></View>
    </View>
  );
}

export type Perms = { access: boolean; alerts: boolean; overlay: boolean; full: boolean };
export type PermActions = { get: () => Promise<Perms>; access: () => void; alerts: () => void; overlay: () => void; full: () => void; appInfo: () => void };

const ROWS: { k: keyof Perms; icon: LucideIcon; title: string; req: boolean; why: string }[] = [
  { k: 'access', icon: Bell, title: 'Notification access', req: true, why: 'To read UPI and bank notifications (GPay, PhonePe, Paytm, BHIM, CRED, super.money). This is how even ₹20 payments get caught. Only amount and merchant are kept, never the full text.' },
  { k: 'alerts', icon: BellRing, title: 'Show alerts', req: true, why: 'So a payment pops up the moment it is detected, and a reminder stays until you tag it.' },
  { k: 'overlay', icon: Layers, title: 'Display over other apps', req: false, why: 'Optional. Lets the nightly check open over whatever you are doing, like an alarm.' },
  { k: 'full', icon: Smartphone, title: 'Full-screen alerts', req: false, why: 'Optional. Lets the nightly check take over the lock screen at your chosen time.' },
];

function PermRow({ r, ok, onAllow, last }: { r: (typeof ROWS)[number]; ok: boolean; onAllow: () => void; last: boolean }) {
  const p = useStyles(mkSlip);
  const t = onPaper(useTheme());
  const I = r.icon;
  return (
    <View>
      <View style={p.perm} accessible={ok} accessibilityLabel={ok ? `${r.title}, allowed` : undefined}>
        <View style={p.permIcon}>{ok ? <Check size={20} color={t.ok} strokeWidth={3} /> : <I size={20} color={t.text} />}</View>
        <View style={{ flex: 1 }}>
          <Text style={p.permTitle}>{r.title}{r.req ? '' : '  · optional'}</Text>
          <Text style={p.permWhy}>{r.why}</Text>
          {!ok && <Btn size="md" kind="accent" label="Allow" a11y={`Allow ${r.title}`} onPress={onAllow} style={{ alignSelf: 'flex-start', marginTop: 10 }} />}
        </View>
      </View>
      {!last && <Rule />}
    </View>
  );
}

function PermPanel({ perms, act }: { perms: Perms; act: PermActions }) {
  const t = useTheme();
  return (
    <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 8 }}>
      <Slip>{ROWS.map((r, i) => <PermRow key={r.k} r={r} ok={perms[r.k]} onAllow={act[r.k as 'access' | 'alerts' | 'overlay' | 'full']} last={i === ROWS.length - 1} />)}</Slip>
      {!perms.access && <Btn kind="ghost" size="md" label="Switch greyed out? Get help" hint="Opens App info. Use the menu at the top right, then Allow restricted settings." onPress={act.appInfo} style={{ marginTop: 14 }} />}
      <View style={{ height: 1, backgroundColor: t.bg }} />
    </ScrollView>
  );
}

function Slide({ i, x, w, perms, act }: { i: number; x: SharedValue<number>; w: number; perms: Perms; act: PermActions }) {
  const s = useStyles(mk);
  const fade = useAnimatedStyle(() => ({ opacity: interpolate(x.value, [(i - 0.6) * w, i * w, (i + 0.6) * w], [0, 1, 0], Extrapolation.CLAMP) }));
  return (
    <View style={{ width: w, paddingHorizontal: 24 }}>
      {i < 4 ? (
        <>
          <Animated.View style={[{ flex: 1.1, justifyContent: 'center', paddingHorizontal: 12 }, fade]}><Slip><ArtBody i={i} /></Slip></Animated.View>
          <Animated.View style={[{ flex: 1 }, fade]}><Cap>{`0${i + 1} / 0${SLIDES.length}`}</Cap><Text style={s.title}>{SLIDES[i].title}</Text><Text style={s.text}>{SLIDES[i].text}</Text></Animated.View>
        </>
      ) : (
        <Animated.View style={[{ flex: 1 }, fade]}>
          <Cap>{`0${i + 1} / 0${SLIDES.length}`}</Cap>
          <Text style={[s.title, { fontSize: 30, lineHeight: 36 }]}>{SLIDES[i].title}</Text><Text style={[s.text, { marginBottom: 14, marginTop: 8 }]}>{SLIDES[i].text}</Text>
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
    setIdx(idx + 1); // don't wait for the scroll-end event: Next must always advance
    ref.current?.scrollTo({ x: (idx + 1) * width, animated: true });
  };
  return (
    <View style={s.wrap}>
      <View style={s.top}>{!last ? <Pressable onPress={() => { setIdx(SLIDES.length - 1); ref.current?.scrollTo({ x: (SLIDES.length - 1) * width, animated: true }); }} style={s.skipBtn} accessibilityRole="button"><Text style={s.skip}>{firstRun ? 'Skip to permissions' : 'Skip'}</Text></Pressable> : <View />}</View>
      <Animated.ScrollView ref={ref} horizontal pagingEnabled showsHorizontalScrollIndicator={false} onScroll={onScroll} scrollEventThrottle={16} style={{ flex: 1 }}
        onMomentumScrollEnd={e => setIdx(Math.round(e.nativeEvent.contentOffset.x / width))}>
        {SLIDES.map((_, i) => <Slide key={i} i={i} x={x} w={width} perms={perms} act={act} />)}
      </Animated.ScrollView>
      <View style={s.bottom}>
        <View style={s.dots} accessibilityLabel={`Page ${idx + 1} of ${SLIDES.length}`}>{SLIDES.map((_, i) => <View key={i} style={[s.dot, i === idx && s.dotOn]} />)}</View>
        <Btn label={blocked ? 'Allow the first two to continue' : last ? (firstRun ? 'Get started' : 'Done') : 'Next'} disabled={blocked} onPress={next} />
      </View>
    </View>
  );
}

const mk = (t: Theme) => StyleSheet.create({
  wrap: { flex: 1 },
  top: { minHeight: 52, paddingHorizontal: 24, alignItems: 'flex-end', justifyContent: 'center' },
  skipBtn: { minHeight: 48, justifyContent: 'center', paddingLeft: 16 },
  skip: { color: t.dim, fontFamily: mono, fontWeight: '600', fontSize: 12.5, letterSpacing: 1.4, textTransform: 'uppercase' },
  title: { color: t.text, fontSize: 34, fontWeight: '600', letterSpacing: -1, lineHeight: 40, marginTop: 8 },
  text: { color: t.dim, fontSize: 15.5, lineHeight: 23, marginTop: 14 },
  bottom: { paddingHorizontal: 24, paddingBottom: 16, gap: 16 },
  dots: { flexDirection: 'row', gap: 6, justifyContent: 'center' },
  dot: { width: 14, height: 4, backgroundColor: t.fill2 },
  dotOn: { width: 30, backgroundColor: t.accent },
});
const mkSlip = (t0: Theme) => { const t = onPaper(t0); return StyleSheet.create({
  brand: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  brandText: { color: t.text, fontFamily: mono, fontWeight: '700', letterSpacing: 4, fontSize: 15 },
  stampRow: { alignItems: 'flex-end', marginTop: 12 },
  notif: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  notifIcon: { width: 42, height: 42, borderRadius: 4, borderWidth: 1.5, borderColor: t.line2, alignItems: 'center', justifyContent: 'center' },
  notifTitle: { color: t.text, fontFamily: mono, fontWeight: '700', fontSize: 15 },
  notifSub: { color: t.dim, fontSize: 13, marginTop: 2 },
  apps: { color: t.text, fontSize: 14, lineHeight: 21, marginTop: 6 },
  amt: { color: t.text, fontSize: 40, fontWeight: '600', letterSpacing: -1.5, fontFamily: mono },
  merchant: { color: t.mid, fontWeight: '600', fontSize: 15 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  cell: { flexGrow: 1, flexBasis: '45%', minHeight: 44, borderRadius: 6, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center', flexDirection: 'row', gap: 6 },
  cellText: { color: t.text, fontWeight: '600', fontSize: 13.5 },
  perm: { flexDirection: 'row', gap: 12, paddingVertical: 14 },
  permIcon: { width: 40, height: 40, borderRadius: 4, borderWidth: 1.5, borderColor: t.line2, alignItems: 'center', justifyContent: 'center' },
  permTitle: { color: t.text, fontWeight: '700', fontSize: 15 },
  permWhy: { color: t.dim, fontSize: 12.5, lineHeight: 18, marginTop: 3 },
}); };
