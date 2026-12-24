import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeInRight, FadeOutLeft } from 'react-native-reanimated';
import * as Haptics from 'expo-haptics';
import { Plus } from 'lucide-react-native';
import { NoteField } from '../components/NoteField';
import { learnedTag, suggestFor, useConfig } from '../config';
import { TagGrid } from '../components/TagGrid';
import { AccountRow, GroupToggle } from '../components/AccountRow';
import { SplitPanel } from '../components/SplitPanel';
import type { Account, Extra, Txn } from '../../modules/tally-capture/src';
import { guessAccount } from '../accounts';
import { Torn, receipt } from '../components/Torn';
import { mono, useStyles, useTheme, type Theme } from '../theme';
import { ago, rupees } from '../format';

type Props = {
  queue: Txn[]; accounts: Account[]; history: Txn[];
  onDone: (id: string, tag: string, account: string, share: number, x: Extra) => void; onAdd: () => void;
};

/** The wall: one untagged payment at a time, nothing else reachable until the queue is empty. */
export function Gate({ queue, accounts, history, onDone, onAdd }: Props) {
  const th = useTheme();
  const s = useStyles(mk);
  const t = queue[0];
  return (
    <View style={s.wrap}>
      <View style={s.top}>
        <Text style={s.brand}>Tally</Text>
        <View style={s.count}><Text style={s.countText}>{queue.length} to tag</Text></View>
        <View style={{ flex: 1 }} />
        <Pressable onPress={onAdd} accessibilityLabel="Add a cash spend" style={s.add}><Plus size={22} color={th.text} strokeWidth={2.6} /></Pressable>
      </View>
      {/* key = fresh state (account guess, group off) for every payment */}
      <Classifier key={t.id} txn={t} accounts={accounts} history={history} onDone={onDone} />
    </View>
  );
}

function Classifier({ txn: t, accounts, history, onDone }: Omit<Props, 'queue' | 'onAdd'> & { txn: Txn }) {
  const s = useStyles(mk);
  const [account, setAccount] = useState<string | null>(() => guessAccount(t.app, history, accounts));
  const [group, setGroup] = useState(false);
  const [tag, setTag] = useState<string | null>(null);
  const [note, setNote] = useState('');
  const { config } = useConfig();
  const suggest = learnedTag(history, t.merchant) ?? suggestFor(config, t.merchant);

  const pick = (id: string) => {
    if (!account) return Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning).catch(() => {});
    if (group) setTag(id); else onDone(t.id, id, account, t.amount, { note });
  };

  return (
    <>
      <View style={s.hero}>
        <Animated.View entering={FadeInRight.duration(220)} exiting={FadeOutLeft.duration(150)} style={{ alignSelf: 'stretch' }}>
         <Torn style={s.card}>
          <Text style={s.kicker}>YOU PAID</Text>
          <Text style={s.amount} adjustsFontSizeToFit numberOfLines={1}>{rupees(t.amount)}</Text>
          <Text style={s.merchant} numberOfLines={2}>{t.merchant}</Text>
          <Text style={s.meta}>{t.app} · {ago(t.ts)}</Text>
         </Torn>
          <View style={{ height: 6 }} />
          <NoteField value={note} onChange={setNote} />
        </Animated.View>
      </View>

      {tag && account ? (
        <SplitPanel amount={t.amount} onBack={() => setTag(null)} onDone={(share, grp) => onDone(t.id, tag, account, share, { note, group: grp ?? undefined })} />
      ) : (
        <>
          <Text style={s.label}>{account ? 'Paid from' : 'Paid from: pick one'}</Text>
          <AccountRow accounts={accounts} value={account} onChange={setAccount} highlight />
          <View style={{ height: 8 }} />
          <GroupToggle value={group} onChange={setGroup} />
          <Text style={[s.label, { marginTop: 12 }]}>What was it for?</Text>
          <TagGrid onPick={pick} disabled={!account} suggest={suggest} maxHeight={250} />
        </>
      )}
    </>
  );
}

const mk = (t: Theme, R = receipt(t)) => StyleSheet.create({
  wrap: { flex: 1, paddingHorizontal: 18, paddingBottom: 14 },
  top: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingTop: 10 },
  brand: { color: t.text, fontSize: 26, fontWeight: '800', letterSpacing: -0.5 },
  count: { backgroundColor: '#f87171', borderRadius: 12, paddingHorizontal: 10, paddingVertical: 3 },
  countText: { color: '#1a0606', fontWeight: '800', fontSize: 12.5 },
  add: { width: 46, height: 46, borderRadius: 10, backgroundColor: t.fill, borderWidth: 1, borderColor: t.line2, alignItems: 'center', justifyContent: 'center' },
  hero: { flex: 1, justifyContent: 'center', minHeight: 120 },
  card: { alignItems: 'center', paddingVertical: 20, paddingHorizontal: 20, paddingBottom: 22 },
  kicker: { color: R.ink2, fontSize: 12, fontFamily: mono, fontWeight: '700', letterSpacing: 4 },
  amount: { color: R.ink, fontSize: 56, fontWeight: '800', letterSpacing: -2, marginVertical: 2, maxWidth: '100%', fontFamily: mono },
  merchant: { color: R.ink, fontSize: 18, fontFamily: mono, fontWeight: '700', textAlign: 'center' },
  meta: { color: R.ink2, fontSize: 12.5, fontFamily: mono, marginTop: 4 },
  label: { color: t.dim, fontSize: 13, fontWeight: '700', marginBottom: 6, marginLeft: 4 },
});
