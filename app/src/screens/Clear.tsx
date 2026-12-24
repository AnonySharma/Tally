import React, { useEffect, useMemo, useRef, useState } from 'react';
import { BackHandler, FlatList, PanResponder, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { BarChart3, ChevronRight, History, Plus, Settings, X } from 'lucide-react-native';
import Animated, { FadeIn } from 'react-native-reanimated';
import * as Haptics from 'expo-haptics';
import type { Account, Txn } from '../../modules/tally-capture/src';
import { BalanceCards, useKeyboardReveal } from '../components/BalanceCards';
import { PaymentRow } from '../components/PaymentRow';
import { mine } from '../accounts';
import { budgetRows } from '../budgets';
import { defaultMonth, monthBill, monthLabel, monthOf, sameMonth } from '../summary';
import { ICONS, tagIn, useConfig } from '../config';
import { mono, useStyles, useTheme, type Theme } from '../theme';
import { rupees } from '../format';
import { Barcode, Cap, IconBtn, Leader, Mark, Rule, Slip, Stamp, Text } from '../ui';

type Props = {
  recent: Txn[]; txns: Txn[]; accounts: Account[];
  onEdit: (t: Txn) => void; onAdd: (sectionId?: string) => void;
  onSettings: () => void; onInsights: () => void; onHistory: () => void; onSummary: () => void; onBalance: (id: string, bal: number) => void;
};

/** Shown when nothing is waiting: a stack of bills on the desk. The earlier list exists only so a mis-tap can be fixed. */
export function Clear({ recent, txns, accounts, onEdit, onAdd, onSettings, onInsights, onHistory, onSummary, onBalance }: Props) {
  const s = useStyles(mk);
  const t = useTheme();
  const { config } = useConfig();
  const [menu, setMenu] = useState(false);
  const list = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const box = useRef<React.ComponentRef<typeof View>>(null);
  // Hold-and-slide: the section under the finger while it is still down after the long-press.
  const [hot, setHot] = useState<string | null>(null);
  const hotRef = useRef<string | null>(null);
  const held = useRef(false);        // long-press fired, finger still down
  const captured = useRef(false);    // this gesture is now driven by the pan responder
  const moved = useRef(false);       // finger left the button
  const lastY = useRef(0);
  const rects = useRef<Record<string, { y: number; h: number }>>({});   // option positions inside the scroll content
  const vp = useRef({ top: 0, h: 0 });                                  // scroll viewport in window coordinates
  const off = useRef(0);             // scroll offset
  const content = useRef(0);         // scroll content height
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);
  const onAddRef = useRef(onAdd);
  onAddRef.current = onAdd;
  const d0 = new Date(); d0.setHours(0, 0, 0, 0);
  const todays = txns.filter(x => x.tag && x.ts >= d0.getTime()).sort((a, b) => b.ts - a.ts);
  const todayIds = new Set(todays.map(x => x.id));
  const earlier = recent.filter(x => !todayIds.has(x.id));
  const rows = budgetRows(txns, config).slice(0, 4);
  // The first week of a month, last month's bill is ready.
  const bill = useMemo(() => {
    const now = new Date();
    if (now.getDate() > 7) return null;
    const m = defaultMonth(txns, now);
    if (sameMonth(m, monthOf(now))) return null;
    const b = monthBill(txns, accounts, config, m, now);
    return b.d.count > 0 ? { label: monthLabel(m), spent: b.d.spent } : null;
  }, [txns, accounts, config]);

  const measure = () => box.current?.measureInWindow((_x, y, _w, h) => { vp.current = { top: y, h }; });
  const pick = (y: number) => {
    const v = vp.current;
    if (y < v.top || y > v.top + v.h) return null;
    const cy = y - v.top + off.current;
    for (const [id, r] of Object.entries(rects.current)) if (cy >= r.y - 4 && cy <= r.y + r.h + 4) return id;
    return null;
  };
  const track = (y: number) => {
    lastY.current = y;
    const id = pick(y);
    if (id !== hotRef.current) { hotRef.current = id; setHot(id); if (id) Haptics.selectionAsync().catch(() => {}); }
  };
  const stop = () => { if (timer.current) { clearInterval(timer.current); timer.current = null; } };
  const finish = (commit: boolean) => {
    stop();
    const id = hotRef.current, wasMoved = moved.current;
    hotRef.current = null; setHot(null); held.current = false; captured.current = false; moved.current = false;
    if (commit && id) { setMenu(false); onAddRef.current(id); }
    else if (!commit || wasMoved) setMenu(false);   // released away from every option, or cancelled; a hold that never left the button keeps the menu open
  };
  const pan = useMemo(() => PanResponder.create({
    onMoveShouldSetPanResponderCapture: () => held.current,
    onPanResponderTerminationRequest: () => false,
    onPanResponderGrant: () => { captured.current = true; moved.current = false; measure(); stop(); timer.current = setInterval(() => {
      // Near the top or bottom edge of a long list, keep scrolling so every section stays reachable.
      const v = vp.current; if (!v.h) return;
      const y = lastY.current, edge = 48;
      const d = y < v.top + edge ? -Math.ceil((v.top + edge - y) / 5) : y > v.top + v.h - edge ? Math.ceil((y - (v.top + v.h - edge)) / 5) : 0;
      if (!d) return;
      const n = Math.min(Math.max(0, content.current - v.h), Math.max(0, off.current + d));
      if (n !== off.current) { off.current = n; list.current?.scrollTo({ y: n, animated: false }); track(y); }
    }, 16); },
    onPanResponderMove: (_e, g) => { if (Math.hypot(g.dx, g.dy) > 24) moved.current = true; track(g.moveY); },
    onPanResponderRelease: () => finish(true),
    onPanResponderTerminate: () => finish(false),
  }), []);
  useEffect(() => stop, []);
  useEffect(() => { if (!menu) { held.current = false; rects.current = {}; } }, [menu]);

  // The menu is a layer of its own: hardware Back closes it before anything else.
  useEffect(() => {
    if (!menu) return;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => { setMenu(false); return true; });
    return () => sub.remove();
  }, [menu]);

  const flat = useRef<FlatList<Txn>>(null);
  const kb = useKeyboardReveal(y => flat.current?.scrollToOffset({ offset: y, animated: true }));

  return (
    <View ref={kb.box} collapsable={false} style={s.wrap}>
      <FlatList
        ref={flat}
        onScroll={kb.onScroll}
        scrollEventThrottle={16}
        data={earlier}
        keyExtractor={x => x.id}
        contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 130 + kb.pad }}
        ListHeaderComponent={
          <View>
            <View style={s.bar}>
              <View style={s.brandRow}><Mark size={26} color={t.text} /><Text style={s.brand} accessibilityRole="header">TALLY</Text></View>
              <View style={s.icons}>
                <IconBtn icon={History} label="History and search" onPress={onHistory} />
                <IconBtn icon={BarChart3} label="Insights" onPress={onInsights} />
                <IconBtn icon={Settings} label="Settings" onPress={onSettings} />
              </View>
            </View>
            <Slip style={s.slip}><TodayBill todays={todays} onEdit={onEdit} /></Slip>
            {bill && <Slip style={s.slip}><BillLink label={bill.label} spent={bill.spent} onPress={onSummary} /></Slip>}
            <Slip style={s.slip}><BalanceCards accounts={accounts} txns={txns} onUpdate={onBalance} onEditStart={kb.reveal} /></Slip>
            {rows.length > 0 && <Slip style={s.slip}><BudgetsBill rows={rows} /></Slip>}
            {earlier.length > 0 && <Cap style={s.section}>Earlier · tap to fix a tag</Cap>}
          </View>
        }
        renderItem={({ item }) => <PaymentRow txn={item} onPress={onEdit} />}
      />
      {menu && (
        <Animated.View entering={FadeIn.duration(140)} style={StyleSheet.absoluteFill}>
          <Pressable style={s.scrim} onPress={() => setMenu(false)} accessibilityRole="button" accessibilityLabel="Close menu" />
          <View style={s.dial} pointerEvents="box-none">
            <View ref={box} onLayout={measure} collapsable={false}>
            <ScrollView ref={list} style={{ maxHeight: 440, flexGrow: 0 }} contentContainerStyle={{ gap: 8, alignItems: 'flex-end' }} showsVerticalScrollIndicator={false}
              scrollEventThrottle={16} onScroll={e => { off.current = e.nativeEvent.contentOffset.y; }}
              onContentSizeChange={(_w, h) => { content.current = h; off.current = Math.max(0, h - vp.current.h); list.current?.scrollToEnd({ animated: false }); }}>
              <View style={s.dialHead}><Text style={s.dialCap}>ADD TO SECTION</Text></View>
              {[...config.sections].reverse().map(sec => {
                const first = tagIn(config, sec.tags[0]); const Icon = ICONS[first?.icon ?? 'dots'] ?? ICONS.dots;
                return (
                  <Pressable key={sec.id} onPress={() => { setMenu(false); onAdd(sec.id); }} style={[s.opt, hot === sec.id && s.optHot]} accessibilityRole="button" accessibilityLabel={`Add a payment to ${sec.name}`}
                    onLayout={e => { rects.current[sec.id] = { y: e.nativeEvent.layout.y, h: e.nativeEvent.layout.height }; }}>
                    <Text style={[s.optText, hot === sec.id && s.optTextHot]} numberOfLines={1}>{sec.name}</Text>
                    <View style={[s.optIcon, { backgroundColor: (first?.color ?? t.accent) + '33' }]}><Icon size={18} color={first?.color ?? t.accent} strokeWidth={2.3} /></View>
                  </Pressable>
                );
              })}
            </ScrollView>
            </View>
          </View>
        </Animated.View>
      )}
      <View style={s.fabBox} {...pan.panHandlers}>
      <Pressable
        onPress={() => (menu ? setMenu(false) : onAdd())}
        onLongPress={() => { Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {}); held.current = true; setMenu(true); }} delayLongPress={350}
        onPressOut={() => { if (!captured.current) held.current = false; }}
        accessibilityRole="button" accessibilityLabel={menu ? 'Close menu' : 'Add a payment'} accessibilityHint="Hold to pick a section first"
        accessibilityActions={[{ name: 'longpress', label: 'Choose a section' }]} onAccessibilityAction={() => setMenu(true)}
        style={({ pressed }) => [s.fab, pressed && { opacity: 0.85 }]}>
        {menu ? <X size={28} color={t.onAccent} strokeWidth={2.6} /> : <Plus size={30} color={t.onAccent} strokeWidth={2.6} />}
      </Pressable>
      </View>
    </View>
  );
}

