import React, { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { Plus, Trash2 } from 'lucide-react-native';
import { LinearGradient } from 'expo-linear-gradient';
import * as Haptics from 'expo-haptics';
import type { Account } from '../../modules/tally-capture/src';
import { BANKS, bankStyle } from '../accounts';
import { rupees } from '../format';
import { useStyles, useTheme, type Theme } from '../theme';

type Draft = { id: string; name: string; kind: 'bank' | 'cash'; base: string; orig?: Account };
const uid = () => Math.random().toString(36).slice(2) + Date.now().toString(36);
const toDraft = (a: Account): Draft => ({ id: a.id, name: a.name, kind: a.kind, base: a.base ? String(a.base) : '', orig: a });

export const starterAccounts = (): Account[] => [];

export function Badge({ name, kind, size = 44 }: { name: string; kind: 'bank' | 'cash'; size?: number }) {
  const b = bankStyle(name, kind);
  return (
    <View style={{ width: size, height: size, borderRadius: size * 0.22, backgroundColor: b.color + '26', borderWidth: 1, borderColor: b.color + '66', alignItems: 'center', justifyContent: 'center' }}>
      <Text style={{ color: b.color, fontWeight: '800', fontSize: size * 0.34, letterSpacing: -0.5, fontFamily: 'monospace' }}>{b.mono}</Text>
    </View>
  );
}

/** Tap your banks, then type today's balance in each. Changing a balance re-bases it from now. */
export function AccountsEditor({ accounts, onSave, cta, maxHeight, fill }: { accounts: Account[]; onSave: (a: Account[]) => void; cta: string; maxHeight?: number; fill?: boolean }) {
  const s = useStyles(mk);
  const t = useTheme();
  const [rows, setRows] = useState<Draft[]>(() => accounts.map(toDraft));
  const set = (id: string, patch: Partial<Draft>) => setRows(r => r.map(x => (x.id === id ? { ...x, ...patch } : x)));
  const add = (name: string, kind: 'bank' | 'cash') => { Haptics.selectionAsync().catch(() => {}); setRows(r => [...r, { id: uid(), name, kind, base: '' }]); };
  const valid = rows.length > 0 && rows.every(r => r.name.trim());
  const total = rows.reduce((n, r) => n + (parseFloat(r.base.replace(/,/g, '')) || 0), 0);
  const have = (n: string) => rows.some(r => r.name.toLowerCase() === n.toLowerCase());
  const save = () => {
    const now = Date.now();
    onSave(rows.map(r => {
      const base = parseFloat(r.base.replace(/,/g, '')) || 0;
      const changed = !r.orig || r.orig.base !== base;
      return { id: r.id, name: r.name.trim(), kind: r.kind, base, asOf: changed ? now : r.orig!.asOf };
    }));
  };
  return (
    <View style={fill ? { flex: 1 } : undefined}>
      <ScrollView style={fill ? { flex: 1 } : { maxHeight: maxHeight ?? 420, flexGrow: 0 }} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 8 }}>
        <Text style={s.label}>TAP TO ADD</Text>
        <View style={s.chips}>
          {BANKS.filter(b => !have(b)).map(b => {
            const st = bankStyle(b, 'bank');
            return (
              <Pressable key={b} onPress={() => add(b, 'bank')} style={s.chip} accessibilityLabel={`Add ${b}`}>
                <View style={[s.dot, { backgroundColor: st.color }]} /><Text style={s.chipText}>{b}</Text>
              </Pressable>
            );
          })}
          <Pressable onPress={() => add('', 'bank')} style={[s.chip, s.chipDash]}><Plus size={14} color={t.dim} /><Text style={[s.chipText, { color: t.dim }]}>Other bank</Text></Pressable>
          {!rows.some(r => r.kind === 'cash') && (
            <Pressable onPress={() => add('Cash', 'cash')} style={[s.chip, { borderColor: t.accent + '88' }]}><View style={[s.dot, { backgroundColor: t.accent }]} /><Text style={s.chipText}>Cash</Text></Pressable>
          )}
        </View>

        <Text style={[s.label, { marginTop: 18 }]}>{rows.length ? 'TODAY’S BALANCES' : 'YOUR ACCOUNTS'}</Text>
        {rows.length === 0 && <View style={s.empty}><Text style={s.emptyText}>Add at least one bank or cash above.</Text></View>}
        {rows.map(r => {
          const b = bankStyle(r.name, r.kind);
          return (
            <View key={r.id} style={s.card}>
              <LinearGradient colors={[b.color + (t.isDark ? '22' : '18'), 'transparent']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={StyleSheet.absoluteFill} />
              <View style={s.cardTop}>
                <Badge name={r.name} kind={r.kind} />
                <TextInput value={r.name} onChangeText={n => set(r.id, { name: n })} placeholder="Account name" placeholderTextColor={t.faint} style={s.name} autoFocus={!r.name && r.kind === 'bank'} />
                {rows.length > 1 && <Pressable onPress={() => setRows(x => x.filter(y => y.id !== r.id))} hitSlop={10} accessibilityLabel={`Remove ${r.name || 'account'}`}><Trash2 size={19} color={t.faint} /></Pressable>}
              </View>
              <View style={s.balRow}>
                <Text style={[s.rs, { color: b.color }]}>₹</Text>
                <TextInput value={r.base} onChangeText={x => set(r.id, { base: x.replace(/[^\d.]/g, '') })} keyboardType="decimal-pad" placeholder="0" placeholderTextColor={t.faint} style={s.bal} />
              </View>
              <Text style={s.hint}>Balance right now</Text>
            </View>
          );
        })}
      </ScrollView>
      {rows.length > 0 && <View style={s.total}><Text style={s.totalLabel}>{rows.length} account{rows.length > 1 ? 's' : ''}</Text><Text style={s.totalValue}>{rupees(total)}</Text></View>}
      <Pressable disabled={!valid} onPress={save} style={[s.cta, !valid && { opacity: 0.35 }]}><Text style={s.ctaText}>{cta}</Text></Pressable>
    </View>
  );
}

