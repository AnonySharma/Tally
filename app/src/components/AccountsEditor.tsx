import React, { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { ChevronRight, CreditCard, Plus, Trash2 } from 'lucide-react-native';
import * as Haptics from 'expo-haptics';
import type { Account, AccountKind } from '../../modules/tally-capture/src';
import { BANKS, bankStyle, iconOfKind } from '../accounts';
import { ACCOUNT_ICONS } from './AccountIcon';
import { rupees } from '../format';
import { mono, useStyles, useTheme, type Theme } from '../theme';
import { DateField } from './DateField';
import { Btn, Cap, Chip, Rule, Text, TextInput } from '../ui';

type Draft = { id: string; name: string; kind: AccountKind; icon: string | null; base: string; cycle: string; cap: string; goal: string; /** When the balance was true: null means right now. */ asOf: number | null; /** True once the user picked the time themselves. */ pinned?: boolean; orig?: Account };
const num = (s: string) => parseFloat(s.replace(/,/g, '')) || 0;
const uid = () => Math.random().toString(36).slice(2) + Date.now().toString(36);
const toDraft = (a: Account): Draft => ({ id: a.id, name: a.name, kind: a.kind, icon: a.icon ?? null, base: a.base ? String(a.base) : '', cycle: String(a.cycle ?? 1), cap: a.cap ? String(a.cap) : '', goal: a.goal ? String(a.goal) : '', asOf: a.asOf > 0 ? a.asOf : null, orig: a });

/** Did the user move the "as of" time? Null means now, which only counts as a move when the account already had a real time. */
const atMoved = (r: Draft) => (r.orig ? (r.asOf === null ? r.orig.asOf > 0 : r.asOf !== r.orig.asOf) : true);

export const starterAccounts = (): Account[] => [];

/** Two-letter stamp in the bank's colour. */
export function Badge({ name, kind, size = 44 }: { name: string; kind: AccountKind; size?: number }) {
  const b = bankStyle(name, kind);
  return (
    <View style={{ width: size, height: size, borderRadius: 4, backgroundColor: b.color + '26', borderWidth: 1.5, borderColor: b.color + '88', alignItems: 'center', justifyContent: 'center' }} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Text style={{ color: b.color, fontWeight: '700', fontSize: size * 0.34, letterSpacing: -0.5, fontFamily: mono }}>{b.mono}</Text>
    </View>
  );
}

/** Tap your banks, then type today's balance in each. Changing a balance re-bases it from now. */
export function AccountsEditor({ accounts, onSave, cta, backRef }: { accounts: Account[]; onSave: (a: Account[]) => void; cta: string; /** Lets the page's Back step out of one account's details first: it returns true when it did. */ backRef?: React.MutableRefObject<(() => boolean) | null> }) {
  const s = useStyles(mk);
  const t = useTheme();
  const [rows, setRows] = useState<Draft[]>(() => accounts.map(toDraft));
  const [openId, setOpenId] = useState<string | null>(null);
  const set = (id: string, patch: Partial<Draft>) => setRows(r => r.map(x => (x.id === id ? { ...x, ...patch } : x)));
  const add = (name: string, kind: AccountKind) => { Haptics.selectionAsync().catch(() => {}); const id = uid(); setRows(r => [...r, { id, name, kind, icon: iconOfKind(kind), base: '', cycle: '1', cap: '', goal: '', asOf: null }]); setOpenId(id); };
  const hasRows = rows.length > 0;
  const valid = rows.length > 0 && rows.every(r => r.name.trim());
  const total = rows.reduce((n, r) => (r.kind === 'card' ? n : n + num(r.base)), 0);
  const have = (n: string) => rows.some(r => r.name.toLowerCase() === n.toLowerCase());
  const save = () => {
    const now = Date.now();
    onSave(rows.map(r => {
      // A card's `base` is what it owes: the starting point that purchases add to and bill payments take from.
      if (r.kind === 'card') {
        const owedNow = num(r.base), at = r.asOf ?? now, moved = !r.orig || r.orig.base !== owedNow || atMoved(r);
        const cmarks = moved && r.orig && r.orig.asOf > 0 ? [...(r.orig.marks ?? []), { ts: r.orig.asOf, base: r.orig.base }].slice(-200) : r.orig?.marks;
        const cycle = Math.min(28, Math.max(1, Math.round(num(r.cycle)) || 1)), cap = Math.round(num(r.cap)), goal = Math.round(num(r.goal));
        return { id: r.id, name: r.name.trim(), kind: 'card' as const, ...(r.icon ? { icon: r.icon } : {}), base: owedNow, asOf: moved ? at : r.orig!.asOf, ...(cmarks?.length ? { marks: cmarks } : {}), cycle, ...(cap > 0 ? { cap } : {}), ...(goal > 0 ? { goal } : {}) };
      }
      const base = num(r.base);
      const at = r.asOf ?? now, changed = !r.orig || r.orig.base !== base || atMoved(r);
      // Re-setting a balance would overwrite the old one, so keep it: every period stays reconstructable.
      const marks = changed && r.orig && r.orig.asOf > 0 ? [...(r.orig.marks ?? []), { ts: r.orig.asOf, base: r.orig.base }].slice(-200) : r.orig?.marks;
      return { id: r.id, name: r.name.trim(), kind: r.kind, ...(r.icon ? { icon: r.icon } : {}), base, asOf: changed ? at : r.orig!.asOf, ...(marks?.length ? { marks } : {}) };
    }));
  };
  const open = rows.find(r => r.id === openId);
  // Closing a brand-new account that was never named just drops it.
  const closeOne = () => { if (open && !open.name.trim() && !open.orig) setRows(x => x.filter(y => y.id !== open.id)); setOpenId(null); };
  if (backRef) backRef.current = () => { if (!openId) return false; closeOne(); return true; };
  useEffect(() => () => { if (backRef) backRef.current = null; }, [backRef]);

  if (open) {
    const r = open;
    const b = bankStyle(r.name, r.kind);
    return (
      <View style={{ flex: 1 }}>
        <ScrollView style={{ flex: 1 }} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 8 }}>
          <View style={s.rowTop}>
            <Badge name={r.name} kind={r.kind} />
            <TextInput value={r.name} onChangeText={n => set(r.id, { name: n })} placeholder={r.kind === 'card' ? 'Card name, like Axis Magnus' : 'Account name'} placeholderTextColor={t.faint} style={s.name} autoFocus={!r.name && r.kind !== 'cash'} accessibilityLabel="Account name" />
          </View>
          {!r.orig && r.kind === 'bank' && !r.name.trim() && (
            <>
              <Text style={s.iconLabel}>Or pick a bank</Text>
              <View style={[s.chips, { marginTop: 6 }]}>
                {BANKS.filter(b => !have(b)).map(b => <Chip key={b} label={b} color={bankStyle(b, 'bank').color} onPress={() => set(r.id, { name: b })} a11y={`Pick ${b}`} />)}
              </View>
            </>
          )}
          <Text style={s.iconLabel}>{r.icon ? `Icon · ${ACCOUNT_ICONS[r.icon]?.label}` : 'Icon · not chosen yet'}</Text>
          <View style={s.icons}>
            {Object.entries(ACCOUNT_ICONS).map(([id, { label, Icon }]) => {
              const on = r.icon === id;
              return (
                <Pressable key={id} onPress={() => { Haptics.selectionAsync().catch(() => {}); set(r.id, { icon: id }); }} accessibilityRole="button" accessibilityState={{ selected: on }} accessibilityLabel={`${label} icon for ${r.name || 'account'}`}
                  style={[s.iconBtn, on && { backgroundColor: b.color + '33', borderColor: b.color }]}>
                  <Icon size={20} color={on ? b.color : t.dim} strokeWidth={2} />
                </Pressable>
              );
            })}
          </View>
          <View style={s.balRow}>
            <Text style={[s.rs, { color: b.color }]}>₹</Text>
            <TextInput value={r.base} onChangeText={x => set(r.id, { base: x.replace(/[^\d.]/g, ''), ...(r.pinned ? {} : { asOf: null }) })} keyboardType="decimal-pad" placeholder="0" placeholderTextColor={t.faint} style={s.bal} accessibilityLabel={`${r.name || 'Account'} ${r.kind === 'card' ? 'owed right now' : 'balance right now'}`} />
          </View>
          <Text style={s.hint}>{r.kind === 'card' ? 'Owed on this card. Purchases you tag add to it, bill payments you move to it take away' : 'Balance'}</Text>
          <Cap style={{ marginTop: 14 }}>{r.kind === 'card' ? 'Owed as of' : 'Balance as of'}</Cap>
          <DateField value={r.asOf} onChange={ts => set(r.id, { asOf: ts, pinned: ts !== null })} />
          <Text style={s.hint}>Payments after this moment count on top of it, so set it to when you read the figure. Latest is best</Text>
          {r.kind === 'card' && (
            <View style={{ marginTop: 10 }}>
              <Field label="Statement starts on day" value={r.cycle} onChange={x => set(r.id, { cycle: x.replace(/\D/g, '').slice(0, 2) })} hint="1 to 28. Spending counts from this day each month" />
              <Field label="Card limit" money value={r.cap} onChange={x => set(r.id, { cap: x.replace(/\D/g, '') })} hint="Your credit limit, or a lower cap you set. Each cycle is measured against it" />
              <Field label="Spend goal" money value={r.goal} onChange={x => set(r.id, { goal: x.replace(/\D/g, '') })} hint="Optional. A target to reach each cycle, like a lounge or fee-waiver amount" />
            </View>
          )}
          {rows.length > 1 && (
            <Pressable onPress={() => { setRows(x => x.filter(y => y.id !== r.id)); setOpenId(null); }} style={s.remove} accessibilityRole="button" accessibilityLabel={`Remove ${r.name || 'account'}`}>
              <Trash2 size={18} color={t.dim} /><Text style={s.removeText}>Remove this account</Text>
            </Pressable>
          )}
        </ScrollView>
        <Btn label="Done" disabled={!r.name.trim()} onPress={() => setOpenId(null)} />
      </View>
    );
  }

  return (
    <View style={{ flex: 1 }}>
      <ScrollView style={{ flex: 1 }} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 8 }}>
        {rows.length === 0 && <><Cap style={s.label}>Your accounts</Cap><View style={s.empty}><Text style={s.emptyText}>Add at least one bank or cash below.</Text></View></>}
        {[{ title: 'Bank accounts and cash', list: rows.filter(r => r.kind !== 'card') }, { title: 'Credit cards', list: rows.filter(r => r.kind === 'card') }].filter(g => g.list.length).map((g, gi) => (
          <View key={g.title} style={gi ? { marginTop: 18 } : undefined}>
            <Cap style={s.label}>{g.title}</Cap>
            {g.list.map(r => {
              const card = r.kind === 'card';
              const Icon = ACCOUNT_ICONS[r.icon ?? iconOfKind(r.kind)]?.Icon ?? ACCOUNT_ICONS.bank.Icon;
              const sub = card ? `Credit card${num(r.cap) ? ` · limit ${rupees(num(r.cap))}` : ''}` : r.kind === 'cash' ? 'Cash' : 'Bank';
              const fig = rupees(num(r.base));
              return (
                <Pressable key={r.id} onPress={() => setOpenId(r.id)} style={s.item} accessibilityRole="button" accessibilityLabel={`Edit ${r.name || 'account'}. ${sub}. ${card ? 'Owes' : 'Balance'} ${fig}`}>
                  <Badge name={r.name} kind={r.kind} />
                  <View style={{ flex: 1 }}>
                    <Text style={s.itemName} numberOfLines={1}>{r.name || 'Unnamed'}</Text>
                    <View style={s.subRow}><Icon size={14} color={t.dim} strokeWidth={2} /><Text style={[s.hint, { marginTop: 0, flexShrink: 1 }]} numberOfLines={1}>{sub}</Text></View>
                  </View>
                  <View style={{ alignItems: 'flex-end' }}>
                    <Text style={s.itemFig}>{fig}</Text>
                    <Text style={s.itemTag}>{card ? 'owed' : 'balance'}</Text>
                  </View>
                  <ChevronRight size={20} color={t.dim} />
                </Pressable>
              );
            })}
          </View>
        ))}
        <Cap style={[s.label, { marginTop: 20 }]}>{hasRows ? 'Add another' : 'Tap to add'}</Cap>
        <View style={s.chips}>
          <Chip label="Bank" icon={Plus} dashed onPress={() => add('', 'bank')} a11y="Add a bank" />
          <Chip label="Credit card" icon={CreditCard} dashed onPress={() => add('', 'card')} a11y="Add a credit card" />
          {!rows.some(r => r.kind === 'cash') && <Chip label="Cash" color={t.accent} onPress={() => add('Cash', 'cash')} a11y="Add cash" />}
        </View>
      </ScrollView>
      {rows.length > 0 && <View style={s.total}><Cap>{rows.length} account{rows.length > 1 ? 's' : ''}</Cap><Text style={s.totalValue}>{rupees(total)}</Text></View>}
      <Btn label={cta} disabled={!valid} onPress={save} />
    </View>
  );
}

