import React, { useCallback, useEffect } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Lock as LockIcon } from 'lucide-react-native';
import * as LocalAuth from 'expo-local-authentication';
import { useStyles, type Theme, useTheme } from '../theme';

export const authenticate = (message = 'Unlock Tally') =>
  LocalAuth.authenticateAsync({ promptMessage: message }).then(r => r.success).catch(() => false);

/** Covers the app until the phone's fingerprint, face or PIN says it's me. */
export function Lock({ onUnlock }: { onUnlock: () => void }) {
  const s = useStyles(mk); const t = useTheme();
  const go = useCallback(() => { authenticate().then(ok => ok && onUnlock()); }, [onUnlock]);
  useEffect(() => { go(); }, [go]);
  return (
    <View style={s.wrap}>
      <View style={s.icon}><LockIcon size={30} color={t.onAccent} strokeWidth={2.2} /></View>
      <Text style={s.title}>Tally is locked</Text>
      <Pressable onPress={go} style={s.btn} accessibilityRole="button"><Text style={s.btnText}>Unlock</Text></Pressable>
    </View>
  );
}

const mk = (t: Theme) => StyleSheet.create({
  wrap: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 16, backgroundColor: t.bg },
  icon: { width: 64, height: 64, borderRadius: 18, backgroundColor: t.accent, alignItems: 'center', justifyContent: 'center' },
  title: { color: t.text, fontSize: 22, fontWeight: '800' },
  btn: { paddingHorizontal: 28, height: 46, borderRadius: 12, backgroundColor: t.fill2, alignItems: 'center', justifyContent: 'center' },
  btnText: { color: t.text, fontWeight: '700', fontSize: 15 },
});
