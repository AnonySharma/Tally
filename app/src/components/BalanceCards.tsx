import React, { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Text, TextInput } from '../ui';
import Animated, { FadeIn } from 'react-native-reanimated';
import { Check, Pencil, X } from 'lucide-react-native';
import * as Haptics from 'expo-haptics';
import type { Account, Txn } from '../../modules/tally-capture/src';
import { balanceOf, bankStyle } from '../accounts';
import { rupees } from '../format';
import { mono, useStyles, useTheme, type Theme } from '../theme';
import { Badge } from './AccountsEditor';

type Props = { accounts: Account[]; txns: Txn[]; onUpdate: (id: string, balance: number) => void; showTotal?: boolean };

/** One card per account: name on the left, live balance on the right, pencil to correct it. */
export function BalanceCards({ accounts, txns, onUpdate, showTotal = true }: Props) {
  const s = useStyles(mk);
  const total = accounts.reduce((n, a) => n + balanceOf(a, txns), 0);
  return (
    <View>
      {showTotal && accounts.length > 1 && (
        <View style={s.total}><Text style={s.totalLabel}>ACCOUNTS</Text><View style={s.totalRow}><Text style={s.totalSub}>{accounts.length} total</Text><Text style={s.totalAmt}>{rupees(total)}</Text></View></View>
      )}
      <View>
        {accounts.map((a, i) => <Card key={a.id} a={a} i={i} bal={balanceOf(a, txns)} onUpdate={onUpdate} />)}
      </View>
    </View>
  );
}

function Card({ a, i, bal, onUpdate }: { a: Account; i: number; bal: number; onUpdate: Props['onUpdate'] }) {
  const s = useStyles(mk);
  const t = useTheme();
  const [editing, setEditing] = useState(false);
  const [text, setText] = useState('');
  const open = () => { setText(String(Math.round(bal * 100) / 100)); setEditing(true); };
  const save = () => {
    const n = Number(text.replace(/[^0-9.\-]/g, ''));
    if (Number.isFinite(n) && text.trim()) { onUpdate(a.id, Math.round(n * 100) / 100); Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {}); }
    setEditing(false);
  };
  return (
    <Animated.View entering={FadeIn.duration(180)}>
      <View style={s.card}>
        <Badge name={a.name} kind={a.kind} size={36} />
        <View style={{ flex: 1 }}>
          <Text style={s.name} numberOfLines={1}>{a.name}</Text>
          <Text style={s.kind}>{a.kind === 'cash' ? 'Cash in hand' : 'Bank account'}</Text>
        </View>
        {editing ? (
          <View style={s.editRow}>
            <Text style={s.rs}>₹</Text>
            <TextInput value={text} onChangeText={setText} autoFocus keyboardType="decimal-pad" selectTextOnFocus onSubmitEditing={save} style={s.input} accessibilityLabel={`${a.name} balance`} />
            <Pressable onPress={save} style={[s.ibtn, { backgroundColor: t.accent }]} accessibilityLabel="Save balance"><Check size={18} color={t.onAccent} strokeWidth={3} /></Pressable>
            <Pressable onPress={() => setEditing(false)} style={s.ibtn} accessibilityLabel="Cancel"><X size={18} color={t.dim} /></Pressable>
          </View>
        ) : (
          <>
            <Text style={[s.bal, bal < 0 && { color: t.danger }]} numberOfLines={1} adjustsFontSizeToFit>{rupees(bal)}</Text>
            <Pressable onPress={open} style={s.ibtn} accessibilityRole="button" accessibilityLabel={`Update ${a.name} balance`}><Pencil size={16} color={t.mid} /></Pressable>
          </>
        )}
      </View>
    </Animated.View>
  );
}

const mk = (t: Theme) => StyleSheet.create({
  total: { borderBottomWidth: 1, borderBottomColor: t.line2, paddingBottom: 8 },
  totalLabel: { color: t.accent, fontSize: 11.5, fontFamily: mono, fontWeight: '700', letterSpacing: 2 },
  totalRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', marginTop: 6 },
  totalSub: { color: t.dim, fontSize: 12, fontFamily: mono },
  totalAmt: { color: t.text, fontSize: 24, fontFamily: mono, fontWeight: '700', letterSpacing: -1 },
  card: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 2, minHeight: 64, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: t.line2 },
  name: { color: t.text, fontSize: 15, fontWeight: '700' },
  kind: { color: t.dim, fontSize: 11.5, fontFamily: mono, marginTop: 1 },
  bal: { color: t.text, fontSize: 17, fontFamily: mono, fontWeight: '700', letterSpacing: -0.5, maxWidth: 130 },
  ibtn: { width: 44, height: 44, borderRadius: 6, borderWidth: 1, borderColor: t.line2, alignItems: 'center', justifyContent: 'center' },
  editRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  rs: { color: t.dim, fontSize: 18, fontWeight: '800' },
  input: { minWidth: 70, maxWidth: 110, height: 44, borderRadius: 6, backgroundColor: t.fill, color: t.text, paddingHorizontal: 10, fontSize: 16, fontWeight: '700', fontFamily: mono },
});