/** Today's receipt. Rendered on paper, so it reads ink colours. */
function TodayBill({ todays, onEdit }: { todays: Txn[]; onEdit: (t: Txn) => void }) {
  const s = useStyles(mkSlip);
  const t = useTheme();
  const d = new Date();
  const date = d.toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' }).toUpperCase();
  const shown = todays.slice(0, 5);
  const total = todays.reduce((n, x) => n + mine(x), 0);
  const serial = `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}-${String(todays.length).padStart(3, '0')}`;
  return (
    <View>
      <View style={s.head}><Text style={s.rBrand}>TALLY</Text><Text style={s.rDate}>{date}</Text></View>
      <Rule style={{ marginVertical: 8 }} />
      {shown.length === 0 && <Text style={s.empty}>no payments yet today</Text>}
      {shown.map(x => (
        <Pressable key={x.id} onPress={() => onEdit(x)} style={s.line} accessibilityRole="button" accessibilityLabel={`${x.merchant}, ${rupees(mine(x))}. Change tag`}>
          <Leader left={x.merchant} right={rupees(mine(x))} />
        </Pressable>
      ))}
      {todays.length > shown.length && <Text style={s.more}>+ {todays.length - shown.length} more</Text>}
      <Rule double style={{ marginTop: 8, marginBottom: 6 }} />
      <Leader left="TOTAL" right={rupees(total)} leftStyle={s.totalL} rightStyle={s.totalR} size={16} />
      <View style={s.status}>
        <Text style={s.statusText}>{todays.length} tagged · nothing waiting</Text>
        <Stamp label="ALL TAGGED" color={t.ok} tilt={-5} />
      </View>
      <Rule style={{ marginTop: 14, marginBottom: 10 }} />
      <Barcode seed={serial} height={30} />
      <Text style={s.serial}>No. {serial}</Text>
    </View>
  );
}

