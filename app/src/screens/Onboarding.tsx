import React from 'react';
import { StyleSheet, View } from 'react-native';
import { AccountsEditor, starterAccounts } from '../components/AccountsEditor';
import type { Account } from '../../modules/tally-capture/src';
import { useStyles, useTheme, type Theme } from '../theme';
import { Cap, Text } from '../ui';

export function Onboarding({ onSave }: { onSave: (a: Account[]) => void }) {
  const s = useStyles(mk);
  const t = useTheme();
  return (
    <View style={s.wrap}>
      <Cap color={t.accent}>Opening balances</Cap>
      <Text style={s.h1}>Where does your{'\n'}money sit?</Text>
      <Text style={s.sub}>Pick your banks and enter today’s balance. You’ll choose one for every payment, so the balances stay true.</Text>
      <AccountsEditor fill accounts={starterAccounts()} onSave={onSave} cta="Start tagging" />
    </View>
  );
}
const mk = (t: Theme) => StyleSheet.create({
  wrap: { flex: 1, paddingHorizontal: 20, paddingTop: 28, paddingBottom: 12 },
  h1: { color: t.text, fontSize: 34, fontWeight: '600', letterSpacing: -1, lineHeight: 40, marginTop: 8 },
  sub: { color: t.dim, fontSize: 14.5, lineHeight: 21, marginTop: 10, marginBottom: 18 },
});