const mk = (t: Theme) => StyleSheet.create({
  label: { color: t.dim, fontSize: 12, fontWeight: '800', letterSpacing: 1.4, marginBottom: 10, marginLeft: 2 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { flexDirection: 'row', alignItems: 'center', gap: 7, height: 38, paddingHorizontal: 13, borderRadius: 19, backgroundColor: t.card, borderWidth: 1.5, borderColor: t.line, ...t.elev },
  chipDash: { borderStyle: 'dashed', borderColor: t.line2, backgroundColor: 'transparent', elevation: 0, shadowOpacity: 0 },
  chipText: { color: t.text, fontWeight: '700', fontSize: 13.5 },
  dot: { width: 9, height: 9, borderRadius: 5 },
  empty: { padding: 18, borderRadius: 18, borderWidth: 1.5, borderStyle: 'dashed', borderColor: t.line2, alignItems: 'center' },
  emptyText: { color: t.dim, fontWeight: '600' },
  card: { padding: 16, borderRadius: 24, backgroundColor: t.card, borderWidth: 1, borderColor: t.line, marginBottom: 12, overflow: 'hidden', ...t.elev },
  cardTop: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  name: { flex: 1, color: t.text, fontSize: 17, fontWeight: '800', padding: 0, height: 44 },
  balRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 14 },
  rs: { fontSize: 30, fontWeight: '800' },
  bal: { flex: 1, color: t.text, fontSize: 38, fontWeight: '800', letterSpacing: -1, padding: 0, height: 52, fontVariant: ['tabular-nums'] },
  hint: { color: t.dim, fontSize: 12.5, fontWeight: '600', marginTop: 2 },
  total: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', paddingVertical: 12, paddingHorizontal: 4 },
  totalLabel: { color: t.dim, fontWeight: '700', fontSize: 13.5 },
  totalValue: { color: t.text, fontWeight: '800', fontSize: 20, fontVariant: ['tabular-nums'] },
  cta: { height: 56, borderRadius: 20, backgroundColor: t.btn, alignItems: 'center', justifyContent: 'center' },
  ctaText: { color: t.onBtn, fontWeight: '800', fontSize: 16.5 },
});