/** A line on the desk, first week of the month: last month's bill is ready. */
function BillLink({ label, spent, onPress }: { label: string; spent: number; onPress: () => void }) {
  const s = useStyles(mkSlip);
  const t = useTheme();
  return (
    <Pressable onPress={onPress} style={s.billLink} accessibilityRole="button" accessibilityLabel={`${label} bill, ${rupees(spent)} spent. Open`}>
      <View style={{ flex: 1 }}>
        <Cap>{label} bill is ready</Cap>
        <Text style={s.billVal}>{rupees(spent)} spent</Text>
      </View>
      <ChevronRight size={20} color={t.dim} />
    </Pressable>
  );
}

function BudgetsBill({ rows }: { rows: ReturnType<typeof budgetRows> }) {
  const s = useStyles(mkSlip);
  const t = useTheme();
  return (
    <View>
      <Cap>Budgets this month</Cap>
      <Rule style={{ marginVertical: 8 }} />
      {rows.map(b => {
        const col = b.pct >= 1 ? t.danger : b.pct >= 0.8 ? t.amber : b.color ?? t.accent;
        return (
          <View key={`${b.kind}:${b.id}`} style={s.bud} accessible accessibilityLabel={`${b.name} ${b.kind === 'sec' ? 'section' : 'category'} budget: ${rupees(b.spent)} of ${rupees(b.limit)}, ${Math.round(b.pct * 100)} percent`}>
            <View style={s.budTop}>
              <Text style={s.budName} numberOfLines={1}>{b.name}</Text>
              {b.kind === 'sec' && <Text style={s.kind}>SECTION</Text>}
              <Text style={[s.budVal, { color: col }]}>{rupees(b.spent)} / {rupees(b.limit)}</Text>
            </View>
            <View style={s.track}><View style={{ height: 6, width: `${Math.min(100, b.pct * 100)}%`, backgroundColor: col }} /></View>
          </View>
        );
      })}
    </View>
  );
}

