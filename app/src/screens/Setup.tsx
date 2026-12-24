import React from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { Bell, BellRing, Check, ShieldCheck, type LucideIcon } from 'lucide-react-native';
import { onPaper, useStyles, useTheme, type Theme } from '../theme';
import { Btn, Cap, Mark, Rule, Slip, Stamp, Text } from '../ui';

type Props = { access: boolean; alerts: boolean; onAccess: () => void; onAlerts: () => void; onAppInfo: () => void };

/** Two permissions, laid out as two lines on a bill. Each line is stamped when it is settled. */
export function Setup({ access, alerts, onAccess, onAlerts, onAppInfo }: Props) {
  const s = useStyles(mk);
  return (
    <ScrollView contentContainerStyle={s.wrap} showsVerticalScrollIndicator={false}>
      <View style={s.brand}><Mark size={24} color={useTheme().text} /><Text style={s.brandText}>TALLY</Text></View>
      <Text style={s.h1}>Two quick{'\n'}permissions</Text>
      <Text style={s.sub}>Tally needs them to see your payments the moment they happen. Everything is read and kept on this phone only.</Text>
      <Slip>
        <Step n={1} done={access} icon={Bell} title="Notification access" text="So Tally can see UPI and bank notifications, even the small ones banks never SMS." action="Allow access" onPress={onAccess} />
        <Rule style={{ marginVertical: 14 }} />
        <Step n={2} done={alerts} icon={BellRing} title="Show alerts" text="So a payment pops up the second it's detected and a reminder stays until it's tagged." action="Allow alerts" onPress={onAlerts} />
      </Slip>
      {!access && <Btn kind="ghost" size="md" icon={ShieldCheck} label="Switch greyed out? Get help" hint="Opens App info. Use the menu at the top right, then Allow restricted settings." onPress={onAppInfo} style={{ marginTop: 18 }} />}
    </ScrollView>
  );
}

function Step({ n, done, icon: Icon, title, text, action, onPress }: { n: number; done: boolean; icon: LucideIcon; title: string; text: string; action: string; onPress: () => void }) {
  const p = useStyles(mkSlip);
  const t = onPaper(useTheme());
  return (
    <View accessible={done} accessibilityLabel={done ? `${title}, allowed` : undefined}>
      <View style={p.head}>
        <Cap>Item {n}</Cap>
        {done && <Stamp label="ALLOWED" color={t.ok} tilt={-5} />}
      </View>
      <View style={p.line}>
        <View style={p.icon}>{done ? <Check size={22} color={t.ok} strokeWidth={3} /> : <Icon size={22} color={t.text} />}</View>
        <View style={{ flex: 1 }}>
          <Text style={p.title}>{title}</Text>
          <Text style={p.text}>{text}</Text>
        </View>
      </View>
      {!done && <Btn kind="accent" label={action} onPress={onPress} style={{ marginTop: 14 }} />}
    </View>
  );
}

const mk = (t: Theme) => StyleSheet.create({
  wrap: { paddingHorizontal: 20, paddingTop: 24, paddingBottom: 30 },
  brand: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 26 },
  brandText: { color: t.text, fontFamily: 'monospace', fontWeight: '700', letterSpacing: 4, fontSize: 15 },
  h1: { color: t.text, fontSize: 36, fontWeight: '600', letterSpacing: -1, lineHeight: 42 },
  sub: { color: t.dim, fontSize: 15, lineHeight: 22, marginTop: 12, marginBottom: 24 },
});
const mkSlip = (t0: Theme) => { const t = onPaper(t0); return StyleSheet.create({
  head: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', minHeight: 30 },
  line: { flexDirection: 'row', gap: 14, marginTop: 8 },
  icon: { width: 42, height: 42, borderRadius: 4, borderWidth: 1.5, borderColor: t.line2, alignItems: 'center', justifyContent: 'center' },
  title: { color: t.text, fontSize: 17, fontWeight: '700' },
  text: { color: t.dim, fontSize: 13.5, lineHeight: 20, marginTop: 4 },
}); };
