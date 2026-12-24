import React, { useMemo, useState } from 'react';
import { FlatList, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { Search, SlidersHorizontal, X } from 'lucide-react-native';
import type { Account, Txn } from '../../modules/tally-capture/src';
import { PaymentRow } from '../components/PaymentRow';
import { mine } from '../accounts';
import { useConfig } from '../config';
import { activeFilters, byDay, filterTxns, NO_FILTERS, type Filters, type HistoryPeriod } from '../history';
import { rupees } from '../format';
import { mono, useStyles, useTheme, type Theme } from '../theme';
import { Btn, Cap, Chip, Header, IconBtn, Seg, Text, TextInput } from '../ui';

const PERIODS: { id: HistoryPeriod; label: string }[] = [{ id: 'all', label: 'All time' }, { id: 'month', label: 'This month' }, { id: '30d', label: '30 days' }];

type Item = { type: 'day'; key: string; label: string; total: number } | { type: 'row'; key: string; txn: Txn };

function dayLabel(day: number, now = new Date()): string {
  const d = new Date(day);
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  if (day === today) return 'Today';
  if (day === today - 86400000) return 'Yesterday';
  return d.toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short', ...(d.getFullYear() !== now.getFullYear() ? { year: 'numeric' as const } : {}) });
}

/** Every tagged payment, searchable. Tap one to fix its tag. */
export function History({ txns, accounts, onClose, onEdit }: { txns: Txn[]; accounts: Account[]; onClose: () => void; onEdit: (t: Txn) => void }) {
  const s = useStyles(mk);
  const t = useTheme();
  const { config } = useConfig();
  const [f, setF] = useState<Filters>(NO_FILTERS);
  const [open, setOpen] = useState(false);
  const set = (p: Partial<Filters>) => setF(x => ({ ...x, ...p }));
  const found = useMemo(() => filterTxns(txns, accounts, config, f), [txns, accounts, config, f]);
  const total = useMemo(() => found.reduce((n, x) => n + mine(x), 0), [found]);
  const items = useMemo<Item[]>(() => byDay(found).flatMap(g => [
    { type: 'day' as const, key: `d${g.key}`, label: dayLabel(g.day), total: g.items.reduce((n, x) => n + mine(x), 0) },
    ...g.items.map(x => ({ type: 'row' as const, key: x.id, txn: x })),
  ]), [found]);
  const n = activeFilters(f);
  const narrowed = n > 0 || f.q.trim().length > 0;

  return (
    <View style={s.wrap}>
      <Header title="History" onBack={onClose} />
      <View style={s.searchRow}>
        <View style={s.search}>
          <Search size={18} color={t.dim} />
          <TextInput value={f.q} onChangeText={q => set({ q })} placeholder="Search place, note, category, amount" placeholderTextColor={t.faint}
            style={s.input} returnKeyType="search" autoCorrect={false} accessibilityLabel="Search payments" />
          {f.q.length > 0 && (
            <Pressable onPress={() => set({ q: '' })} style={s.clear} accessibilityRole="button" accessibilityLabel="Clear search"><X size={18} color={t.text} /></Pressable>
          )}
        </View>
        <IconBtn icon={SlidersHorizontal} label={open ? 'Hide filters' : n ? `Show filters, ${n} on` : 'Show filters'} onPress={() => setOpen(o => !o)} badge={n} filled={open} />
      </View>
      {open && (
        <View style={s.filters}>
          <Seg options={PERIODS} value={f.period} onChange={period => set({ period })} style={{ marginBottom: 12 }} />
          <Cap style={s.cap}>Paid from</Cap>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.chips} keyboardShouldPersistTaps="handled">
            <Chip label="All" on={!f.account} onPress={() => set({ account: null })} a11y="All accounts" />
            {accounts.map(a => <Chip key={a.id} label={a.name} on={f.account === a.id} onPress={() => set({ account: f.account === a.id ? null : a.id })} />)}
          </ScrollView>
          <Cap style={s.cap}>Section</Cap>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.chips} keyboardShouldPersistTaps="handled">
            <Chip label="All" on={!f.section} onPress={() => set({ section: null })} a11y="All sections" />
            {config.sections.map(x => <Chip key={x.id} label={x.name} on={f.section === x.id} onPress={() => set({ section: f.section === x.id ? null : x.id })} />)}
          </ScrollView>
        </View>
      )}
      <View style={s.summary} accessibilityLiveRegion="polite">
        <Text style={s.summaryText}>{found.length} payment{found.length === 1 ? '' : 's'}</Text>
        <Text style={s.summaryVal}>{rupees(total)}</Text>
      </View>
      <FlatList
        data={items}
        keyExtractor={x => x.key}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 40 }}
        renderItem={({ item }) => item.type === 'day'
          ? <View style={s.day}><Cap>{item.label}</Cap><Text style={s.dayTotal}>{rupees(item.total)}</Text></View>
          : <PaymentRow txn={item.txn} onPress={onEdit} when={new Date(item.txn.ts).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' })} />}
        ListEmptyComponent={
          <View style={s.empty}>
            <Text style={s.emptyText}>{txns.some(x => x.tag) ? 'No payments match.' : 'No tagged payments yet. They show up here once you tag them.'}</Text>
            {narrowed && <Btn kind="ghost" size="md" label="Clear search and filters" onPress={() => setF(NO_FILTERS)} style={{ marginTop: 14 }} />}
          </View>
        }
      />
    </View>
  );
}

const mk = (t: Theme) => StyleSheet.create({
  wrap: { flex: 1, backgroundColor: t.bg },
  searchRow: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 16, marginBottom: 12 },
  search: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 46, paddingLeft: 12, borderWidth: 1.5, borderColor: t.line, borderRadius: 6 },
  input: { flex: 1, color: t.text, fontSize: 15, paddingVertical: 8 },
  clear: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  filters: { paddingHorizontal: 16, marginBottom: 6 },
  cap: { marginBottom: 6, marginTop: 4 },
  chips: { gap: 8, paddingBottom: 8 },
  summary: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', paddingHorizontal: 16, paddingBottom: 6 },
  summaryText: { color: t.dim, fontFamily: mono, fontSize: 12.5 },
  summaryVal: { color: t.text, fontFamily: mono, fontWeight: '700', fontSize: 15 },
  day: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', paddingTop: 14, paddingBottom: 6 },
  dayTotal: { color: t.dim, fontFamily: mono, fontSize: 12.5 },
  empty: { paddingTop: 40, alignItems: 'center' },
  emptyText: { color: t.dim, fontSize: 15, textAlign: 'center', lineHeight: 22 },
});
