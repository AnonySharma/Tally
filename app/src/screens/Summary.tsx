import React, { useMemo, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { ChevronLeft, ChevronRight } from 'lucide-react-native';
import Animated, { FadeIn } from 'react-native-reanimated';
import type { Account, Txn } from '../../modules/tally-capture/src';
import { tagIn, useConfig } from '../config';
import { defaultMonth, firstMonth, monthBill, monthLabel, monthOf, sameMonth, shiftMonth, type Month } from '../summary';
import { rupees } from '../format';
import { mono, onPaper, useStyles, useTheme, type Theme } from '../theme';
import { Barcode, Cap, Header, IconBtn, Leader, Rule, Slip, Stamp, Text } from '../ui';

const pct = (v: number, total: number) => (total > 0 ? `${Math.round((v / total) * 100)}%` : '0%');

/** One month on a single bill: what was spent, where, what ran over budget. Step back and forward through the months. */
export function Summary({ txns, accounts, onClose }: { txns: Txn[]; accounts: Account[]; onClose: () => void }) {
  const s = useStyles(mk);
  const p = useStyles(mkPaper);
  const t = useTheme();
  const pt = onPaper(t);
  const { config } = useConfig();
  const [month, setMonth] = useState<Month>(() => defaultMonth(txns));
  const first = useMemo(() => firstMonth(txns), [txns]);
  const cur = monthOf(new Date());
  const canPrev = !sameMonth(month, first) && (month.y > first.y || (month.y === first.y && month.m > first.m));
  const canNext = !sameMonth(month, cur);
  const b = useMemo(() => monthBill(txns, accounts, config, month), [txns, accounts, config, month]);
  const { d } = b;
  const delta = d.prev && d.prev > 0 ? ((d.spent - d.prev) / d.prev) * 100 : null;
  const hasMoves = config.sections.some(x => x.name === 'Money Moves');
  const topCats = d.cats.slice(0, 5);
  const serial = `${month.y}${String(month.m + 1).padStart(2, '0')}-${String(d.count).padStart(3, '0')}`;
  const over = b.budgets.filter(x => x.pct >= 1).length;

  return (
    <View style={s.wrap}>
      <Header title="Month bill" onBack={onClose} />
      <View style={s.stepper}>
        <IconBtn icon={ChevronLeft} label="Previous month" onPress={() => canPrev && setMonth(m => shiftMonth(m, -1))} color={canPrev ? undefined : t.faint} />
        <Text style={s.month} accessibilityRole="header" accessibilityLiveRegion="polite">{monthLabel(month).toUpperCase()}</Text>
        <IconBtn icon={ChevronRight} label="Next month" onPress={() => canNext && setMonth(m => shiftMonth(m, 1))} color={canNext ? undefined : t.faint} />
      </View>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 40 }}>
        <Animated.View key={`${month.y}-${month.m}`} entering={FadeIn.duration(160)}>
          <Slip>
            <View style={p.head}><Text style={p.brand}>TALLY</Text><Text style={p.sub}>{new Date(month.y, month.m, 1).toLocaleDateString("en-IN", { month: "short", year: "numeric" }).toUpperCase()}</Text></View>
            <Rule style={{ marginVertical: 8 }} />
            {d.count === 0 ? (
              <Text style={p.empty}>no tagged payments in {monthLabel(month).toLowerCase()}</Text>
            ) : (
              <>
                <Leader left="Payments" right={String(d.count)} />
                <Leader left={b.open ? 'Per day so far' : 'Per day'} right={rupees(Math.round(d.perDay))} style={p.line} />
                {d.prev != null && d.prev > 0 && (
                  <Leader left="Month before" right={rupees(d.prev)} style={p.line} />
                )}
                {delta != null && (
                  <Text style={[p.delta, { color: delta > 0 ? pt.danger : pt.ok }]}>
                    {delta > 0 ? '▲' : '▼'} {Math.abs(Math.round(delta))}% {delta > 0 ? 'more' : 'less'} than the month before
                  </Text>
                )}

                <Rule style={{ marginTop: 14, marginBottom: 8 }} />
                <Cap>By section</Cap>
                {b.sections.map(x => (
                  <Leader key={x.id} left={x.name} right={`${rupees(x.v)}  ${pct(x.v, d.spent)}`} style={p.line} />
                ))}

                <Rule style={{ marginTop: 14, marginBottom: 8 }} />
                <Cap>Top categories</Cap>
                {topCats.map(c => (
                  <Leader key={c.key} left={tagIn(config, c.key)?.label ?? c.key} right={rupees(c.v)} style={p.line} />
                ))}

                {d.biggest && (
                  <>
                    <Rule style={{ marginTop: 14, marginBottom: 8 }} />
                    <Cap>Biggest payment</Cap>
                    <Leader left={d.biggest.merchant} right={rupees(d.biggest.share ?? d.biggest.amount)} style={p.line} />
                  </>
                )}

                {b.budgets.length > 0 && (
                  <>
                    <Rule style={{ marginTop: 14, marginBottom: 8 }} />
                    <Cap>{over > 0 ? `Over budget: ${over}` : 'Close to budget'}</Cap>
                    {b.budgets.map(x => (
                      <Leader key={`${x.kind}${x.id}`} left={x.name} right={`${rupees(x.spent)} / ${rupees(x.limit)}`}
                        rightStyle={{ color: x.pct >= 1 ? pt.danger : pt.amber, fontSize: 13 }} style={p.line} />
                    ))}
                  </>
                )}

                {d.owed > 0 && (
                  <>
                    <Rule style={{ marginTop: 14, marginBottom: 8 }} />
                    <Leader left="Friends still owe you" right={rupees(d.owed)} style={p.line} />
                  </>
                )}
              </>
            )}

            <Rule double style={{ marginTop: 14, marginBottom: 8 }} />
            <Leader left="TOTAL SPENT" right={rupees(d.spent)} leftStyle={p.totalL} rightStyle={p.totalR} size={16} />
            <View style={p.stampRow}>
              <Text style={p.note}>{hasMoves ? 'Your share. Transfers, EMI and cash withdrawals are left out.' : 'Your share, after refunds.'}</Text>
              <Stamp label={b.open ? 'SO FAR' : 'CLOSED'} color={b.open ? pt.accent : pt.ok} tilt={-5} />
            </View>
            <Rule style={{ marginTop: 14, marginBottom: 10 }} />
            <Barcode seed={serial} height={30} />
            <Text style={p.serial}>No. {serial}</Text>
          </Slip>
        </Animated.View>
      </ScrollView>
    </View>
  );
}

