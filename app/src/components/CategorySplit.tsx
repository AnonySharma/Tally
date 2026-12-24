import React, { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { ChevronLeft, Layers, X } from 'lucide-react-native';
import * as Haptics from 'expo-haptics';
import type { Part } from '../../modules/tally-capture/src';
import { ICONS, tagIn, useConfig } from '../config';
import { rupees } from '../format';
import { round2 } from '../accounts';
import { TagGrid } from './TagGrid';
import { mono, useStyles, useTheme, type Theme } from '../theme';
import { Btn, Cap, Text, TextInput } from '../ui';

type Row = { tag: string; v: string };

/**
 * One payment, several categories (a Zepto order that was groceries and cigarettes). Tap a category to add a line; each line takes
 * the money still unassigned and can be edited. Save is available once the lines add up to the payment exactly.
 */
export function CategorySplit({ amount, onBack, onDone }: { amount: number; onBack: () => void; onDone: (parts: Part[]) => void }) {
  const s = useStyles(mk);
  const t = useTheme();
  const { config } = useConfig();
  const [rows, setRows] = useState<Row[]>([]);
  const num = (r: Row) => parseFloat(r.v) || 0;
  const left = round2(amount - rows.reduce((n, r) => n + num(r), 0));
  const ok = rows.length >= 2 && Math.abs(left) < 0.005 && rows.every(r => num(r) > 0);
  const add = (tag: string) => {
    if (rows.some(r => r.tag === tag) || rows.length >= 8) return Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning).catch(() => {});
    Haptics.selectionAsync().catch(() => {});
    setRows(rs => [...rs, { tag, v: left > 0 ? String(left) : '' }]);
  };
  const set = (i: number, v: string) => setRows(rs => rs.map((r, k) => (k === i ? { ...r, v: v.replace(/[^0-9.]/g, '') } : r)));
  const status = rows.length === 0 ? 'Tap a category to start' : left > 0 ? `${rupees(left)} left to place` : left < 0 ? `${rupees(-left)} too much` : rows.length < 2 ? 'Add one more category' : 'Adds up';
  return (
    <View>
      <View style={s.head}>
        <Pressable onPress={onBack} style={s.back} accessibilityRole="button" accessibilityLabel="Back to details"><ChevronLeft size={22} color={t.text} /></Pressable>
        <Cap style={{ flex: 1 }}>Split {rupees(amount)} by category</Cap>
      </View>
      {rows.map((r, i) => {
        const tg = tagIn(config, r.tag); const Icon = ICONS[tg?.icon ?? 'dots'] ?? ICONS.dots;
        return (
          <View key={r.tag} style={s.row}>
            <View style={[s.dot, { backgroundColor: (tg?.color ?? t.faint) + '26' }]}><Icon size={16} color={tg?.color ?? t.faint} strokeWidth={2.3} /></View>
            <Text style={s.name} numberOfLines={1}>{tg?.label ?? r.tag}</Text>
            <Text style={s.rs}>₹</Text>
            <TextInput value={r.v} onChangeText={x => set(i, x)} keyboardType="decimal-pad" selectTextOnFocus placeholder="0" placeholderTextColor={t.faint} style={s.input} accessibilityLabel={`${tg?.label ?? r.tag} amount`} />
            <Pressable onPress={() => setRows(rs => rs.filter((_, k) => k !== i))} style={s.x} accessibilityRole="button" accessibilityLabel={`Remove ${tg?.label ?? r.tag}`}><X size={18} color={t.dim} /></Pressable>
          </View>
        );
      })}
      <Text style={[s.status, left !== 0 && rows.length > 0 && { color: left < 0 ? t.danger : t.accent }]} accessibilityLiveRegion="polite">{status}</Text>
      <TagGrid compact maxHeight={190} onPick={add} />
      <Btn label={ok ? `Save split · ${rupees(amount)}` : 'Split must add up'} disabled={!ok} style={{ marginTop: 12 }}
        a11y={ok ? `Save split of ${rupees(amount)}` : `Split must add up. ${status}`} onPress={() => onDone(rows.map(r => ({ tag: r.tag, amount: round2(num(r)) })))} />
    </View>
  );
}

const mk = (t: Theme) => StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  back: { width: 48, height: 48, alignItems: 'center', justifyContent: 'center' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 52, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: t.line2 },
  dot: { width: 32, height: 32, borderRadius: 4, alignItems: 'center', justifyContent: 'center' },
  name: { flex: 1, color: t.text, fontSize: 14.5, fontWeight: '600' },
  rs: { color: t.dim, fontFamily: mono, fontSize: 16 },
  input: { width: 92, minHeight: 44, borderBottomWidth: 1.5, borderBottomColor: t.line2, color: t.text, fontFamily: mono, fontSize: 17, fontWeight: '700', textAlign: 'right', paddingHorizontal: 4 },
  x: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  status: { color: t.dim, fontFamily: mono, fontSize: 12.5, fontWeight: '700', textAlign: 'center', marginVertical: 10 },
});

/** The small entry point under a category grid. */
export function SplitLink({ onPress, disabled }: { onPress: () => void; disabled?: boolean }) {
  const s = useStyles(mkLink);
  const t = useTheme();
  return (
    <Pressable onPress={onPress} disabled={disabled} style={[s.row, disabled && { opacity: 0.4 }]} accessibilityRole="button" accessibilityLabel="Split this payment across categories" hitSlop={6}>
      <Layers size={16} color={t.link} strokeWidth={2.3} />
      <Text style={s.text}>Split across categories</Text>
    </Pressable>
  );
}
const mkLink = (t: Theme) => StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, minHeight: 44, marginTop: 4 },
  text: { color: t.link, fontSize: 13.5, fontWeight: '700' },
});
