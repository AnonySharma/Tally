import React from 'react';
import { FlatList, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Moon, Plus } from 'lucide-react-native';
import type { Account, Txn } from '../../modules/tally-capture/src';
import { balanceOf } from '../accounts';
import { ICONS, tagIn, useConfig } from '../config';
import { ago, rupees } from '../format';
import { useStyles, useTheme, type Theme } from '../theme';

/** Full-page nightly check: everything is tagged by now (the Gate guarantees it), so this is the last look + cash top-up. */
export function Nightly({ today, txns, accounts, onEdit, onAdd, onDone }: { today: Txn[]; txns: Txn[]; accounts: Account[]; onEdit: (t: Txn) => void; onAdd: () => void; onDone: () => void }) {
  const s = useStyles(mk);
  const th = useTheme();
  const { config } = useConfig();
  const spent = today.reduce((n, t) => n + (t.share ?? t.amount), 0);
  return (
    <View style={s.wrap}>
      <FlatList
        data={today}
        keyExtractor={t => t.id}
        contentContainerStyle={{ paddingHorizontal: 18, paddingBottom: 150 }}
        ListHeaderComponent={
          <View style={{ paddingTop: 24 }}>
            <Moon size={34} color="#a78bfa" />
            <Text style={s.title}>Nightly check</Text>
            <Text style={s.sub}>{today.length ? `${today.length} payments today · ${rupees(spent)} your share` : 'No payments recorded today.'}{'\n'}Spent cash or paid some other way? Add it now.</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ flexGrow: 0, marginTop: 18 }} contentContainerStyle={{ gap: 10 }}>
              {accounts.map(a => (
                <View key={a.id} style={s.acct}><Text style={s.acctName} numberOfLines={1}>{a.name}</Text><Text style={s.acctBal}>{rupees(balanceOf(a, txns))}</Text></View>
              ))}
            </ScrollView>
            <Pressable onPress={onAdd} style={s.add}><Plus size={18} color={th.link} /><Text style={s.addText}>Add a cash or missed spend</Text></Pressable>
            {today.length > 0 && <Text style={s.section}>TODAY · tap to fix</Text>}
          </View>
        }
        renderItem={({ item }) => {
          const tag = tagIn(config, item.tag); const I = ICONS[tag?.icon ?? 'dots'] ?? ICONS.dots;
          return (
            <Pressable onPress={() => onEdit(item)} style={s.row}>
              <View style={[s.dot, { backgroundColor: (tag?.color ?? '#9ca3af') + '26' }]}><I size={18} color={tag?.color ?? '#9ca3af'} /></View>
              <View style={{ flex: 1 }}><Text style={s.merchant} numberOfLines={1}>{item.merchant}</Text><Text style={s.meta} numberOfLines={1}>{tag?.label ?? item.tag}{item.note ? ` · ${item.note}` : ''} · {ago(item.ts)}</Text></View>
              <Text style={s.amt}>{rupees(item.share ?? item.amount)}</Text>
            </Pressable>
          );
        }}
      />
      <View style={s.bar}><Pressable onPress={onDone} style={s.done} accessibilityRole="button"><Text style={s.doneText}>All done for today</Text></Pressable></View>
    </View>
  );
}

const mk = (t: Theme) => StyleSheet.create({
  wrap: { flex: 1 },
  title: { color: t.text, fontSize: 34, fontWeight: '800', letterSpacing: -0.8, marginTop: 10 },
  sub: { color: t.dim, fontSize: 14.5, lineHeight: 21, marginTop: 6 },
  acct: { minWidth: 130, padding: 14, borderRadius: 20, backgroundColor: t.card, borderWidth: 1, borderColor: t.line },
  acctName: { color: t.dim, fontSize: 12.5, fontWeight: '700', maxWidth: 160 },
  acctBal: { color: t.text, fontSize: 22, fontWeight: '800', letterSpacing: -0.5, marginTop: 2, fontVariant: ['tabular-nums'] },
  add: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 16 },
  addText: { color: t.link, fontWeight: '800', fontSize: 15 },
  section: { color: t.faint, fontSize: 12, fontWeight: '800', letterSpacing: 1.2, marginBottom: 8 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12, borderRadius: 18, marginBottom: 6, backgroundColor: t.fill },
  dot: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  merchant: { color: t.text, fontSize: 15.5, fontWeight: '700' },
  meta: { color: t.dim, fontSize: 12.5, marginTop: 1 },
  amt: { color: t.text, fontSize: 16, fontWeight: '800', fontVariant: ['tabular-nums'] },
  bar: { position: 'absolute', left: 0, right: 0, bottom: 0, padding: 18, backgroundColor: t.bg },
  done: { height: 58, borderRadius: 20, backgroundColor: '#a78bfa', alignItems: 'center', justifyContent: 'center' },
  doneText: { color: '#0b0b0f', fontWeight: '800', fontSize: 17 },
});
