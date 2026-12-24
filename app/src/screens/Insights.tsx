import React, { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { ArrowDownRight, ArrowUpRight, Check, Receipt } from 'lucide-react-native';
import Animated, { FadeIn } from 'react-native-reanimated';
import type { Account, Txn } from '../../modules/tally-capture/src';
import { ICONS, moveTags, tagIn, useConfig } from '../config';
import { bySection, compute, MICRO_LIMIT, SECTION_COLORS, subscriptions, type Period } from '../insights';
import { rupees } from '../format';
import { Badge } from '../components/AccountsEditor';
import { mono, onPaper, useStyles, useTheme, type Theme } from '../theme';
import { Legend, Pie, type Slice } from '../components/Donut';
import { bankStyle, mine } from '../accounts';
import { Cap, Header, IconBtn, Rule, Seg, Slip, Stamp, Text } from '../ui';

const PERIODS: { id: Period; label: string }[] = [{ id: 'month', label: 'This month' }, { id: '30d', label: '30 days' }, { id: 'all', label: 'All time' }];
type View_ = 'cat' | 'sec';

/** What the pie looks like with data. Shown, clearly stamped, until there is a real payment to draw. */
const SAMPLE: Slice[] = [
  { value: 34, color: SECTION_COLORS[0], label: 'Food & Drink' }, { value: 22, color: SECTION_COLORS[1], label: 'Travel' },
  { value: 18, color: SECTION_COLORS[2], label: 'Home & Bills' }, { value: 14, color: SECTION_COLORS[3], label: 'Shopping' }, { value: 12, color: SECTION_COLORS[4], label: 'Life & Fun' },
];

export function Insights({ txns, accounts, onClose, onSettle, onSummary }: { txns: Txn[]; accounts: Account[]; onClose: () => void; onSettle: (ids: string[], settled: boolean) => void; onSummary: () => void }) {
  const s = useStyles(mk);
  const p = useStyles(mkPaper);
  const t = useTheme();
  const pt = onPaper(t);
  const { config } = useConfig();
  const [period, setPeriod] = useState<Period>('month');
  const [moves, setMoves] = useState(false);
  const [view, setView] = useState<View_>('sec');
  const subs = useMemo(() => subscriptions(txns), [txns]);
  const d = useMemo(() => compute(txns, accounts, config, period, moves), [txns, accounts, config, period, moves]);
  const pct = (v: number) => (d.spent > 0 ? Math.round((v / d.spent) * 100) : 0);
  const maxBar = Math.max(1, ...d.bars.map(b => b.v));
  const delta = d.prev && d.prev > 0 ? ((d.spent - d.prev) / d.prev) * 100 : null;
  const hasMoves = moveTags(config).size > 0;

  const catRows = useMemo(() => d.cats.map(c => { const tg = tagIn(config, c.key); return { id: c.key, name: tg?.label ?? c.key, color: tg?.color ?? pt.dim, v: c.v, n: c.n, icon: tg?.icon ?? 'dots', limit: config.budgets[c.key], bv: c.v }; }), [d.cats, config, pt]);
  const secRows = useMemo(() => bySection(d.cats, config).map(x => ({ id: x.id, name: x.name, color: x.color, v: x.v, n: x.n, icon: 'dots', limit: config.sectionBudgets[x.id], bv: d.cats.filter(c => config.sections.find(s => s.id === x.id)?.tags.includes(c.key)).reduce((n, c) => n + c.v, 0) })), [d.cats, config]);
  const rows = view === 'cat' ? catRows : secRows;
  const slices: Slice[] = useMemo(() => {
    const top = rows.slice(0, 7).map(r => ({ value: r.v, color: r.color, label: r.name }));
    const rest = rows.slice(7).reduce((n, r) => n + r.v, 0);
    return rest > 0 ? [...top, { value: rest, color: pt.faint, label: 'Everything else' }] : top;
  }, [rows, pt]);
  const acctSlices: Slice[] = d.byAccount.map(a => ({ value: a.v, color: a.acct ? bankStyle(a.acct.name, a.acct.kind).color : pt.faint, label: a.acct?.name ?? 'Unknown' }));
  const maxRow = Math.max(1, rows[0]?.v ?? 1);
  const fade = FadeIn.duration(180);

  return (
    <View style={s.wrap}>
      <Header title="Insights" onBack={onClose} right={<IconBtn icon={Receipt} label="Month bill" onPress={onSummary} />} />
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 40 }}>
        <Seg options={PERIODS} value={period} onChange={setPeriod} style={{ marginBottom: 16 }} />

        <Animated.View entering={fade}>
          <Slip style={s.slip}>
            <Cap>You spent</Cap>
            <Text style={p.big} adjustsFontSizeToFit numberOfLines={1}>{rupees(d.spent)}</Text>
            <View style={p.heroRow}>
              {delta != null && (
                <View style={[p.pill, { backgroundColor: (delta > 0 ? pt.danger : pt.ok) + '22' }]}>
                  {delta > 0 ? <ArrowUpRight size={14} color={pt.danger} /> : <ArrowDownRight size={14} color={pt.ok} />}
                  <Text style={[p.pillText, { color: delta > 0 ? pt.danger : pt.ok }]}>{Math.abs(Math.round(delta))}% vs {period === 'month' ? 'last month' : 'prior 30 days'}</Text>
                </View>
              )}
              <Text style={p.heroSub}>{d.count} payments · {rupees(d.perDay)}/day</Text>
            </View>
          </Slip>
        </Animated.View>

        {hasMoves && (
          <Pressable onPress={() => setMoves(m => !m)} style={s.toggle} accessibilityRole="checkbox" accessibilityState={{ checked: moves }} accessibilityLabel="Include transfers, EMI and cash withdrawals">
            <View style={[s.box, moves && { backgroundColor: t.btn, borderColor: t.btn }]}>{moves && <Check size={16} color={t.onBtn} strokeWidth={3.2} />}</View>
            <Text style={s.toggleText}>Include transfers, EMI and cash withdrawals</Text>
          </Pressable>
        )}

        {d.count === 0 ? (
          <Animated.View entering={fade}>
            <Slip style={s.slip}>
              <Cap>Where it went</Cap>
              <Rule style={{ marginVertical: 8 }} />
              <View style={p.pieRow}>
                <View><Pie slices={SAMPLE} label="Sample pie chart, not your data" /><Stamp label="SAMPLE" color={pt.accent} tilt={-12} style={p.sampleStamp} /></View>
                <Legend slices={SAMPLE} total={SAMPLE.reduce((n, x) => n + x.value, 0)} />
              </View>
              <Text style={p.emptyText}>No tagged payments in this period yet. Once there are, this pie shows where your money went, by section or by category.</Text>
            </Slip>
          </Animated.View>
        ) : (
          <>
            <Animated.View entering={fade}>
              <Slip style={s.slip}>
                <Cap>Where it went</Cap>
                <Seg<View_> options={[{ id: 'sec', label: 'Sections' }, { id: 'cat', label: 'Categories' }]} value={view} onChange={setView} style={{ marginVertical: 12 }} />
                <View style={p.pieRow}><Pie slices={slices} label={`Pie chart of spending by ${view === 'sec' ? 'section' : 'category'}`} /><Legend slices={slices} total={d.spent} /></View>
                <Rule style={{ marginVertical: 10 }} />
                {rows.slice(0, 8).map(r => {
                  const I = ICONS[r.icon] ?? ICONS.dots;
                  return (
                    <View key={r.id} style={p.catRow} accessible accessibilityLabel={`${r.name}: ${rupees(r.v)}, ${pct(r.v)} percent`}>
                      <View style={[p.catIcon, { backgroundColor: r.color + '30' }]}>{view === 'cat' ? <I size={17} color={r.color} /> : <View style={{ width: 12, height: 12, backgroundColor: r.color }} />}</View>
                      <View style={{ flex: 1 }}>
                        <View style={p.catTop}><Text style={p.catName} numberOfLines={1}>{r.name}</Text><Text style={p.catVal}>{rupees(r.v)}</Text></View>
                        <View style={p.track}><View style={[p.fill, { width: `${(r.v / maxRow) * 100}%`, backgroundColor: r.color }]} /></View>
                        <Text style={p.catMeta}>{pct(r.v)}% · {r.n} payment{r.n > 1 ? 's' : ''}{period === 'month' && r.limit ? ` · ${Math.round(((r.bv ?? r.v) / r.limit) * 100)}% of ${rupees(r.limit)} budget` : ''}</Text>
                      </View>
                    </View>
                  );
                })}
                {rows.length > 8 && <Text style={p.more}>+ {rows.length - 8} more</Text>}
              </Slip>
            </Animated.View>

            <Animated.View entering={fade}>
              <Slip style={s.slip}>
                <Cap>Daily spend</Cap>
                <View style={p.chart}>
                  {d.bars.map((b, i) => (
                    <View key={b.day} style={p.barCol}><View style={[p.bar, { height: Math.max(3, (b.v / maxBar) * 96), backgroundColor: i === d.bars.length - 1 ? pt.accent : pt.ink2 + '88' }]} /></View>
                  ))}
                </View>
                <View style={p.axis}><Text style={p.axisText}>{new Date(d.bars[0].day).getDate()}/{new Date(d.bars[0].day).getMonth() + 1}</Text><Text style={p.axisText}>peak {rupees(maxBar)}</Text><Text style={p.axisText}>today</Text></View>
              </Slip>
            </Animated.View>

            {d.groups.length > 0 && (
              <Slip style={s.slip}>
                <Cap>Owed to you</Cap>
                <Text style={p.cardSub}>{d.owed > 0 ? `${rupees(d.owed)} still to get back` : 'Everything has been paid back'}</Text>
                {d.groups.map(g => (
                  <View key={g.name || '__none'} style={p.gRow}>
                    <View style={{ flex: 1 }}><Text style={p.catName}>{g.name || 'Not in a group'}</Text><Text style={p.catMeta}>You paid {rupees(g.paid)} · your part {rupees(g.mine)}{g.back > 0 ? ` · ${rupees(g.back)} repaid` : ''}</Text></View>
                    {g.owed > 0 ? (
                      <View style={{ alignItems: 'flex-end', gap: 6 }}>
                        <Text style={[p.catVal, { color: pt.pink }]}>{rupees(g.owed)}</Text>
                        <Pressable onPress={() => onSettle(g.openIds, true)} style={[p.chip, { backgroundColor: pt.btn }]} accessibilityRole="button" accessibilityLabel={`Mark ${g.name || 'ungrouped'} settled`}><Text style={[p.chipText, { color: pt.onBtn }]}>Mark settled</Text></Pressable>
                      </View>
                    ) : (
                      <Pressable onPress={() => onSettle(g.settledIds, false)} style={[p.chip, { borderWidth: 1.5, borderColor: pt.line2 }]} accessibilityRole="button" accessibilityLabel={`Undo settled for ${g.name || 'ungrouped'}`}><Text style={[p.chipText, { color: pt.mid }]}>Settled · undo</Text></Pressable>
                    )}
                  </View>
                ))}
              </Slip>
            )}

            <Slip style={s.slip}>
              <Cap>Paid from</Cap>
              {d.byAccount.length > 1 && <View style={[p.pieRow, { marginTop: 12 }]}><Pie slices={acctSlices} size={128} label="Pie chart of spending by account" /><Legend slices={acctSlices} total={d.byAccount.reduce((n, a) => n + a.v, 0)} /></View>}
              <Rule style={{ marginVertical: 8 }} />
              {d.byAccount.map(a => (
                <View key={String(a.key)} style={p.gRow}>
                  {a.acct ? <Badge name={a.acct.name} kind={a.acct.kind} size={36} /> : <View style={{ width: 36 }} />}
                  <View style={{ flex: 1 }}><Text style={p.catName}>{a.acct?.name ?? 'Unknown'}</Text><Text style={p.catMeta}>{a.n} payments</Text></View>
                  <Text style={p.catVal}>{rupees(a.v)}</Text>
                </View>
              ))}
            </Slip>

            {d.merchants.length > 0 && (
              <Slip style={s.slip}>
                <Cap>Top places</Cap>
                <Rule style={{ marginVertical: 8 }} />
                {d.merchants.map((m, i) => (
                  <View key={String(m.key)} style={p.gRow}>
                    <Text style={p.rank}>{i + 1}</Text>
                    <View style={{ flex: 1 }}><Text style={p.catName} numberOfLines={1}>{String(m.key)}</Text><Text style={p.catMeta}>{m.n} time{m.n > 1 ? 's' : ''}</Text></View>
                    <Text style={p.catVal}>{rupees(m.v)}</Text>
                  </View>
                ))}
              </Slip>
            )}
            {(d.habits.late.n > 0 || d.habits.micro.n > 0) && (
              <Slip style={s.slip}>
                <Cap>Habits</Cap>
                <Rule style={{ marginVertical: 8 }} />
                {d.habits.late.n > 0 && (
                  <View style={p.gRow}>
                    <View style={{ flex: 1 }}><Text style={p.catName}>Late-night spends</Text><Text style={p.catMeta}>{d.habits.late.n} between 10 PM and 5 AM · {pct(d.habits.late.v)}% of the total</Text></View>
                    <Text style={p.catVal}>{rupees(d.habits.late.v)}</Text>
                  </View>
                )}
                {d.habits.micro.n > 0 && (
                  <View style={p.gRow}>
                    <View style={{ flex: 1 }}><Text style={p.catName}>Small spends</Text><Text style={p.catMeta}>{d.habits.micro.n} under {rupees(MICRO_LIMIT)} · {pct(d.habits.micro.v)}% of the total</Text></View>
                    <Text style={p.catVal}>{rupees(d.habits.micro.v)}</Text>
                  </View>
                )}
              </Slip>
            )}
            {subs.length > 0 && (
              <Slip style={s.slip}>
                <Cap>Repeating charges</Cap>
                <Text style={p.cardSub}>About {rupees(subs.reduce((n, x) => n + x.perMonth, 0))} a month, based on your history</Text>
                {subs.map(x => (
                  <View key={x.merchant} style={p.gRow}>
                    <View style={{ flex: 1 }}><Text style={p.catName} numberOfLines={1}>{x.merchant}</Text><Text style={p.catMeta}>{rupees(x.amount)} every {x.every} · next around {new Date(x.next).getDate()}/{new Date(x.next).getMonth() + 1}</Text></View>
                    <Text style={p.catVal}>{rupees(x.perMonth)}</Text>
                  </View>
                ))}
              </Slip>
            )}
            {d.biggest && <Text style={s.foot}>Biggest single spend: {rupees(mine(d.biggest))} at {d.biggest.merchant}</Text>}
          </>
        )}
      </ScrollView>
    </View>
  );
}

