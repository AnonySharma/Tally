import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import Animated, { FadeInDown, LinearTransition } from 'react-native-reanimated';
import { LinearGradient } from 'expo-linear-gradient';
import { Check, Pencil, X } from 'lucide-react-native';
import * as Haptics from 'expo-haptics';
import type { Account, Txn } from '../../modules/tally-capture/src';
import { balanceOf, bankStyle } from '../accounts';
import { rupees } from '../format';
import { useStyles, useTheme, type Theme } from '../theme';
import { Badge } from './AccountsEditor';

type Props = { accounts: Account[]; txns: Txn[]; onUpdate: (id: string, balance: number) => void; showTotal?: boolean };

/** One card per account: name on the left, live balance on the right, pencil to correct it. */
export function BalanceCards({ accounts, txns, onUpdate, showTotal = true }: Props) {
  const s = useStyles(mk);
  const total = accounts.reduce((n, a) => n + balanceOf(a, txns), 0);
  return (
    <View>
      {showTotal && accounts.length > 1 && (
        <View style={s.total}><Text style={s.totalLabel}>TOTAL ACROSS {accounts.length} ACCOUNTS</Text><Text style={s.totalAmt}>{rupees(total)}</Text></View>
      )}
      <View style={{ gap: 10 }}>
        {accounts.map((a, i) => <Card key={a.id} a={a} i={i} bal={balanceOf(a, txns)} onUpdate={onUpdate} />)}
      </View>
    </View>
  );
}

function Card({ a, i, bal, onUpdate }: { a: Account; i: number; bal: number; onUpdate: Props['onUpdate'] }) {
  const s = useStyles(mk);
  const t = useTheme();
  const { color } = bankStyle(a.name, a.kind);
  const [editing, setEditing] = useState(false);
  const [text, setText] = useState('');
  const open = () => { setText(String(Math.round(bal * 100) / 100)); setEditing(true); };
  const save = () => {
    const n = Number(text.replace(/[^0-9.\-]/g, ''));
    if (Number.isFinite(n) && text.trim()) { onUpdate(a.id, Math.round(n * 100) / 100); Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {}); }
    setEditing(false);
  };
  return (
    <Animated.View entering={FadeInDown.delay(i * 60).springify().damping(16)} layout={LinearTransition}>
      <LinearGradient colors={[color + (t.isDark ? '33' : '2b'), color + '0d']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={[s.card, { borderColor: color + '55' }]}>
        <Badge name={a.name} kind={a.kind} size={42} />
        <View style={{ flex: 1 }}>
          <Text style={s.name} numberOfLines={1}>{a.name}</Text>
          <Text style={s.kind}>{a.kind === 'cash' ? 'Cash in hand' : 'Bank account'}</Text>
        </View>
        {editing ? (
          <View style={s.editRow}>
            <Text style={s.rs}>₹</Text>
            <TextInput value={text} onChangeText={setText} autoFocus keyboardType="decimal-pad" selectTextOnFocus onSubmitEditing={save} style={s.input} accessibilityLabel={`${a.name} balance`} />
            <Pressable onPress={save} hitSlop={8} style={[s.ibtn, { backgroundColor: t.accent }]} accessibilityLabel="Save balance"><Check size={18} color={t.onAccent} strokeWidth={3} /></Pressable>
            <Pressable onPress={() => setEditing(false)} hitSlop={8} style={s.ibtn} accessibilityLabel="Cancel"><X size={18} color={t.dim} /></Pressable>
          </View>
        ) : (
          <>
            <Text style={[s.bal, bal < 0 && { color: t.danger }]} numberOfLines={1} adjustsFontSizeToFit>{rupees(bal)}</Text>
            <Pressable onPress={open} hitSlop={8} style={s.ibtn} accessibilityLabel={`Update ${a.name} balance`}><Pencil size={16} color={t.mid} /></Pressable>
          </>
        )}
      </LinearGradient>
    </Animated.View>
  );
}

const mk = (t: Theme) => StyleSheet.create({
  total: { marginBottom: 12 },
  totalLabel: { color: t.dim, fontSize: 11, fontWeight: '800', letterSpacing: 1.4 },
  totalAmt: { color: t.text, fontSize: 34, fontWeight: '800', letterSpacing: -1, fontVariant: ['tabular-nums'] },
  card: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 14, height: 76, borderRadius: 22, borderWidth: 1, ...t.elev },
  name: { color: t.text, fontSize: 16, fontWeight: '800' },
  kind: { color: t.dim, fontSize: 12, fontWeight: '600', marginTop: 1 },
  bal: { color: t.text, fontSize: 21, fontWeight: '800', letterSpacing: -0.4, fontVariant: ['tabular-nums'], maxWidth: 130 },
  ibtn: { width: 34, height: 34, borderRadius: 17, backgroundColor: t.fill, alignItems: 'center', justifyContent: 'center' },
  editRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  rs: { color: t.dim, fontSize: 18, fontWeight: '800' },
  input: { minWidth: 70, maxWidth: 110, height: 40, borderRadius: 12, backgroundColor: t.fill, color: t.text, paddingHorizontal: 10, fontSize: 17, fontWeight: '800', fontVariant: ['tabular-nums'] },
});
