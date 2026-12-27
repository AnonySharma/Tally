import React from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { Check, CreditCard, Landmark, Wallet } from 'lucide-react-native';
import * as Haptics from 'expo-haptics';
import type { Account } from '../../modules/tally-capture/src';
import { iconOf } from './AccountIcon';
import { useStyles, useTheme, type Theme } from '../theme';
import { Text } from '../ui';

/** "Paid from" chips. Nothing is pre-selected when the app has no history, so the first payment forces a choice. */
export function AccountRow({ accounts, value, onChange, highlight, exclude, verb = 'Paid from' }: { accounts: Account[]; value: string | null; onChange: (id: string) => void; highlight?: boolean; /** Left out of the list (the account the money left, when picking where it went). */ exclude?: string | null; verb?: string }) {
  const s = useStyles(mk);
  const t = useTheme();
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.row} style={{ flexGrow: 0 }}>
      {accounts.filter(a => a.id !== exclude).map(a => {
        const on = a.id === value, Icon = iconOf(a) ?? (a.kind === 'cash' ? Wallet : a.kind === 'card' ? CreditCard : Landmark);
        return (
          <Pressable key={a.id} accessibilityRole="button" accessibilityState={{ selected: on }} accessibilityLabel={`${verb} ${a.name}`}
            onPress={() => { Haptics.selectionAsync().catch(() => {}); onChange(a.id); }}
            style={[s.chip, on && s.chipOn, !value && highlight && s.chipNudge]}>
            <Icon size={16} color={on ? t.onBtn : t.text} strokeWidth={2.2} />
            <Text style={[s.chipText, on && { color: t.onBtn }]} numberOfLines={1}>{a.name}</Text>
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

/** Checkbox row: "only part of this is mine" (a group bill, or something to claim back). */
export function GroupToggle({ value, onChange }: { value: boolean; onChange: (v: boolean) => void }) {
  const s = useStyles(mk);
  const t = useTheme();
  return (
    <Pressable onPress={() => { Haptics.selectionAsync().catch(() => {}); onChange(!value); }} style={s.group} accessibilityRole="checkbox" accessibilityLabel="Split or claimable, only part is mine" accessibilityState={{ checked: value }}>
      <View style={[s.box, value && { backgroundColor: t.btn, borderColor: t.btn }]}>{value && <Check size={16} color={t.onBtn} strokeWidth={3.2} />}</View>
      <Text style={[s.groupText, value && { color: t.text }]}>Split or claimable: only part is mine</Text>
    </Pressable>
  );
}

const mk = (t: Theme) => StyleSheet.create({
  row: { gap: 8, paddingVertical: 2 },
  chip: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 48, paddingHorizontal: 14, borderRadius: 6, borderWidth: 1.5, borderColor: t.line2, maxWidth: 220 },
  chipOn: { backgroundColor: t.btn, borderColor: t.btn },
  chipNudge: { borderColor: t.accent, borderWidth: 2 },
  chipText: { color: t.text, fontWeight: '600', fontSize: 14.5, flexShrink: 1 },
  group: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 48 },
  box: { width: 24, height: 24, borderRadius: 4, borderWidth: 1.5, borderColor: t.line2, alignItems: 'center', justifyContent: 'center' },
  groupText: { flex: 1, color: t.dim, fontWeight: '600', fontSize: 14 },
});
