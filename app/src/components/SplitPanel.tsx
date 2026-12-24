import React, { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useConfig } from '../config';
import { Keypad, pressKey } from './Keypad';
import { rupees } from '../format';
import { round2 } from '../accounts';
import { useStyles, useTheme, type Theme } from '../theme';

/** "What was my part?" Equal-split chips for the common case, keypad for anything else. */
export function SplitPanel({ amount, initialGroup = null, onDone, onBack }: { amount: number; initialGroup?: string | null; onDone: (share: number, group: string | null) => void; onBack: () => void }) {
  const s = useStyles(mk);
  const t = useTheme();
  const { config, addGroup } = useConfig();
  const [v, setV] = useState('');
  const [group, setGroup] = useState<string | null>(initialGroup);
  const [adding, setAdding] = useState(false);
  const [draft, setDraft] = useState('');
  const share = parseFloat(v) || 0;
  const ok = share > 0 && share <= amount;
  return (
    <View>
      <View style={s.head}>
        <Pressable onPress={onBack} hitSlop={12}><Text style={s.back}>‹ Back</Text></Pressable>
        <Text style={s.kicker}>YOUR SHARE OF {rupees(amount)}</Text>
        <View style={{ width: 44 }} />
      </View>
      <Text style={[s.share, !ok && v !== '' && { color: t.danger }]}>{v ? '₹' + v : '₹0'}</Text>
      <View style={s.chips}>
        {[2, 3, 4, 5, 6].map(n => (
          <Pressable key={n} onPress={() => setV(String(round2(amount / n)))} style={s.chip} accessibilityLabel={`Split equally between ${n}`}>
            <Text style={s.chipText}>÷{n}</Text>
          </Pressable>
        ))}
      </View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled" style={{ flexGrow: 0, marginBottom: 10 }} contentContainerStyle={{ gap: 8, alignItems: 'center' }}>
        {config.groups.map(g => (
          <Pressable key={g} onPress={() => setGroup(group === g ? null : g)} style={[s.g, group === g && s.gOn]} accessibilityState={{ selected: group === g }}><Text style={[s.gText, group === g && { color: '#0b0b0f' }]}>{g}</Text></Pressable>
        ))}
        {adding ? (
          <TextInput value={draft} onChangeText={setDraft} autoFocus placeholder="Group name" placeholderTextColor={t.faint} maxLength={24} style={s.gInput}
            onSubmitEditing={() => { const n = draft.trim(); if (n) { addGroup(n); setGroup(n); } setAdding(false); setDraft(''); }} onBlur={() => setAdding(false)} returnKeyType="done" />
        ) : (
          <Pressable onPress={() => setAdding(true)} style={[s.g, { borderStyle: 'dashed' }]} accessibilityLabel="Create a new group"><Text style={s.gText}>+ Group</Text></Pressable>
        )}
      </ScrollView>
      <Keypad onKey={k => setV(p => pressKey(p, k))} />
      <Pressable disabled={!ok} onPress={() => onDone(share, group)} style={[s.done, !ok && { opacity: 0.35 }]}><Text style={s.doneText}>Done</Text></Pressable>
    </View>
  );
}

const mk = (t: Theme) => StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  back: { color: t.link, fontWeight: '700', fontSize: 15, width: 44 },
  kicker: { color: t.dim, fontSize: 12, fontWeight: '800', letterSpacing: 1.5 },
  share: { color: t.text, fontSize: 46, fontWeight: '800', letterSpacing: -1.5, textAlign: 'center', marginVertical: 6, fontVariant: ['tabular-nums'] },
  chips: { flexDirection: 'row', gap: 8, marginBottom: 10 },
  chip: { flex: 1, height: 42, borderRadius: 14, backgroundColor: 'rgba(244,114,182,0.14)', borderWidth: 1.5, borderColor: 'rgba(244,114,182,0.4)', alignItems: 'center', justifyContent: 'center' },
  chipText: { color: t.text, fontWeight: '800', fontSize: 15 },
  g: { height: 38, paddingHorizontal: 14, borderRadius: 19, backgroundColor: t.fill, borderWidth: 1.5, borderColor: t.line2, alignItems: 'center', justifyContent: 'center' },
  gOn: { backgroundColor: '#f472b6', borderColor: '#f472b6' },
  gText: { color: t.text, fontWeight: '700', fontSize: 13.5 },
  gInput: { width: 140, height: 38, borderRadius: 19, backgroundColor: t.fill2, color: t.text, paddingHorizontal: 14, fontWeight: '700' },
  done: { marginTop: 10, height: 54, borderRadius: 18, backgroundColor: t.btn, alignItems: 'center', justifyContent: 'center' },
  doneText: { color: t.onBtn, fontWeight: '800', fontSize: 16 },
});