const mkSlip = (t: Theme) => StyleSheet.create({
  head: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' },
  brand: { color: t.text, fontFamily: mono, fontWeight: '700', fontSize: 15, letterSpacing: 3.5 },
  sub: { color: t.dim, fontFamily: mono, fontWeight: '600', fontSize: 12, letterSpacing: 1.4 },
  empty: { color: t.dim, fontFamily: mono, fontSize: 13, paddingVertical: 10 },
  line: { marginTop: 8 },
  delta: { fontFamily: mono, fontSize: 12, fontWeight: '600', marginTop: 10 },
  totalL: { fontFamily: mono, fontWeight: '700', letterSpacing: 1.6 },
  totalR: { fontSize: 20, fontWeight: '700' },
  stampRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 12, gap: 12 },
  note: { color: t.dim, fontFamily: mono, fontSize: 11.5, flex: 1, lineHeight: 16 },
  serial: { color: t.faint, fontFamily: mono, fontSize: 11, letterSpacing: 2, textAlign: 'center', marginTop: 6 },
});
const mkPaper = (t: Theme) => mkSlip(onPaper(t));

const mk = (t: Theme) => StyleSheet.create({
  wrap: { flex: 1, backgroundColor: t.bg },
  stepper: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, marginBottom: 14 },
  month: { color: t.text, fontFamily: mono, fontWeight: '700', fontSize: 15, letterSpacing: 2.4 },
});
