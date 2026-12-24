import React, { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { ChevronLeft, Minus, Plus } from 'lucide-react-native';
import * as Haptics from 'expo-haptics';
import { useConfig } from '../config';
import { Keypad, pressKey } from './Keypad';
import { rupees } from '../format';
import { round2 } from '../accounts';
import { mono, useStyles, useTheme, type Theme } from '../theme';
import { Btn, Cap, Chip, Seg, Text, TextInput } from '../ui';

const MIN = 2, MAX = 30;

/**
 * "What was my part?" Content-sized, so its host decides where it sits (the Add sheet pins it to the bottom).
 * Top to bottom: my share, split group, equal or custom, then the stepper or keypad and Done, so the busiest controls are under the thumb.
 * Equal split: "how many people" with a stepper, remembered per group. Custom: the keypad, for unequal bills.
 * `onDone` also gets the head-count when the split was equal, so the host can remember it.
 */
export function SplitPanel({ amount, onDone, onBack }: { amount: number; onDone: (share: number, group: string | null, people: number | null) => void; onBack: () => void }) {
  const s = useStyles(mk);
  const t = useTheme();
  const { config, addGroup } = useConfig();
  const people = config.groupPeople ?? {};
  const [mode, setMode] = useState<'equal' | 'custom'>('equal');
  const [n, setN] = useState(() => clamp(people[''] ?? MIN));
  const [v, setV] = useState('');
  const [group, setGroup] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const [draft, setDraft] = useState('');
  const equal = mode === 'equal';
  const share = equal ? round2(amount / n) : parseFloat(v) || 0;
  // Custom may be zero: someone else covers it all, and it waits under "Owed to you" until it is paid back.
  const ok = equal ? share > 0 && share <= amount : v !== '' && share >= 0 && share <= amount;
  const step = (d: number) => { Haptics.selectionAsync().catch(() => {}); setN(x => clamp(x + d)); };
  const pickGroup = (g: string | null) => { setGroup(g); if (g && people[g]) setN(clamp(people[g])); };
  return (
    <View>
      <View style={s.head}>
        <Pressable onPress={onBack} style={s.back} accessibilityRole="button" accessibilityLabel="Back to details"><ChevronLeft size={22} color={t.text} /></Pressable>
        <Cap style={{ flex: 1 }}>Your share of {rupees(amount)}</Cap>
      </View>
      <Text style={[s.share, !ok && !equal && v !== '' && { color: t.danger }]} accessibilityLiveRegion="polite" accessibilityLabel={`Your share ${share ? rupees(share) : 'zero'}`}>
        {equal || v ? rupees(share) : '₹0'}
      </Text>
      <Text style={s.sub}>{equal ? `${rupees(amount)} ÷ ${n} people` : 'Type exactly what you owe (0 if it is all claimable)'}</Text>

      <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled" style={s.groups} contentContainerStyle={{ gap: 8, alignItems: 'center' }}>
        {config.groups.map(g => <Chip key={g} label={g} on={group === g} onPress={() => pickGroup(group === g ? null : g)} />)}
        {adding ? (
          <TextInput value={draft} onChangeText={setDraft} autoFocus placeholder="Group name" placeholderTextColor={t.faint} maxLength={24} style={s.gInput} accessibilityLabel="New group name"
            onSubmitEditing={() => { const x = draft.trim(); if (x) { addGroup(x); pickGroup(x); } setAdding(false); setDraft(''); }} onBlur={() => setAdding(false)} returnKeyType="done" />
        ) : (
          <Chip label="+ Group" dashed onPress={() => setAdding(true)} a11y="Create a new split group" />
        )}
      </ScrollView>

      <Seg style={{ marginBottom: 12 }} value={mode} onChange={setMode} options={[{ id: 'equal', label: 'Equal split' }, { id: 'custom', label: 'Custom amount' }]} />

      {equal ? (
        <View style={s.stepRow}>
          <Text style={s.stepLabel}>Split between</Text>
          <View style={s.stepper}>
            <Pressable onPress={() => step(-1)} disabled={n <= MIN} style={[s.stepBtn, n <= MIN && { opacity: 0.35 }]} accessibilityRole="button" accessibilityLabel="Fewer people"><Minus size={22} color={t.text} strokeWidth={2.4} /></Pressable>
            <Text style={s.count} accessibilityLiveRegion="polite" accessibilityLabel={`${n} people`}>{n}</Text>
            <Pressable onPress={() => step(1)} disabled={n >= MAX} style={[s.stepBtn, n >= MAX && { opacity: 0.35 }]} accessibilityRole="button" accessibilityLabel="More people"><Plus size={22} color={t.text} strokeWidth={2.4} /></Pressable>
          </View>
          <Text style={s.stepLabel}>people</Text>
        </View>
      ) : (
        <Keypad onKey={k => setV(p => pressKey(p, k))} />
      )}
      <Btn label={ok ? `Save · my share ${rupees(share)}` : 'Enter your share'} a11y={ok ? `Save, my share ${rupees(share)}` : 'Enter your share'} onPress={() => onDone(share, group, equal ? n : null)} disabled={!ok} style={{ marginTop: 12 }} />
    </View>
  );
}

const clamp = (x: number) => Math.min(MAX, Math.max(MIN, Math.round(x) || MIN));

const mk = (t: Theme) => StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  back: { width: 48, height: 48, alignItems: 'center', justifyContent: 'center' },
  share: { color: t.text, fontFamily: mono, fontSize: 46, fontWeight: '600', letterSpacing: -1, textAlign: 'center', marginTop: 4 },
  sub: { color: t.dim, fontFamily: mono, fontSize: 12.5, textAlign: 'center', marginTop: 2, marginBottom: 12 },
  groups: { flexGrow: 0, marginBottom: 12 },
  gInput: { width: 150, minHeight: 48, borderBottomWidth: 1.5, borderBottomColor: t.line2, color: t.text, paddingHorizontal: 4, fontWeight: '600' },
  stepRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 64, gap: 8 },
  stepLabel: { color: t.dim, fontFamily: mono, fontSize: 13, fontWeight: '600' },
  stepper: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  stepBtn: { width: 56, height: 56, borderRadius: 6, borderWidth: 1.5, borderColor: t.line2, alignItems: 'center', justifyContent: 'center' },
  count: { minWidth: 56, textAlign: 'center', color: t.text, fontFamily: mono, fontSize: 32, fontWeight: '700' },
});
