import React, { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Switch, Text, View } from 'react-native';
import { ArrowDownRight, ArrowUpRight, ChevronLeft } from 'lucide-react-native';
import Animated, { FadeIn } from 'react-native-reanimated';
import type { Account, Txn } from '../../modules/tally-capture/src';
import { ICONS, tagIn, useConfig } from '../config';
import { compute, subscriptions, type Period } from '../insights';
import { rupees } from '../format';
import { Badge } from '../components/AccountsEditor';
import { mono, useStyles, useTheme, type Theme } from '../theme';
import { Torn, receipt } from '../components/Torn';
import { Donut, Legend, type Slice } from '../components/Donut';
import { bankStyle } from '../accounts';

const PERIODS: { id: Period; label: string }[] = [{ id: 'month', label: 'This month' }, { id: '30d', label: '30 days' }, { id: 'all', label: 'All time' }];
const short = (n: number) => (n >= 100000 ? `${(n / 100000).toFixed(1)}L` : n >= 1000 ? `${(n / 1000).toFixed(n >= 10000 ? 0 : 1)}k` : String(Math.round(n)));

export function Insights({ txns, accounts, onClose, onSettle }: { txns: Txn[]; accounts: Account[]; onClose: () => void; onSettle: (ids: string[], settled: boolean) => void }) {
  const s = useStyles(mk);
  const t = useTheme();
  const { config } = useConfig();
  const [period, setPeriod] = useState<Period>('month');
  const [moves, setMoves] = useState(false);
  const subs = useMemo(() => subscriptions(txns), [txns]);
  const d = useMemo(() => compute(txns, accounts, config, period, moves), [txns, accounts, config, period, moves]);
  const maxBar = Math.max(1, ...d.bars.map(b => b.v));
  const maxCat = Math.max(1, d.cats[0]?.v ?? 1);
  const delta = d.prev && d.prev > 0 ? ((d.spent - d.prev) / d.prev) * 100 : null;
  const hasMoves = config.sections.some(x => x.name === 'Money Moves');
  const catSlices: Slice[] = useMemo(() => {
    const top = d.cats.slice(0, 6).map(c => { const tg = tagIn(config, c.key as string); return { value: c.v, color: tg?.color ?? t.dim, label: tg?.label ?? String(c.key) }; });
    const rest = d.cats.slice(6).reduce((n, c) => n + c.v, 0);
    return rest > 0 ? [...top, { value: rest, color: t.faint, label: 'Everything else' }] : top;
  }, [d.cats, config, t]);
  const acctSlices: Slice[] = d.byAccount.map(a => ({ value: a.v, color: a.acct ? bankStyle(a.acct.name, a.acct.kind).color : t.faint, label: a.acct?.name ?? 'Unknown' }));
  const row = (_i: number) => FadeIn.duration(180);

  return (
    <View style={s.wrap}>
      <View style={s.top}>
        <Pressable onPress={onClose} style={s.back} accessibilityLabel="Back"><ChevronLeft size={22} color={t.text} /></Pressable>
        <Text style={s.h1}>Insights</Text>
      </View>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 40 }}>
        <View style={s.seg}>
          {PERIODS.map(p => (
            <Pressable key={p.id} onPress={() => setPeriod(p.id)} style={[s.segItem, period === p.id && s.segOn]} accessibilityState={{ selected: period === p.id }}>
              <Text style={[s.segText, period === p.id && { color: t.onBtn }]}>{p.label}</Text>
            </Pressable>
          ))}
        </View>

        <Animated.View entering={row(0)} style={s.heroWrap}>
          <View style={s.hero}>
            <Text style={s.kicker}>YOU SPENT</Text>
            <Text style={s.big} adjustsFontSizeToFit numberOfLines={1}>{rupees(d.spent)}</Text>
            <View style={s.heroRow}>
              {delta != null && (
                <View style={[s.pill, { backgroundColor: (delta > 0 ? t.danger : t.ok) + '1f' }]}>
                  {delta > 0 ? <ArrowUpRight size={14} color={t.danger} /> : <ArrowDownRight size={14} color={t.ok} />}
                  <Text style={[s.pillText, { color: delta > 0 ? t.danger : t.ok }]}>{Math.abs(Math.round(delta))}% vs {period === 'month' ? 'last month' : 'prior 30 days'}</Text>
                </View>
              )}
              <Text style={s.heroSub}>{d.count} payments · {rupees(d.perDay)}/day</Text>
            </View>
          </View>
        </Animated.View>

        {hasMoves && (
          <View style={s.toggle}><Text style={s.toggleText}>Include transfers, EMI and cash withdrawals</Text><Switch value={moves} onValueChange={setMoves} trackColor={{ false: t.fill2, true: t.accent }} thumbColor="#fff" /></View>
        )}

        {d.count === 0 ? (
          <View style={s.empty}><Text style={s.emptyText}>No tagged payments in this period yet.</Text></View>
        ) : (
          <>
            <Animated.View entering={row(1)} style={s.card}>
              <Text style={s.cardTitle}>Daily spend</Text>
              <View style={s.chart}>
                {d.bars.map((b, i) => (
                  <View key={b.day} style={s.barCol}>
                    <View style={[s.bar, { height: Math.max(3, (b.v / maxBar) * 96), backgroundColor: i === d.bars.length - 1 ? t.accent : t.accent + '66' }]} />
                  </View>
                ))}
              </View>
              <View style={s.axis}><Text style={s.axisText}>{new Date(d.bars[0].day).getDate()}/{new Date(d.bars[0].day).getMonth() + 1}</Text><Text style={s.axisText}>peak {rupees(maxBar)}</Text><Text style={s.axisText}>today</Text></View>
            </Animated.View>

            <Animated.View entering={row(2)} style={s.card}>
              <Text style={s.cardTitle}>Where it went</Text>
              <View style={s.pie}><Donut slices={catSlices} centre={rupees(d.spent)} caption="SPENT" /><Legend slices={catSlices} total={d.spent} /></View>
              {d.cats.slice(0, 8).map(c => {
                const tag = tagIn(config, c.key as string); const I = ICONS[tag?.icon ?? 'dots'] ?? ICONS.dots; const col = tag?.color ?? t.dim;
                return (
                  <View key={String(c.key)} style={s.catRow}>
                    <View style={[s.catIcon, { backgroundColor: col + '26' }]}><I size={17} color={col} /></View>
                    <View style={{ flex: 1 }}>
                      <View style={s.catTop}><Text style={s.catName} numberOfLines={1}>{tag?.label ?? String(c.key)}</Text><Text style={s.catVal}>{rupees(c.v)}</Text></View>
                      <View style={s.track}><View style={[s.fill, { width: `${(c.v / maxCat) * 100}%`, backgroundColor: col }]} /></View>
                      <Text style={s.catMeta}>{Math.round((c.v / d.spent) * 100)}% · {c.n} payment{c.n > 1 ? 's' : ''}{period === 'month' && config.budgets[String(c.key)] ? ` · ${Math.round((c.v / config.budgets[String(c.key)]) * 100)}% of ${rupees(config.budgets[String(c.key)])} budget` : ''}</Text>
                    </View>
                  </View>
                );
              })}
              {d.cats.length > 8 && <Text style={s.more}>+ {d.cats.length - 8} more categories</Text>}
            </Animated.View>

            {d.groups.length > 0 && (
              <Animated.View entering={row(3)} style={s.card}>
                <Text style={s.cardTitle}>Group bills</Text>
                <Text style={s.cardSub}>{d.owed > 0 ? `${rupees(d.owed)} still to get back from others` : 'Everyone has paid you back'}</Text>
                {d.groups.map(g => (
                  <View key={g.name} style={s.gRow}>
                    <View style={{ flex: 1 }}><Text style={s.catName}>{g.name}</Text><Text style={s.catMeta}>You paid {rupees(g.paid)} · your part {rupees(g.mine)}{g.back > 0 ? ` · ${rupees(g.back)} repaid` : ''}</Text></View>
                    {g.owed > 0 ? (
                      <View style={{ alignItems: 'flex-end', gap: 6 }}>
                        <Text style={[s.catVal, { color: t.pink }]}>{rupees(g.owed)}</Text>
                        <Pressable onPress={() => onSettle(g.openIds, true)} style={[s.chip, { backgroundColor: t.accent }]} accessibilityLabel={`Mark ${g.name} settled`}><Text style={[s.chipText, { color: t.onAccent }]}>Mark settled</Text></Pressable>
                      </View>
                    ) : (
                      <Pressable onPress={() => onSettle(g.settledIds, false)} style={[s.chip, { backgroundColor: t.fill }]} accessibilityLabel={`Undo settled for ${g.name}`}><Text style={[s.chipText, { color: t.mid }]}>Settled · undo</Text></Pressable>
                    )}
                  </View>
                ))}
              </Animated.View>
            )}

            <Animated.View entering={row(4)} style={s.card}>
              <Text style={s.cardTitle}>Paid from</Text>
              {d.byAccount.length > 1 && <View style={s.pie}><Donut slices={acctSlices} size={120} stroke={16} centre={String(d.byAccount.length)} caption="ACCOUNTS" /><Legend slices={acctSlices} total={d.byAccount.reduce((n, a) => n + a.v, 0)} /></View>}
              {d.byAccount.map(a => (
                <View key={String(a.key)} style={s.gRow}>
                  {a.acct ? <Badge name={a.acct.name} kind={a.acct.kind} size={36} /> : <View style={{ width: 36 }} />}
                  <View style={{ flex: 1 }}><Text style={s.catName}>{a.acct?.name ?? 'Unknown'}</Text><Text style={s.catMeta}>{a.n} payments</Text></View>
                  <Text style={s.catVal}>{rupees(a.v)}</Text>
                </View>
              ))}
            </Animated.View>

            {d.merchants.length > 0 && (
              <Animated.View entering={row(5)} style={s.card}>
                <Text style={s.cardTitle}>Top places</Text>
                {d.merchants.map((m, i) => (
                  <View key={String(m.key)} style={s.gRow}>
                    <Text style={s.rank}>{i + 1}</Text>
                    <View style={{ flex: 1 }}><Text style={s.catName} numberOfLines={1}>{String(m.key)}</Text><Text style={s.catMeta}>{m.n} time{m.n > 1 ? 's' : ''}</Text></View>
                    <Text style={s.catVal}>{rupees(m.v)}</Text>
                  </View>
                ))}
              </Animated.View>
            )}
            {subs.length > 0 && (
              <Animated.View entering={row(6)} style={s.card}>
                <Text style={s.cardTitle}>Repeating charges</Text>
                <Text style={s.cardSub}>About {rupees(subs.reduce((n, x) => n + x.perMonth, 0))} a month, based on your history</Text>
                {subs.map(x => (
                  <View key={x.merchant} style={s.gRow}>
                    <View style={{ flex: 1 }}><Text style={s.catName} numberOfLines={1}>{x.merchant}</Text><Text style={s.catMeta}>{rupees(x.amount)} every {x.every} · next around {new Date(x.next).getDate()}/{new Date(x.next).getMonth() + 1}</Text></View>
                    <Text style={s.catVal}>{rupees(x.perMonth)}</Text>
                  </View>
                ))}
              </Animated.View>
            )}
            {d.biggest && <Text style={s.foot}>Biggest single spend: {rupees(d.biggest.share ?? d.biggest.amount)} at {d.biggest.merchant}</Text>}
          </>
        )}
      </ScrollView>
    </View>
  );
}

