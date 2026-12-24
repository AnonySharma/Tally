import React, { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { CreditCard, Plus, Trash2 } from 'lucide-react-native';
import * as Haptics from 'expo-haptics';
import type { Account, AccountKind } from '../../modules/tally-capture/src';
import { BANKS, bankStyle, iconOfKind } from '../accounts';
import { ACCOUNT_ICONS } from './AccountIcon';
import { rupees } from '../format';
import { mono, useStyles, useTheme, type Theme } from '../theme';
import { Btn, Cap, Chip, Rule, Text, TextInput } from '../ui';

type Draft = { id: string; name: string; kind: AccountKind; icon: string | null; base: string; cycle: string; cap: string; goal: string; orig?: Account };
const num = (s: string) => parseFloat(s.replace(/,/g, '')) || 0;
const uid = () => Math.random().toString(36).slice(2) + Date.now().toString(36);
const toDraft = (a: Account): Draft => ({ id: a.id, name: a.name, kind: a.kind, icon: a.icon ?? null, base: a.base ? String(a.base) : '', cycle: String(a.cycle ?? 1), cap: a.cap ? String(a.cap) : '', goal: a.goal ? String(a.goal) : '', orig: a });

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
export function AccountsEditor({ accounts, onSave, cta, maxHeight, fill }: { accounts: Account[]; onSave: (a: Account[]) => void; cta: string; maxHeight?: number; fill?: boolean }) {
  const s = useStyles(mk);
  const t = useTheme();
  const [rows, setRows] = useState<Draft[]>(() => accounts.map(toDraft));
  const set = (id: string, patch: Partial<Draft>) => setRows(r => r.map(x => (x.id === id ? { ...x, ...patch } : x)));
  const add = (name: string, kind: AccountKind) => { Haptics.selectionAsync().catch(() => {}); setRows(r => [...r, { id: uid(), name, kind, icon: iconOfKind(kind), base: '', cycle: '1', cap: '', goal: '' }]); };
  const hasRows = rows.length > 0;
  const valid = rows.length > 0 && rows.every(r => r.name.trim());
  const total = rows.reduce((n, r) => (r.kind === 'card' ? n : n + num(r.base)), 0);
  const have = (n: string) => rows.some(r => r.name.toLowerCase() === n.toLowerCase());
  const save = () => {
    const now = Date.now();
    onSave(rows.map(r => {
      // A card holds no balance: only its cycle, limit and goal are kept.
      if (r.kind === 'card') {
        const cycle = Math.min(28, Math.max(1, Math.round(num(r.cycle)) || 1)), cap = Math.round(num(r.cap)), goal = Math.round(num(r.goal));
        return { id: r.id, name: r.name.trim(), kind: 'card' as const, ...(r.icon ? { icon: r.icon } : {}), base: 0, asOf: r.orig?.asOf || now, cycle, ...(cap > 0 ? { cap } : {}), ...(goal > 0 ? { goal } : {}) };
      }
      const base = num(r.base);
      const changed = !r.orig || r.orig.base !== base;
      // Re-setting a balance would overwrite the old one, so keep it: every period stays reconstructable.
      const marks = changed && r.orig && r.orig.asOf > 0 ? [...(r.orig.marks ?? []), { ts: r.orig.asOf, base: r.orig.base }].slice(-200) : r.orig?.marks;
      return { id: r.id, name: r.name.trim(), kind: r.kind, ...(r.icon ? { icon: r.icon } : {}), base, asOf: changed ? now : r.orig!.asOf, ...(marks?.length ? { marks } : {}) };
    }));
  };
  return (
    <View style={fill ? { flex: 1 } : undefined}>
      <ScrollView style={fill ? { flex: 1 } : { maxHeight: maxHeight ?? 420, flexGrow: 0 }} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 8 }}>
        <Cap style={s.label}>{rows.length ? 'Today’s balances' : 'Your accounts'}</Cap>
        {rows.length === 0 && <View style={s.empty}><Text style={s.emptyText}>Add at least one bank or cash below.</Text></View>}
        {rows.map(r => {
          const b = bankStyle(r.name, r.kind);
          return (
            <View key={r.id} style={s.row}>
              <View style={s.rowTop}>
                <Badge name={r.name} kind={r.kind} />
                <TextInput value={r.name} onChangeText={n => set(r.id, { name: n })} placeholder={r.kind === 'card' ? 'Card name, like Axis Magnus' : 'Account name'} placeholderTextColor={t.faint} style={s.name} autoFocus={!r.name && r.kind !== 'cash'} accessibilityLabel="Account name" />
                {rows.length > 1 && <Pressable onPress={() => setRows(x => x.filter(y => y.id !== r.id))} style={s.trash} accessibilityRole="button" accessibilityLabel={`Remove ${r.name || 'account'}`}><Trash2 size={19} color={t.dim} /></Pressable>}
              </View>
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
              {r.kind === 'card' ? (
                <View style={{ marginTop: 10 }}>
                  <Field label="Statement starts on day" value={r.cycle} onChange={x => set(r.id, { cycle: x.replace(/\D/g, '').slice(0, 2) })} hint="1 to 28. Spending counts from this day each month" />
                  <Field label="Card limit" money value={r.cap} onChange={x => set(r.id, { cap: x.replace(/\D/g, '') })} hint="Your credit limit, or a lower cap you set. Each cycle is measured against it" />
                  <Field label="Spend goal" money value={r.goal} onChange={x => set(r.id, { goal: x.replace(/\D/g, '') })} hint="Optional. A target to reach each cycle, like a lounge or fee-waiver amount" />
                </View>
              ) : <>
              <View style={s.balRow}>
                <Text style={[s.rs, { color: b.color }]}>₹</Text>
                <TextInput value={r.base} onChangeText={x => set(r.id, { base: x.replace(/[^\d.]/g, '') })} keyboardType="decimal-pad" placeholder="0" placeholderTextColor={t.faint} style={s.bal} accessibilityLabel={`${r.name || 'Account'} balance right now`} />
              </View>
              <Text style={s.hint}>Balance right now</Text>
              </>}
              <Rule style={{ marginTop: 14 }} />
            </View>
          );
        })}
        <Cap style={[s.label, hasRows && { marginTop: 8 }]}>{hasRows ? 'Add another' : 'Tap to add'}</Cap>
        <View style={s.chips}>
          {BANKS.filter(b => !have(b)).map(b => <Chip key={b} label={b} color={bankStyle(b, 'bank').color} onPress={() => add(b, 'bank')} a11y={`Add ${b}`} />)}
          <Chip label="Other bank" icon={Plus} dashed onPress={() => add('', 'bank')} />
          <Chip label="Credit card" icon={CreditCard} dashed onPress={() => add('', 'card')} />
          {!rows.some(r => r.kind === 'cash') && <Chip label="Cash" color={t.accent} onPress={() => add('Cash', 'cash')} />}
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
  trash: { width: 48, height: 48, alignItems: 'center', justifyContent: 'center' },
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
