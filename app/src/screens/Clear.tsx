import React, { useState } from 'react';
import { FlatList, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { BarChart3, Plus, Settings, Users, User, X } from 'lucide-react-native';
import { Torn, receipt } from '../components/Torn';
import Animated, { FadeIn } from 'react-native-reanimated';
import type { Account, Txn } from '../../modules/tally-capture/src';
import { BalanceCards } from '../components/BalanceCards';
import { balanceOf, mine } from '../accounts';
import { budgetRows } from '../budgets';
import { ICONS, tagIn, useConfig } from '../config';
import { mono, useStyles, useTheme, type Theme } from '../theme';
import { ago, rupees } from '../format';

/** Shown when nothing is waiting. Recent list exists only so a mis-tap can be fixed. */
export function Clear({ recent, txns, accounts, onEdit, onAdd, onAccounts, onSettings, onInsights, onBalance }: { onSettings: () => void; onInsights: () => void; onBalance: (id: string, bal: number) => void; recent: Txn[]; txns: Txn[]; accounts: Account[]; onEdit: (t: Txn) => void; onAdd: (group?: string) => void; onAccounts: () => void }) {
  const s = useStyles(mk);
  const t = useTheme();
  const { config, addGroup } = useConfig();
  const [fab, setFab] = useState(false);
  const [naming, setNaming] = useState(false);
  const [draft, setDraft] = useState('');
  const close = () => { setFab(false); setNaming(false); setDraft(''); };
  const create = () => { const n = draft.trim(); if (!n) return setNaming(false); if (!config.groups.includes(n)) addGroup(n); close(); onAdd(n); };
  const d0 = new Date(); d0.setHours(0, 0, 0, 0);
  const todays = txns.filter(x => x.tag && x.ts >= d0.getTime());
  const todayCount = todays.length;
  const budgets = budgetRows(txns, config.budgets).slice(0, 4);
  const todayIds = new Set(todays.map(x => x.id));
  const earlier = recent.filter(x => !todayIds.has(x.id));
  const dateStr = d0.toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' }).toUpperCase();
  const shown = todays.slice().sort((a, b) => b.ts - a.ts).slice(0, 5);
  const todaySpent = todays.reduce((n, x) => n + mine(x), 0);
  return (
    <View style={s.wrap}>
      <FlatList
        data={earlier}
        keyExtractor={t => t.id}
        contentContainerStyle={{ paddingHorizontal: 18, paddingBottom: 120 }}
        ListHeaderComponent={
          <View style={s.head}>
            <View style={s.bar}><Text style={s.brand}>Tally</Text><View style={s.icons}><Pressable onPress={onInsights} hitSlop={8} style={s.ibtn} accessibilityLabel="Insights"><BarChart3 size={20} color={t.mid} /></Pressable><Pressable onPress={onSettings} hitSlop={8} style={s.ibtn} accessibilityLabel="Settings"><Settings size={20} color={t.mid} /></Pressable></View></View>
            <View style={s.receiptWrap}>
              <Torn style={s.paper}>
                <View style={s.rHead}><Text style={s.rBrand}>TALLY</Text><Text style={s.rDate}>{dateStr}</Text></View>
                <Text style={s.rule} numberOfLines={1} ellipsizeMode="clip">{'- '.repeat(60)}</Text>
                {shown.length === 0 && <Text style={s.rEmpty}>no payments yet today</Text>}
                {shown.map(x => (
                  <Pressable key={x.id} onPress={() => onEdit(x)} style={s.rLine} accessibilityLabel={`${x.merchant}, ${rupees(mine(x))}. Change tag`}>
                    <Text style={s.rName} numberOfLines={1}>{x.merchant}</Text>
                    <Text style={s.rLead} numberOfLines={1} ellipsizeMode="clip">{'· '.repeat(40)}</Text>
                    <Text style={s.rAmt}>{rupees(mine(x))}</Text>
                  </Pressable>
                ))}
                {todays.length > shown.length && <Text style={s.rMore}>+ {todays.length - shown.length} more</Text>}
                <View style={s.dbl}><View style={s.dblLine} /><View style={s.dblLine} /></View>
                <View style={s.rLine}><Text style={s.rTotal}>TOTAL</Text><Text style={s.rLead} numberOfLines={1} ellipsizeMode="clip">{'· '.repeat(40)}</Text><Text style={[s.rAmt, s.rTotalAmt]}>{rupees(todaySpent)}</Text></View>
                <View style={s.rStatus}><View style={s.statusDot} /><Text style={s.rStatusText}>{todayCount} tagged · nothing waiting</Text></View>
              </Torn>
            </View>
            <View style={{ alignSelf: 'stretch', marginTop: 22 }}><BalanceCards accounts={accounts} txns={txns} onUpdate={onBalance} /></View>
            {budgets.length > 0 && (
              <View style={s.bud}>
                <Text style={s.budTitle}>BUDGETS THIS MONTH</Text>
                {budgets.map(b => {
                  const tag = tagIn(config, b.tag); const col = b.pct >= 1 ? t.danger : b.pct >= 0.8 ? t.amber : tag?.color ?? t.accent;
                  return (
                    <View key={b.tag} style={{ marginTop: 10 }}>
                      <View style={s.budTop}><Text style={s.budName} numberOfLines={1}>{tag?.label ?? b.tag}</Text><Text style={[s.budVal, { color: col }]}>{rupees(b.spent)} / {rupees(b.limit)}</Text></View>
                      <View style={s.budTrack}><View style={{ height: 6, borderRadius: 3, width: `${Math.min(100, b.pct * 100)}%`, backgroundColor: col }} /></View>
                    </View>
                  );
                })}
              </View>
            )}
            {earlier.length > 0 && <Text style={s.section}>EARLIER · tap to fix a tag</Text>}
          </View>
        }
        renderItem={({ item }) => {
          const tag = tagIn(config, item.tag); const Icon = ICONS[tag?.icon ?? 'dots'];
          return (
            <Pressable onPress={() => onEdit(item)} style={s.row} accessibilityLabel={`${item.merchant}, ${rupees(item.amount)}, ${item.tag}. Change tag`}>
              <View style={[s.dot, { backgroundColor: (tag?.color ?? t.faint) + '26' }]}>{tag && <Icon size={16} color={tag.color} strokeWidth={2.4} />}</View>
              <View style={{ flex: 1 }}>
                <Text style={s.merchant} numberOfLines={1}>{item.merchant}</Text>
                <Text style={s.meta} numberOfLines={1}>{tag?.label ?? item.tag}{item.group ? ` · ${item.group}` : ''} · {ago(item.ts)}</Text>
              </View>
              <View style={{ alignItems: 'flex-end' }}><Text style={s.amt}>{rupees(item.share ?? item.amount)}</Text>{item.share != null && item.share < item.amount && <Text style={s.meta}>of {rupees(item.amount)}</Text>}</View>
            </Pressable>
          );
        }}
      />
      {fab && (
        <Animated.View entering={FadeIn.duration(140)} style={StyleSheet.absoluteFill}>
          <Pressable style={s.scrim} onPress={close} accessibilityLabel="Close menu" />
          <View style={s.dial} pointerEvents="box-none">
            <ScrollView style={{ maxHeight: 360, flexGrow: 0 }} contentContainerStyle={{ gap: 10, alignItems: 'flex-end' }} showsVerticalScrollIndicator={false}>
              {[...config.groups].reverse().map(g => (
                <Pressable key={g} onPress={() => { close(); onAdd(g); }} style={s.opt} accessibilityLabel={`Add a ${g} payment`}>
                  <Text style={s.optText}>{g}</Text><View style={s.optIcon}><Users size={17} color={t.onAccent} /></View>
                </Pressable>
              ))}
            </ScrollView>
            {naming ? (
              <View style={s.opt}>
                <TextInput value={draft} onChangeText={setDraft} autoFocus placeholder="Group name" placeholderTextColor={t.faint} maxLength={24} returnKeyType="done" onSubmitEditing={create} style={s.optInput} />
                <Pressable onPress={create} style={s.optIcon} accessibilityLabel="Create group"><Plus size={20} color={t.onAccent} strokeWidth={2.6} /></Pressable>
              </View>
            ) : (
              <Pressable onPress={() => setNaming(true)} style={s.opt} accessibilityLabel="Create a new group">
                <Text style={[s.optText, { color: t.mid }]}>New group</Text><View style={[s.optIcon, s.optGhost]}><Plus size={18} color={t.accent} strokeWidth={2.4} /></View>
              </Pressable>
            )}
            <Pressable onPress={() => { close(); onAdd(); }} style={s.opt} accessibilityLabel="Add a payment just for me">
              <Text style={s.optText}>Just me</Text><View style={s.optIcon}><User size={17} color={t.onAccent} /></View>
            </Pressable>
          </View>
        </Animated.View>
      )}
      <Pressable onPress={() => (fab ? close() : setFab(true))} accessibilityLabel={fab ? 'Close menu' : 'Add a payment'} style={s.fab}>
        <View style={s.fabIn}>{fab ? <X size={26} color={t.onAccent} strokeWidth={2.4} /> : <Plus size={28} color={t.onAccent} strokeWidth={2.4} />}</View>
      </Pressable>
    </View>
  );
}

const mk = (t: Theme, R = receipt(t)) => StyleSheet.create({
  bud: { alignSelf: 'stretch', marginTop: 18, padding: 16, borderRadius: 20, backgroundColor: t.card, borderWidth: 1, borderColor: t.line },
  budTitle: { color: t.dim, fontSize: 11.5, fontWeight: '800', letterSpacing: 1.4 },
  budTop: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 6 },
  budName: { color: t.text, fontSize: 14, fontWeight: '700', flex: 1 },
  budVal: { fontSize: 13, fontWeight: '800' },
  budTrack: { height: 6, borderRadius: 3, backgroundColor: t.fill },
  wrap: { flex: 1 },
  icons: { flexDirection: 'row', gap: 8 },
  ibtn: { width: 40, height: 40, borderRadius: 20, backgroundColor: t.fill, alignItems: 'center', justifyContent: 'center' },
  head: { alignItems: 'center', paddingTop: 10 },
  bar: { alignSelf: 'stretch', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  brand: { color: t.text, fontSize: 26, fontWeight: '800', letterSpacing: -0.5 },
  receiptWrap: { alignSelf: 'stretch', marginTop: 20 },
  paper: { paddingHorizontal: 18, paddingTop: 16, paddingBottom: 10 },
  rHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' },
  rBrand: { color: R.ink, fontFamily: mono, fontWeight: '800', fontSize: 15, letterSpacing: 4 },
  rDate: { color: R.ink2, fontFamily: mono, fontSize: 12 },
  rule: { color: R.ink2, fontFamily: mono, fontSize: 12, marginVertical: 6, opacity: 0.6 },
  rEmpty: { color: R.ink2, fontFamily: mono, fontSize: 13, paddingVertical: 10, textAlign: 'center' },
  rLine: { flexDirection: 'row', alignItems: 'center', paddingVertical: 4 },
  rName: { color: R.ink, fontFamily: mono, fontSize: 13.5, maxWidth: '50%' },
  rLead: { flex: 1, color: R.ink2, fontFamily: mono, fontSize: 13, marginHorizontal: 4, opacity: 0.55, overflow: 'hidden' },
  rAmt: { color: R.ink, fontFamily: mono, fontSize: 14, fontWeight: '700' },
  rMore: { color: R.ink2, fontFamily: mono, fontSize: 12, paddingTop: 2 },
  dbl: { marginTop: 8, marginBottom: 6, gap: 2 },
  dblLine: { height: 1, backgroundColor: R.ink2, opacity: 0.7 },
  rTotal: { color: R.ink, fontFamily: mono, fontSize: 15, fontWeight: '800', letterSpacing: 2 },
  rTotalAmt: { fontSize: 24, fontWeight: '800' },
  rStatus: { flexDirection: 'row', alignItems: 'center', gap: 7, marginTop: 6 },
  rStatusText: { color: R.ink2, fontFamily: mono, fontSize: 11.5 },
  scrim: { ...StyleSheet.absoluteFill, backgroundColor: t.scrim },
  dial: { position: 'absolute', right: 22, bottom: 102, alignItems: 'flex-end', gap: 10 },
  opt: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  optText: { color: t.text, fontSize: 14.5, fontWeight: '700', backgroundColor: t.sheet, paddingHorizontal: 14, paddingVertical: 8, borderRadius: 10, borderWidth: 1, borderColor: t.line2, overflow: 'hidden' },
  optGhost: { backgroundColor: t.sheet, borderWidth: 1.5, borderColor: t.accent },
  optInput: { width: 170, height: 44, borderRadius: 10, backgroundColor: t.sheet, borderWidth: 1, borderColor: t.accent, color: t.text, paddingHorizontal: 12, fontSize: 15, fontWeight: '700' },
  optIcon: { width: 44, height: 44, borderRadius: 22, backgroundColor: t.accent, alignItems: 'center', justifyContent: 'center' },
  today: { alignSelf: 'stretch', marginTop: 22, paddingBottom: 18, borderBottomWidth: 1, borderBottomColor: t.line },
  kicker: { color: t.dim, fontSize: 11, fontWeight: '700', letterSpacing: 2 },
  todayAmt: { color: t.text, fontSize: 44, fontFamily: mono, fontWeight: '700', letterSpacing: -1.5, marginTop: 6 },
  statusRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 6 },
  statusDot: { width: 7, height: 7, borderRadius: 4, backgroundColor: t.ok },
  statusText: { color: t.mid, fontSize: 13.5, fontWeight: '600' },
  title: { color: t.text, fontSize: 30, fontWeight: '800', letterSpacing: -0.6, marginTop: 22 },
  sub: { color: t.dim, fontSize: 14.5, lineHeight: 21, textAlign: 'center', marginTop: 8 },
  section: { alignSelf: 'flex-start', color: t.faint, fontSize: 12, fontWeight: '800', letterSpacing: 1.2, marginTop: 30, marginBottom: 2 },
  acct: { minWidth: 130, padding: 14, borderRadius: 20, backgroundColor: t.card, borderWidth: 1, borderColor: t.line },
  acctTop: { flexDirection: 'row', alignItems: 'center', gap: 7 },
  acctName: { color: t.dim, fontSize: 12.5, fontWeight: '700', maxWidth: 160 },
  acctBal: { color: t.text, fontSize: 22, fontWeight: '800', letterSpacing: -0.5, marginTop: 2, fontVariant: ['tabular-nums'] },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: t.line },
  dot: { width: 34, height: 34, borderRadius: 8, alignItems: 'center', justifyContent: 'center' },
  merchant: { color: t.text, fontSize: 15.5, fontWeight: '700' },
  meta: { color: t.dim, fontSize: 12.5, marginTop: 1 },
  amt: { color: t.text, fontSize: 15, fontWeight: '700', fontFamily: mono },
  fab: { position: 'absolute', right: 22, bottom: 26 },
  fabIn: { width: 60, height: 60, borderRadius: 30, backgroundColor: t.accent, elevation: 8, shadowColor: '#000', alignItems: 'center', justifyContent: 'center' },
});
