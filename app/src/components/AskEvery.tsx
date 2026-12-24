import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Check } from 'lucide-react-native';
import * as Haptics from 'expo-haptics';
import { isAsked, placeKey, toggleAsked, useConfig } from '../config';
import { mono, useStyles, type Theme } from '../theme';
import { Text } from '../ui';

/** A small switch beside the category grid: "ask every time" for places that mix kinds of things. Shows nothing for cash or a blank name. */
export function AskEvery({ merchant }: { merchant: string }) {
  const s = useStyles(mk);
  const { config, setConfig } = useConfig();
  if (!placeKey(merchant) || merchant === 'Cash / manual') return null;
  const on = isAsked(config, merchant);
  return (
    <Pressable
      onPress={() => { setConfig(toggleAsked(config, merchant)); Haptics.selectionAsync().catch(() => {}); }}
      accessibilityRole="switch" accessibilityState={{ checked: on }} accessibilityLabel={`Always ask for ${merchant}, never suggest a category`}
      style={s.row} hitSlop={6}
    >
      <View style={[s.box, on && s.boxOn]}>{on && <Check size={12} color={s.tick.color} strokeWidth={3.4} />}</View>
      <Text style={s.text} numberOfLines={1}>Always ask</Text>
    </Pressable>
  );
}

const mk = (t: Theme) => StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 44, paddingLeft: 8 },
  box: { width: 16, height: 16, borderRadius: 3, borderWidth: 1.5, borderColor: t.line2, alignItems: 'center', justifyContent: 'center' },
  boxOn: { backgroundColor: t.accent, borderColor: t.accent },
  tick: { color: t.onAccent },
  text: { color: t.dim, fontSize: 11.5, fontFamily: mono, fontWeight: '700', letterSpacing: 1 },
});
