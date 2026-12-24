import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Delete } from 'lucide-react-native';
import * as Haptics from 'expo-haptics';
import { mono, useStyles, useTheme, type Theme } from '../theme';
import { Text } from '../ui';

const KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '.', '0', '⌫'];

/** Amount entry as a string so "12." and "0.5" behave. Max 2 decimals, 7 integer digits. */
export function pressKey(v: string, k: string): string {
  if (k === '⌫') return v.slice(0, -1);
  if (k === '.') return v.includes('.') ? v : (v || '0') + '.';
  const [i, d] = v.split('.');
  if (d !== undefined ? d.length >= 2 : i.length >= 7) return v;
  return v === '0' ? k : v + k;
}

export function Keypad({ onKey }: { onKey: (k: string) => void }) {
  const s = useStyles(mk);
  const t = useTheme();
  return (
    <View style={s.pad}>
      {KEYS.map(k => (
        <Pressable key={k} accessibilityRole="button" accessibilityLabel={k === '⌫' ? 'Delete' : k === '.' ? 'Decimal point' : k}
          onPress={() => { Haptics.selectionAsync().catch(() => {}); onKey(k); }}
          style={({ pressed }) => [s.key, pressed && { backgroundColor: t.fill2 }]}>
          {k === '⌫' ? <Delete size={24} color={t.text} /> : <Text style={s.keyText}>{k}</Text>}
        </Pressable>
      ))}
    </View>
  );
}

const mk = (t: Theme) => StyleSheet.create({
  pad: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  key: { width: '31.9%', height: 58, borderRadius: 6, borderWidth: 1.5, borderColor: t.line2, alignItems: 'center', justifyContent: 'center' },
  keyText: { color: t.text, fontSize: 25, fontWeight: '500', fontFamily: mono },
});
