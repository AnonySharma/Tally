import React, { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { ChevronLeft } from 'lucide-react-native';
import { useConfig } from '../config';
import { Keypad, pressKey } from './Keypad';
import { rupees } from '../format';
import { round2 } from '../accounts';
import { mono, useStyles, useTheme, type Theme } from '../theme';
import { Btn, Cap, Chip, Text, TextInput } from '../ui';

/** "What was my part?" Equal-split chips for the common case, keypad for anything else. */
export function SplitPanel({ amount, onDone, onBack }: { amount: number; onDone: (share: number, group: string | null) => void; onBack: () => void }) {
  const s = useStyles(mk);
  const t = useTheme();
  const { config, addGroup } = useConfig();
  const [v, setV] = useState('');
  const [group, setGroup] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const [draft, setDraft] = useState('');
  const share = parseFloat(v) || 0;
  const ok = share > 0 && share <= amount;
  return (
    <View>
      <View style={s.head}>
        <Pressable onPress={onBack} style={s.back} accessibilityRole="button" accessibilityLabel="Back to details"><ChevronLeft size={22} color={t.text} /></Pressable>
        <Cap style={{ flex: 1 }}>Your share of {rupees(amount)}</Cap>
      </View>
      <Text style={[s.share, !ok && v !== '' && { color: t.danger }]} accessibilityLabel={`Your share ${v || 'zero'} rupees`}>{v ? '₹' + v : '₹0'}</Text>
      <View style={s.chips}>
        {[2, 3, 4, 5, 6].map(n => (
          <Pressable key={n} onPress={() => setV(String(round2(amount / n)))} style={s.chip} accessibilityRole="button" accessibilityLabel={`Split equally between ${n}`}>
            <Text style={s.chipText}>÷{n}</Text>
          </Pressable>
        ))}
      </View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled" style={{ flexGrow: 0, marginBottom: 10 }} contentContainerStyle={{ gap: 8, alignItems: 'center' }}>
        {config.groups.map(g => <Chip key={g} label={g} on={group === g} onPress={() => setGroup(group === g ? null : g)} />)}
        {adding ? (
          <TextInput value={draft} onChangeText={setDraft} autoFocus placeholder="Group name" placeholderTextColor={t.faint} maxLength={24} style={s.gInput} accessibilityLabel="New group name"
            onSubmitEditing={() => { const n = draft.trim(); if (n) { addGroup(n); setGroup(n); } setAdding(false); setDraft(''); }} onBlur={() => setAdding(false)} returnKeyType="done" />
        ) : (
          <Chip label="+ Group" dashed onPress={() => setAdding(true)} a11y="Create a new split group" />
        )}
      </ScrollView>
      <Keypad onKey={k => setV(p => pressKey(p, k))} />
      <Btn label="Done" onPress={() => onDone(share, group)} disabled={!ok} style={{ marginTop: 10 }} />
    </View>
  );
}

const mk = (t: Theme) => StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  back: { width: 48, height: 48, alignItems: 'center', justifyContent: 'center' },
  share: { color: t.text, fontFamily: mono, fontSize: 46, fontWeight: '600', letterSpacing: -1, textAlign: 'center', marginVertical: 6 },
  chips: { flexDirection: 'row', gap: 8, marginBottom: 10 },
  chip: { flex: 1, minHeight: 48, borderRadius: 6, backgroundColor: t.pink + '26', borderWidth: 1.5, borderColor: t.pink + '88', alignItems: 'center', justifyContent: 'center' },
  chipText: { color: t.text, fontFamily: mono, fontWeight: '700', fontSize: 15 },
  gInput: { width: 150, minHeight: 48, borderBottomWidth: 1.5, borderBottomColor: t.line2, color: t.text, paddingHorizontal: 4, fontWeight: '600' },
});
