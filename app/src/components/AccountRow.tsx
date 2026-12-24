import React from 'react';
import { Pressable, ScrollView, StyleSheet, Switch, Text, View } from 'react-native';
import { Landmark, Users, Wallet } from 'lucide-react-native';
import * as Haptics from 'expo-haptics';
import type { Account } from '../../modules/tally-capture/src';
import { useStyles, useTheme, type Theme } from '../theme';

/** "Paid from" chips. Nothing is pre-selected when the app has no history, so the first payment forces a choice. */
export function AccountRow({ accounts, value, onChange, highlight }: { accounts: Account[]; value: string | null; onChange: (id: string) => void; highlight?: boolean }) {
  const s = useStyles(mk);
  const t = useTheme();
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.row} style={{ flexGrow: 0 }}>
      {accounts.map(a => {
        const on = a.id === value, Icon = a.kind === 'cash' ? Wallet : Landmark;
        return (
          <Pressable key={a.id} accessibilityRole="button" accessibilityState={{ selected: on }} accessibilityLabel={`Paid from ${a.name}`}
            onPress={() => { Haptics.selectionAsync().catch(() => {}); onChange(a.id); }}
            style={[s.chip, on && s.chipOn, !value && highlight && s.chipNudge]}>
            <Icon size={16} color={on ? t.onBtn : t.text} strokeWidth={2.4} />
            <Text style={[s.chipText, on && { color: t.onBtn }]} numberOfLines={1}>{a.name}</Text>
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

export function GroupToggle({ value, onChange }: { value: boolean; onChange: (v: boolean) => void }) {
  const s = useStyles(mk);
  const t = useTheme();
  return (
    <Pressable onPress={() => { Haptics.selectionAsync().catch(() => {}); onChange(!value); }} style={s.group} accessibilityRole="switch" accessibilityState={{ checked: value }}>
      <Users size={18} color={value ? t.pink : t.dim} strokeWidth={2.3} />
      <Text style={[s.groupText, value && { color: t.text }]}>Group bill: I only owe my share</Text>
      <Switch value={value} onValueChange={onChange} trackColor={{ false: t.fill2, true: t.pink }} thumbColor="#fff" />
    </Pressable>
  );
}

const mk = (t: Theme) => StyleSheet.create({
  row: { gap: 8, paddingVertical: 2 },
  chip: { flexDirection: 'row', alignItems: 'center', gap: 7, height: 42, paddingHorizontal: 14, borderRadius: 21, backgroundColor: t.fill, borderWidth: 1.5, borderColor: 'transparent', maxWidth: 200 },
  chipOn: { backgroundColor: t.btn },
  chipNudge: { borderColor: '#fbbf24' },
  chipText: { color: t.text, fontWeight: '700', fontSize: 14 },
  group: { flexDirection: 'row', alignItems: 'center', gap: 10, height: 46, paddingLeft: 14, paddingRight: 10, borderRadius: 16, backgroundColor: t.fill },
  groupText: { flex: 1, color: t.dim, fontWeight: '700', fontSize: 13.5 },
});
