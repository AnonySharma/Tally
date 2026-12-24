import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Bell, BellRing, Check, ShieldCheck } from 'lucide-react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { useStyles, useTheme, type Theme } from '../theme';

type Props = { access: boolean; alerts: boolean; onAccess: () => void; onAlerts: () => void; onAppInfo: () => void };

export function Setup({ access, alerts, onAccess, onAlerts, onAppInfo }: Props) {
  const s = useStyles(mk);
  const th = useTheme();
  return (
    <View style={s.wrap}>
      <Text style={s.h1}>Two quick{'\n'}permissions</Text>
      <Text style={s.sub}>Tally needs them to see your payments the moment they happen. Everything is read and kept on this phone only.</Text>

      <Step done={access} icon={Bell} title="Notification access" text="So Tally can see UPI and bank notifications, even the small ones banks never SMS." action="Allow access" onPress={onAccess} />
      <Step done={alerts} icon={BellRing} title="Show alerts" text="So a payment pops up the second it's detected and a reminder stays until it's tagged." action="Allow alerts" onPress={onAlerts} />

      {!access && (
        <Pressable onPress={onAppInfo} style={s.help}>
          <ShieldCheck size={16} color={th.link} />
          <Text style={s.helpText}>Toggle greyed out? Open App info → ⋮ → “Allow restricted settings”, then try again.</Text>
        </Pressable>
      )}
    </View>
  );
}

function Step({ done, icon: Icon, title, text, action, onPress }: any) {
  const s = useStyles(mk);
  const th = useTheme();
  return (
    <View style={[s.card, done && { opacity: 0.55 }]}>
      <View style={s.icon}>{done ? <Check size={24} color="#34d399" strokeWidth={3} /> : <Icon size={24} color={th.text} />}</View>
      <View style={{ flex: 1 }}>
        <Text style={s.title}>{title}</Text>
        <Text style={s.text}>{text}</Text>
        {!done && (
          <Pressable onPress={onPress} accessibilityRole="button" style={{ marginTop: 12 }}>
            <LinearGradient colors={['#34d399', '#2dd4bf']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={s.btn}>
              <Text style={s.btnText}>{action}</Text>
            </LinearGradient>
          </Pressable>
        )}
      </View>
    </View>
  );
}

const mk = (t: Theme) => StyleSheet.create({
  wrap: { flex: 1, paddingHorizontal: 22, paddingTop: 36 },
  h1: { color: t.text, fontSize: 38, fontWeight: '800', letterSpacing: -1, lineHeight: 42 },
  sub: { color: t.dim, fontSize: 15, lineHeight: 21, marginTop: 12, marginBottom: 24 },
  card: { flexDirection: 'row', gap: 14, padding: 16, borderRadius: 22, backgroundColor: t.fill, marginBottom: 12 },
  icon: { width: 46, height: 46, borderRadius: 23, backgroundColor: t.fill, alignItems: 'center', justifyContent: 'center' },
  title: { color: t.text, fontSize: 17, fontWeight: '800' },
  text: { color: t.dim, fontSize: 13.5, lineHeight: 19, marginTop: 3 },
  btn: { height: 46, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  btnText: { color: '#04140d', fontWeight: '800', fontSize: 15 },
  help: { flexDirection: 'row', gap: 8, alignItems: 'flex-start', marginTop: 8, padding: 4 },
  helpText: { color: t.link, fontSize: 13, flex: 1, lineHeight: 18 },
});
