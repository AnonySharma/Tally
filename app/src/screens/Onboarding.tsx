import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { AccountsEditor, starterAccounts } from '../components/AccountsEditor';
import type { Account } from '../../modules/tally-capture/src';
import { useStyles, type Theme } from '../theme';

export function Onboarding({ onSave }: { onSave: (a: Account[]) => void }) {
  const s = useStyles(mk);
  return (
    <View style={s.wrap}>
      <Text style={s.step}>STEP 1 OF 1</Text>
      <Text style={s.h1}>Where does your{'\n'}money sit?</Text>
      <Text style={s.sub}>Pick your banks and enter today’s balance. You’ll choose one for every payment, so the balances stay true.</Text>
      <AccountsEditor fill accounts={starterAccounts()} onSave={onSave} cta="Start tagging" />
    </View>
  );
}
const mk = (t: Theme) => StyleSheet.create({
  wrap: { flex: 1, paddingHorizontal: 20, paddingTop: 28, paddingBottom: 12 },
  step: { color: t.accent, fontSize: 12, fontWeight: '800', letterSpacing: 1.6, marginBottom: 8 },
  h1: { color: t.text, fontSize: 36, fontWeight: '800', letterSpacing: -1, lineHeight: 40 },
  sub: { color: t.dim, fontSize: 14.5, lineHeight: 20, marginTop: 10, marginBottom: 18 },
});