const mkSlip = (t: Theme) => StyleSheet.create({
  head: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' },
  rBrand: { color: t.text, fontFamily: mono, fontWeight: '700', fontSize: 15, letterSpacing: 3.5 },
  rDate: { color: t.dim, fontFamily: mono, fontWeight: '600', fontSize: 12, letterSpacing: 1.4 },
  empty: { color: t.dim, fontFamily: mono, fontSize: 13, paddingVertical: 10 },
  line: { minHeight: 36, justifyContent: 'center' },
  more: { color: t.dim, fontFamily: mono, fontSize: 12, marginTop: 2 },
  totalL: { fontFamily: mono, fontWeight: '700', letterSpacing: 1.6 },
  totalR: { fontSize: 18, fontWeight: '700' },
  status: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 12 },
  statusText: { color: t.dim, fontFamily: mono, fontSize: 12.5, flex: 1 },
  serial: { color: t.faint, fontFamily: mono, fontSize: 11, letterSpacing: 2, textAlign: 'center', marginTop: 6 },
  billLink: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 48 },
  billVal: { color: t.text, fontFamily: mono, fontWeight: '700', fontSize: 17, marginTop: 4 },
  bud: { marginBottom: 12 },
  budTop: { flexDirection: 'row', alignItems: 'baseline', gap: 8 },
  budName: { color: t.text, fontWeight: '600', fontSize: 14.5, flexShrink: 1 },
  kind: { color: t.faint, fontFamily: mono, fontSize: 10, fontWeight: '700', letterSpacing: 1.4, flex: 1 },
  budVal: { fontFamily: mono, fontWeight: '700', fontSize: 12.5, marginLeft: 'auto' },
  track: { height: 6, backgroundColor: t.fill2, marginTop: 6 },
});

const mk = (t: Theme) => StyleSheet.create({
  wrap: { flex: 1, backgroundColor: t.bg },
  bar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingTop: 8, paddingBottom: 16 },
  brandRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  brand: { color: t.text, fontFamily: mono, fontWeight: '700', fontSize: 20, letterSpacing: 5 },
  icons: { flexDirection: 'row', gap: 10 },
  slip: { marginBottom: 18 },
  section: { marginTop: 4, marginBottom: 8 },
  scrim: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: t.scrim },
  dial: { position: 'absolute', right: 16, bottom: 104, alignItems: 'flex-end' },
  dialHead: { alignSelf: 'flex-end', paddingHorizontal: 4, paddingBottom: 2 },
  dialCap: { color: t.isDark ? t.text : t.paper, fontFamily: mono, fontWeight: '700', fontSize: 11.5, letterSpacing: 2 },
  opt: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 52, paddingLeft: 18, paddingRight: 6, borderRadius: 6, backgroundColor: t.paper },
  optHot: { backgroundColor: t.accent },
  optTextHot: { color: t.onAccent },
  optText: { color: t.ink, fontWeight: '600', fontSize: 15.5, maxWidth: 230 },
  optIcon: { width: 40, height: 40, borderRadius: 4, alignItems: 'center', justifyContent: 'center' },
  fabBox: { position: 'absolute', right: 16, bottom: 22, width: 64, height: 64 },
  fab: { width: 64, height: 64, borderRadius: 8, backgroundColor: t.accent, alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderColor: t.bg },
});
