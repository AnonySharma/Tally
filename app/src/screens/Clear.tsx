import React from 'react';
import { FlatList, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import Animated, { ZoomIn } from 'react-native-reanimated';
import { BarChart3, Check, Plus, Settings } from 'lucide-react-native';
import { LinearGradient } from 'expo-linear-gradient';
import type { Account, Txn } from '../../modules/tally-capture/src';
import { Badge } from '../components/AccountsEditor';
import { balanceOf } from '../accounts';
import { ICONS, tagIn, useConfig } from '../config';
import { useStyles, useTheme, type Theme } from '../theme';
import { ago, rupees } from '../format';

/** Shown when nothing is waiting. Recent list exists only so a mis-tap can be fixed. */
export function Clear({ recent, txns, accounts, onEdit, onAdd, onAccounts, onSettings, onInsights }: { onSettings: () => void; onInsights: () => void; recent: Txn[]; txns: Txn[]; accounts: Account[]; onEdit: (t: Txn) => void; onAdd: () => void; onAccounts: () => void }) {
  const s = useStyles(mk);
  const t = useTheme();
  const { config } = useConfig();
  return (
    <View style={s.wrap}>
      <FlatList
        data={recent}
        keyExtractor={t => t.id}
        contentContainerStyle={{ paddingHorizontal: 18, paddingBottom: 120 }}
        ListHeaderComponent={
          <View style={s.head}>
            <View style={s.bar}><Text style={s.brand}>Tally</Text><View style={s.icons}><Pressable onPress={onInsights} hitSlop={8} style={s.ibtn} accessibilityLabel="Insights"><BarChart3 size={20} color={t.mid} /></Pressable><Pressable onPress={onSettings} hitSlop={8} style={s.ibtn} accessibilityLabel="Settings"><Settings size={20} color={t.mid} /></Pressable></View></View>
            <Animated.View entering={ZoomIn.springify().damping(14)} style={s.okWrap}>
              <LinearGradient colors={['#34d399', '#2dd4bf']} style={s.ok}><Check size={54} color="#04140d" strokeWidth={3.2} /></LinearGradient>
            </Animated.View>
            <Text style={s.title}>All tagged</Text>
            <Text style={s.sub}>Every payment is accounted for.{'\n'}Tally will tap you the moment the next one lands.</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ alignSelf: 'stretch', flexGrow: 0, marginTop: 26 }} contentContainerStyle={{ gap: 10 }}>
              {accounts.map(a => (
                <Pressable key={a.id} onPress={onAccounts} style={s.acct} accessibilityLabel={`${a.name} balance ${rupees(balanceOf(a, txns))}. Edit accounts`}>
                  <View style={s.acctTop}><Badge name={a.name} kind={a.kind} size={22} /><Text style={s.acctName} numberOfLines={1}>{a.name}</Text></View>
                  <Text style={s.acctBal}>{rupees(balanceOf(a, txns))}</Text>
                </Pressable>
              ))}
            </ScrollView>
            {recent.length > 0 && <Text style={s.section}>RECENT · tap to fix a tag</Text>}
          </View>
        }
        renderItem={({ item }) => {
          const tag = tagIn(config, item.tag); const Icon = ICONS[tag?.icon ?? 'dots'];
          return (
            <Pressable onPress={() => onEdit(item)} style={s.row} accessibilityLabel={`${item.merchant}, ${rupees(item.amount)}, ${item.tag}. Change tag`}>
              <View style={[s.dot, { backgroundColor: (tag?.color ?? '#9ca3af') + '26' }]}>{tag && <Icon size={18} color={tag.color} strokeWidth={2.4} />}</View>
              <View style={{ flex: 1 }}>
                <Text style={s.merchant} numberOfLines={1}>{item.merchant}</Text>
                <Text style={s.meta}>{tag?.label ?? item.tag}{item.group ? ` · ${item.group}` : ''}{item.share != null && item.share < item.amount ? ' · group' : ''} · {ago(item.ts)}</Text>
              </View>
              <View style={{ alignItems: 'flex-end' }}><Text style={s.amt}>{rupees(item.share ?? item.amount)}</Text>{item.share != null && item.share < item.amount && <Text style={s.meta}>of {rupees(item.amount)}</Text>}</View>
            </Pressable>
          );
        }}
      />
      <Pressable onPress={onAdd} accessibilityLabel="Add a cash spend" style={s.fab}>
        <LinearGradient colors={['#34d399', '#2dd4bf']} style={s.fabIn}><Plus size={30} color="#04140d" strokeWidth={2.8} /></LinearGradient>
      </Pressable>
    </View>
  );
}

const mk = (t: Theme) => StyleSheet.create({
  wrap: { flex: 1 },
  icons: { flexDirection: 'row', gap: 8 },
  ibtn: { width: 40, height: 40, borderRadius: 20, backgroundColor: t.fill, alignItems: 'center', justifyContent: 'center' },
  head: { alignItems: 'center', paddingTop: 10 },
  bar: { alignSelf: 'stretch', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  brand: { color: t.text, fontSize: 26, fontWeight: '800', letterSpacing: -0.5 },
  okWrap: { marginTop: 36, shadowColor: '#34d399', shadowOpacity: t.glow, shadowRadius: 30, elevation: 12 },
  ok: { width: 116, height: 116, borderRadius: 58, alignItems: 'center', justifyContent: 'center' },
  title: { color: t.text, fontSize: 30, fontWeight: '800', letterSpacing: -0.6, marginTop: 22 },
  sub: { color: t.dim, fontSize: 14.5, lineHeight: 21, textAlign: 'center', marginTop: 8 },
  section: { alignSelf: 'flex-start', color: t.faint, fontSize: 12, fontWeight: '800', letterSpacing: 1.2, marginTop: 36, marginBottom: 8 },
  acct: { minWidth: 130, padding: 14, borderRadius: 20, backgroundColor: t.card, borderWidth: 1, borderColor: t.line },
  acctTop: { flexDirection: 'row', alignItems: 'center', gap: 7 },
  acctName: { color: t.dim, fontSize: 12.5, fontWeight: '700', maxWidth: 160 },
  acctBal: { color: t.text, fontSize: 22, fontWeight: '800', letterSpacing: -0.5, marginTop: 2, fontVariant: ['tabular-nums'] },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12, borderRadius: 18, marginBottom: 6, backgroundColor: t.card, borderWidth: 1, borderColor: t.line },
  dot: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  merchant: { color: t.text, fontSize: 15.5, fontWeight: '700' },
  meta: { color: t.dim, fontSize: 12.5, marginTop: 1 },
  amt: { color: t.text, fontSize: 16, fontWeight: '800', fontVariant: ['tabular-nums'] },
  fab: { position: 'absolute', right: 22, bottom: 26, shadowColor: '#34d399', shadowOpacity: 0.5, shadowRadius: 16, elevation: 10 },
  fabIn: { width: 64, height: 64, borderRadius: 32, alignItems: 'center', justifyContent: 'center' },
});