const mk = (t: Theme, R = receipt(t)) => StyleSheet.create({
  wrap: { flex: 1, paddingHorizontal: 18 },
  top: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingTop: 12, paddingBottom: 14 },
  back: { width: 40, height: 40, borderRadius: 8, backgroundColor: t.fill, alignItems: 'center', justifyContent: 'center' },
  h1: { color: t.text, fontSize: 24, fontFamily: mono, fontWeight: '700', letterSpacing: 1, textTransform: 'uppercase' },
  seg: { flexDirection: 'row', padding: 3, borderRadius: 10, backgroundColor: t.fill, marginBottom: 14 },
  segItem: { flex: 1, height: 34, borderRadius: 8, alignItems: 'center', justifyContent: 'center' },
  segOn: { backgroundColor: t.btn },
  segText: { color: t.dim, fontWeight: '800', fontSize: 13 },
  heroWrap: { borderRadius: 4 },
  hero: { borderRadius: 4, padding: 20, backgroundColor: R.paper },
  kicker: { color: R.ink2, fontSize: 12, fontFamily: mono, fontWeight: '700', letterSpacing: 3 },
  big: { color: R.ink, fontSize: 48, fontWeight: '800', letterSpacing: -2, marginVertical: 4, fontFamily: mono },
  heroRow: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 10 },
  pill: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 10, height: 26, borderRadius: 13 },
  pillText: { fontSize: 12.5, fontWeight: '800' },
  heroSub: { color: R.ink2, fontFamily: mono, fontSize: 13.5, fontWeight: '600' },
  toggle: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 12, paddingHorizontal: 4 },
  toggleText: { color: t.dim, fontSize: 13, fontWeight: '600', flex: 1, paddingRight: 10 },
  empty: { marginTop: 30, alignItems: 'center' },
  emptyText: { color: t.dim, fontWeight: '600' },
  card: { marginTop: 26, paddingTop: 14, borderTopWidth: 1, borderTopColor: t.line2 },
  cardTitle: { color: t.accent, fontSize: 12, fontFamily: mono, fontWeight: '700', letterSpacing: 2.5, textTransform: 'uppercase', marginBottom: 14 },
  cardSub: { color: t.dim, fontSize: 13, marginTop: -6, marginBottom: 10 },
  pie: { flexDirection: 'row', alignItems: 'center', gap: 16, marginBottom: 16 },
  chart: { flexDirection: 'row', alignItems: 'flex-end', height: 100, gap: 3 },
  barCol: { flex: 1, justifyContent: 'flex-end' },
  bar: { borderRadius: 3 },
  axis: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 8 },
  axisText: { color: t.faint, fontSize: 11.5, fontWeight: '700' },
  catRow: { flexDirection: 'row', gap: 12, marginBottom: 14 },
  catIcon: { width: 34, height: 34, borderRadius: 8, alignItems: 'center', justifyContent: 'center' },
  catTop: { flexDirection: 'row', justifyContent: 'space-between', gap: 8 },
  catName: { color: t.text, fontSize: 14.5, fontWeight: '700', flexShrink: 1 },
  catVal: { color: t.text, fontSize: 14, fontWeight: '700', fontFamily: mono },
  track: { height: 6, borderRadius: 3, backgroundColor: t.fill, marginTop: 6, overflow: 'hidden' },
  fill: { height: 6, borderRadius: 3 },
  catMeta: { color: t.dim, fontSize: 12, marginTop: 4, fontWeight: '600' },
  more: { color: t.dim, fontSize: 12.5, fontWeight: '700', textAlign: 'center' },
  chip: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 12 },
  chipText: { fontSize: 12, fontWeight: '800' },
  gRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 8 },
  rank: { width: 26, color: t.faint, fontWeight: '800', fontSize: 15, textAlign: 'center' },
  foot: { color: t.dim, fontSize: 13, textAlign: 'center', marginTop: 18, fontWeight: '600' },
});
