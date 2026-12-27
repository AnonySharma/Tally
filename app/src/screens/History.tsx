import React, { useEffect, useMemo, useState } from 'react';
import { BackHandler, FlatList, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { Search, SlidersHorizontal, X } from 'lucide-react-native';
import type { Account, Txn } from '../../modules/tally-capture/src';
import { PaymentRow } from '../components/PaymentRow';
import { mine, routeOf } from '../accounts';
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
export function History({ txns, accounts, onClose, onEdit, onDelete }: { txns: Txn[]; accounts: Account[]; onClose: () => void; onEdit: (t: Txn) => void; onDelete: (ids: string[]) => void }) {
  const s = useStyles(mk);
  const t = useTheme();
  const { config } = useConfig();
  const [f, setF] = useState<Filters>(NO_FILTERS);
  const [open, setOpen] = useState(false);
  const [sel, setSel] = useState<Set<string> | null>(null);
  const [sure, setSure] = useState(false);
  const done = () => { setSel(null); setSure(false); };
  const toggle = (id: string) => setSel(cur => {
    const n = new Set(cur ?? []);
    if (n.has(id)) n.delete(id); else n.add(id);
    setSure(false);
    return n.size ? n : null;
  });
  useEffect(() => {
    if (!sel) return;
    const h = BackHandler.addEventListener('hardwareBackPress', () => { done(); return true; });
    return () => h.remove();
  }, [sel != null]);
  // Changing the filter changes what is on screen, so a selection made before it no longer means what it says.
  const set = (p: Partial<Filters>) => { setF(x => ({ ...x, ...p })); done(); };
  const found = useMemo(() => filterTxns(txns, accounts, config, f), [txns, accounts, config, f]);
  const total = useMemo(() => found.reduce((n, x) => n + mine(x), 0), [found]);
  const items = useMemo<Item[]>(() => byDay(found).flatMap(g => [
    { type: 'day' as const, key: `d${g.key}`, label: dayLabel(g.day), total: g.items.reduce((n, x) => n + mine(x), 0) },
    ...g.items.map(x => ({ type: 'row' as const, key: x.id, txn: x })),
  ]), [found]);
  const picked = useMemo(() => (sel ? found.filter(x => sel.has(x.id)) : []), [sel, found]);
  const pickedTotal = picked.reduce((n, x) => n + mine(x), 0);
  const allPicked = picked.length > 0 && picked.length === found.length;
  const doDelete = () => {
    if (!sure) { setSure(true); return; }
    onDelete(picked.map(x => x.id));
    done();
  };
  const n = activeFilters(f);
  const narrowed = n > 0 || f.q.trim().length > 0;

  return (
    <View style={s.wrap}>
      <Header title={sel ? `${picked.length} selected` : 'History'} onBack={sel ? done : onClose} />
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
          <Cap style={s.cap}>Amount (₹)</Cap>
          <View style={s.range}>
            <TextInput value={f.min} onChangeText={x => set({ min: x.replace(/[^\d.]/g, '') })} keyboardType="decimal-pad" placeholder="From" placeholderTextColor={t.faint} style={s.rangeIn} accessibilityLabel="Smallest amount" />
            <Text style={s.rangeTo}>to</Text>
            <TextInput value={f.max} onChangeText={x => set({ max: x.replace(/[^\d.]/g, '') })} keyboardType="decimal-pad" placeholder="To" placeholderTextColor={t.faint} style={s.rangeIn} accessibilityLabel="Largest amount" />
          </View>
          <Cap style={s.cap}>Dates (dd/mm/yy)</Cap>
          <View style={s.range}>
            <TextInput value={f.from} onChangeText={x => set({ from: x.replace(/[^\d/.\-]/g, '') })} keyboardType="numbers-and-punctuation" placeholder="From" placeholderTextColor={t.faint} style={s.rangeIn} accessibilityLabel="From date" />
            <Text style={s.rangeTo}>to</Text>
            <TextInput value={f.to} onChangeText={x => set({ to: x.replace(/[^\d/.\-]/g, '') })} keyboardType="numbers-and-punctuation" placeholder="To" placeholderTextColor={t.faint} style={s.rangeIn} accessibilityLabel="To date" />
          </View>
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
        <Text style={s.summaryText}>{found.length} payment{found.length === 1 ? '' : 's'}{found.length > 0 && !sel ? ' · hold one to select' : ''}</Text>
        <Text style={s.summaryVal}>{rupees(total)}</Text>
      </View>
      <FlatList
        data={items}
        keyExtractor={x => x.key}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: sel ? 24 : 40 }}
        extraData={sel}
        renderItem={({ item }) => item.type === 'day'
          ? <View style={s.day}><Cap>{item.label}</Cap><Text style={s.dayTotal}>{rupees(item.total)}</Text></View>
          : <PaymentRow txn={item.txn} onPress={sel ? x => toggle(x.id) : onEdit} onLongPress={x => toggle(x.id)} selected={sel ? sel.has(item.txn.id) : undefined} route={routeOf(item.txn, accounts)} when={new Date(item.txn.ts).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' })} />}
        ListEmptyComponent={
          <View style={s.empty}>
            <Text style={s.emptyText}>{txns.some(x => x.tag) ? 'No payments match.' : 'No tagged payments yet. They show up here once you tag them.'}</Text>
            {narrowed && <Btn kind="ghost" size="md" label="Clear search and filters" onPress={() => { setF(NO_FILTERS); done(); }} style={{ marginTop: 14 }} />}
          </View>
        }
      />
      {sel && (
        <View style={s.bar}>
          <View style={s.barTop}>
            <Pressable onPress={() => setSel(allPicked ? null : new Set(found.map(x => x.id)))} style={s.barLink} accessibilityRole="button">
              <Text style={s.barLinkText}>{allPicked ? 'Clear selection' : `Select all ${found.length}`}</Text>
            </Pressable>
            <Pressable onPress={done} style={s.barLink} accessibilityRole="button" accessibilityLabel="Cancel selection"><Text style={s.barLinkText}>Cancel</Text></Pressable>
          </View>
          <Btn kind="danger" label={sure ? `Tap again to delete ${picked.length} · ${rupees(pickedTotal)}` : `Delete ${picked.length} · ${rupees(pickedTotal)}`} onPress={doDelete} />
          <Text style={s.barNote}>Deleting removes the payment for good and puts the money back in the balance.</Text>
        </View>
      )}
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
  range: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 8 },
  rangeIn: { flex: 1, minHeight: 44, borderWidth: 1.5, borderColor: t.line, borderRadius: 6, paddingHorizontal: 12, color: t.text, fontFamily: mono, fontSize: 14 },
  rangeTo: { color: t.dim, fontSize: 13 },
  summary: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', paddingHorizontal: 16, paddingBottom: 6 },
  summaryText: { color: t.dim, fontFamily: mono, fontSize: 12.5 },
  summaryVal: { color: t.text, fontFamily: mono, fontWeight: '700', fontSize: 15 },
  day: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', paddingTop: 14, paddingBottom: 6 },
  dayTotal: { color: t.dim, fontFamily: mono, fontSize: 12.5 },
  bar: { paddingHorizontal: 16, paddingTop: 6, paddingBottom: 14, borderTopWidth: 1.5, borderTopColor: t.line2, backgroundColor: t.bg },
  barTop: { flexDirection: 'row', justifyContent: 'space-between' },
  barLink: { minHeight: 44, justifyContent: 'center' },
  barLinkText: { color: t.link, fontWeight: '700', fontSize: 14 },
  barNote: { color: t.dim, fontSize: 12.5, textAlign: 'center', marginTop: 8 },
  empty: { paddingTop: 40, alignItems: 'center' },
  emptyText: { color: t.dim, fontSize: 15, textAlign: 'center', lineHeight: 22 },
});