const mk = (t: Theme) => StyleSheet.create({
  wrap: { flex: 1, backgroundColor: t.bg },
  slip: { marginBottom: 18 },
  toggle: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 48, marginBottom: 14 },
  box: { width: 24, height: 24, borderRadius: 4, borderWidth: 1.5, borderColor: t.line2, alignItems: 'center', justifyContent: 'center' },
  toggleText: { color: t.dim, fontSize: 13.5, fontWeight: '500', flex: 1 },
  foot: { color: t.dim, fontSize: 13, textAlign: 'center', marginTop: 4, fontWeight: '500' },
});

const mkSlip = (t: Theme) => StyleSheet.create({
  big: { color: t.text, fontSize: 48, fontWeight: '600', letterSpacing: -2, marginVertical: 4, fontFamily: mono },
  heroRow: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 10 },
  pill: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 10, height: 26, borderRadius: 4 },
  pillText: { fontSize: 12.5, fontWeight: '700', fontFamily: mono },
  heroSub: { color: t.dim, fontFamily: mono, fontSize: 13, fontWeight: '500' },
  cardSub: { color: t.dim, fontSize: 13, marginTop: 6, marginBottom: 6 },
  pieRow: { flexDirection: 'row', alignItems: 'center', gap: 16 },
  sampleStamp: { position: 'absolute', top: 62, left: 28 },
  emptyText: { color: t.dim, fontSize: 13.5, lineHeight: 20, marginTop: 14 },
  chart: { flexDirection: 'row', alignItems: 'flex-end', height: 100, gap: 3, marginTop: 14 },
  barCol: { flex: 1, justifyContent: 'flex-end' },
  bar: { borderRadius: 1 },
  axis: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 8 },
  axisText: { color: t.faint, fontSize: 11.5, fontWeight: '600', fontFamily: mono },
  catRow: { flexDirection: 'row', gap: 12, marginBottom: 14 },
  catIcon: { width: 34, height: 34, borderRadius: 4, alignItems: 'center', justifyContent: 'center' },
  catTop: { flexDirection: 'row', justifyContent: 'space-between', gap: 8 },
  catName: { color: t.text, fontSize: 14.5, fontWeight: '600', flexShrink: 1 },
  catVal: { color: t.text, fontSize: 14, fontWeight: '700', fontFamily: mono },
  track: { height: 6, backgroundColor: t.fill2, marginTop: 6, overflow: 'hidden' },
  fill: { height: 6 },
  catMeta: { color: t.dim, fontSize: 12, marginTop: 4, fontWeight: '500' },
  more: { color: t.dim, fontSize: 12.5, fontWeight: '600', textAlign: 'center' },
  chip: { paddingHorizontal: 12, minHeight: 36, alignItems: 'center', justifyContent: 'center', borderRadius: 4 },
  chipText: { fontSize: 12, fontWeight: '700', fontFamily: mono },
  gRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 8 },
  rank: { width: 26, color: t.faint, fontWeight: '700', fontSize: 15, textAlign: 'center', fontFamily: mono },
});
const mkPaper = (t: Theme) => mkSlip(onPaper(t));
