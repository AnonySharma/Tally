import React, { useCallback, useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import * as LocalAuth from 'expo-local-authentication';
import { useStyles, type Theme, useTheme } from '../theme';
import { Btn, Mark, Text } from '../ui';

export const authenticate = (message = 'Unlock Tally') =>
  LocalAuth.authenticateAsync({ promptMessage: message }).then(r => r.success).catch(() => false);

/** Covers the app until the phone's fingerprint, face or PIN says it's me. */
export function Lock({ onUnlock }: { onUnlock: () => void }) {
  const s = useStyles(mk); const t = useTheme();
  const go = useCallback(() => { authenticate().then(ok => ok && onUnlock()); }, [onUnlock]);
  useEffect(() => { go(); }, [go]);
  return (
    <View style={s.wrap}>
      <Mark size={56} color={t.text} />
      <Text style={s.title}>TALLY IS LOCKED</Text>
      <Btn label="Unlock" onPress={go} style={{ alignSelf: 'stretch', marginHorizontal: 40 }} />
    </View>
  );
}

const mk = (t: Theme) => StyleSheet.create({
  wrap: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 22, backgroundColor: t.bg },
  title: { color: t.text, fontSize: 15, fontFamily: 'monospace', fontWeight: '700', letterSpacing: 3 },
});