/** One small labelled number box for a card's cycle, limit or goal. */
function Field({ label, value, onChange, hint, money }: { label: string; value: string; onChange: (v: string) => void; hint: string; money?: boolean }) {
  const s = useStyles(mk); const t = useTheme();
  return (
    <View style={s.field}>
      <View style={{ flex: 1 }}><Text style={s.fieldLabel}>{label}</Text><Text style={s.hint}>{hint}</Text></View>
      {money && <Text style={s.fieldRs}>₹</Text>}
      <TextInput value={value} onChangeText={onChange} keyboardType="number-pad" placeholder={money ? 'None' : '1'} placeholderTextColor={t.faint} style={s.fieldInput} accessibilityLabel={label} />
    </View>
  );
}

const mk = (t: Theme) => StyleSheet.create({
  label: { marginBottom: 10 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  empty: { padding: 18, borderRadius: 6, borderWidth: 1.5, borderStyle: 'dashed', borderColor: t.line2, alignItems: 'center' },
  emptyText: { color: t.dim, fontWeight: '500' },
  row: { marginBottom: 14 },
  rowTop: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  name: { flex: 1, color: t.text, fontSize: 17, fontWeight: '600', padding: 0, minHeight: 48 },
  item: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: t.line2, minHeight: 68 },
  subRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 2 },
  itemFig: { color: t.text, fontSize: 16, fontWeight: '700', fontFamily: mono },
  itemTag: { color: t.dim, fontSize: 10.5, fontWeight: '700', letterSpacing: 1.4, textTransform: 'uppercase', fontFamily: mono },
  itemName: { color: t.text, fontSize: 17, fontWeight: '600' },
  remove: { flexDirection: 'row', alignItems: 'center', gap: 8, alignSelf: 'flex-start', minHeight: 48, marginTop: 20 },
  removeText: { color: t.dim, fontSize: 14.5, fontWeight: '600' },
  balRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 10 },
  rs: { fontSize: 28, fontWeight: '600', fontFamily: mono },
  bal: { flex: 1, color: t.text, fontSize: 36, fontWeight: '600', fontFamily: mono, letterSpacing: -1, padding: 0, height: 52 },
  hint: { color: t.dim, fontSize: 12.5, fontWeight: '500', marginTop: 2 },
  iconLabel: { color: t.dim, fontSize: 12.5, fontWeight: '500', marginTop: 10 },
  icons: { flexDirection: 'row', gap: 8, marginTop: 6, flexWrap: 'wrap' },
  iconBtn: { width: 44, height: 44, borderRadius: 6, borderWidth: 1, borderColor: t.line2, alignItems: 'center', justifyContent: 'center' },
  field: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingVertical: 6 },
  fieldLabel: { color: t.text, fontSize: 14.5, fontWeight: '600' },
  fieldRs: { color: t.dim, fontSize: 16, fontWeight: '700', fontFamily: mono },
  fieldInput: { minWidth: 76, height: 44, borderRadius: 6, backgroundColor: t.fill, color: t.text, paddingHorizontal: 10, fontSize: 16, fontWeight: '700', fontFamily: mono, textAlign: 'right' },
  total: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', paddingVertical: 12, paddingHorizontal: 2 },
  totalValue: { color: t.text, fontWeight: '700', fontSize: 20, fontFamily: mono },
});
