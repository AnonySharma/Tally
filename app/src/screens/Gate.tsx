import React, { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import Animated, { FadeInRight, FadeOutLeft } from 'react-native-reanimated';
import * as Haptics from 'expo-haptics';
import { Plus } from 'lucide-react-native';
import { NoteField } from '../components/NoteField';
import { moveTags, suggestion, tagIn, useConfig } from '../config';
import { AskEvery } from '../components/AskEvery';
import { TagGrid } from '../components/TagGrid';
import { AccountRow, GroupToggle } from '../components/AccountRow';
import { SplitPanel } from '../components/SplitPanel';
import { CategorySplit, SplitLink } from '../components/CategorySplit';
import type { Account, Extra, Txn } from '../../modules/tally-capture/src';
import { guessAccount } from '../accounts';
import { Barcode, Cap, IconBtn, Mark, Rule, Slip, Stamp, Text } from '../ui';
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
        <Mark size={26} color={th.text} />
        <Text style={s.brand} accessibilityRole="header">TALLY</Text>
        <View style={s.count} accessible accessibilityLabel={`${queue.length} payments to tag`}><Text style={s.countText}>{queue.length} TO TAG</Text></View>
        <View style={{ flex: 1 }} />
        <IconBtn icon={Plus} label="Add a cash spend" onPress={onAdd} />
      </View>
      {/* key = fresh state (account guess, group off) for every payment */}
      <Classifier key={t.id} txn={t} accounts={accounts} history={history} onDone={onDone} />
    </View>
  );
}

/** The slip itself: reads ink-on-paper colours because it is rendered inside a Slip. */
function Bill({ txn: t }: { txn: Txn }) {
  const s = useStyles(mkBill);
  const th = useTheme();
  return (
    <View style={{ alignItems: 'center' }}>
      <Text style={s.kicker}>YOU PAID</Text>
      <Text style={s.amount} adjustsFontSizeToFit numberOfLines={1}>{rupees(t.amount)}</Text>
      <Text style={s.merchant} numberOfLines={2}>{t.merchant}</Text>
      <Text style={s.meta}>{t.app} · {ago(t.ts)}</Text>
      <Rule style={{ alignSelf: 'stretch', marginVertical: 10 }} />
      <View style={{ alignSelf: 'stretch', flexDirection: 'row', alignItems: 'center', gap: 14 }}>
        <View style={{ flex: 1 }}><Barcode seed={t.id} height={26} /></View>
        <Stamp label="UNTAGGED" color={th.danger} tilt={-6} />
      </View>
    </View>
  );
}

function Classifier({ txn: t, accounts, history, onDone }: Omit<Props, 'queue' | 'onAdd'> & { txn: Txn }) {
  const s = useStyles(mk);
  const th = useTheme();
  const [account, setAccount] = useState<string | null>(() => guessAccount(t.app, history, accounts));
  const [group, setGroup] = useState(false);
  const [tag, setTag] = useState<string | null>(null);
  const [cats, setCats] = useState(false);
  const [note, setNote] = useState('');
  /** A money-moves category was picked and there is another account it could have gone to: ask which. */
  const [moved, setMoved] = useState<string | null>(null);
  const { config, setConfig } = useConfig();
  const suggest = suggestion(config, history, t.merchant);

  const pick = (id: string) => {
    if (!account) return Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning).catch(() => {});
    if (group) setTag(id);
    else if (accounts.length > 1 && moveTags(config).has(id)) setMoved(id);
    else onDone(t.id, id, account, t.amount, { note });
  };

  // Scrolls when the screen is short or the font is large, so Done and the keypad are never cut off behind the wall.
  return (
    <ScrollView style={{ flex: 1 }} contentContainerStyle={{ flexGrow: 1 }} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
      <View style={s.hero}>
        <Animated.View entering={FadeInRight.duration(220)} exiting={FadeOutLeft.duration(150)} style={{ alignSelf: 'stretch' }}>
          <Slip><Bill txn={t} /></Slip>
          <NoteField value={note} onChange={setNote} />
        </Animated.View>
      </View>

      {moved && account ? (
        <>
          <View style={s.askRow}>
            <Cap style={[s.label, { marginTop: 12, marginBottom: 0 }]}>{tagIn(config, moved)?.label ?? 'Transfer'}: moved to</Cap>
            <Pressable onPress={() => setMoved(null)} hitSlop={10} accessibilityRole="button" accessibilityLabel="Back to categories"><Text style={s.back}>Back</Text></Pressable>
          </View>
          <AccountRow accounts={accounts} exclude={account} value={null} verb="Moved to" highlight onChange={id => onDone(t.id, moved, account, t.amount, { note, to: id })} />
          <Pressable onPress={() => onDone(t.id, moved, account, t.amount, { note })} style={s.elsewhere} accessibilityRole="button" accessibilityLabel="Not one of my accounts">
            <Text style={s.elsewhereText}>Not one of my accounts</Text>
          </Pressable>
        </>
      ) : cats && account ? (
        <CategorySplit amount={t.amount} onBack={() => setCats(false)} onDone={parts => onDone(t.id, parts[0].tag, account, t.amount, { note, parts })} />
      ) : tag && account ? (
        <SplitPanel amount={t.amount} onBack={() => setTag(null)} onDone={(share, grp, people) => {
          // An equal split remembers its head-count, for that group and as the last one used (same as the Add sheet).
          if (people) setConfig({ ...config, groupPeople: { ...config.groupPeople, ...(grp ? { [grp]: people } : {}), '': people } });
          onDone(t.id, tag, account, share, { note, group: grp ?? undefined });
        }} />
      ) : (
        <>
          <Cap style={s.label} color={account ? undefined : th.danger}>{account ? 'Paid from' : 'Paid from: pick one'}</Cap>
          <AccountRow accounts={accounts} value={account} onChange={setAccount} highlight />
          <View style={{ height: 8 }} />
          <GroupToggle value={group} onChange={setGroup} />
          <View style={s.askRow}><Cap style={[s.label, { marginTop: 12, marginBottom: 0 }]}>What was it for?</Cap><AskEvery merchant={t.merchant} /></View>
          <TagGrid onPick={pick} disabled={!account} suggest={suggest} />
          {!group && <SplitLink disabled={!account} onPress={() => setCats(true)} />}
        </>
      )}
    </ScrollView>
  );
}

const mkBill = (t: Theme) => StyleSheet.create({
  kicker: { color: t.dim, fontSize: 12, fontFamily: mono, fontWeight: '700', letterSpacing: 4 },
  amount: { color: t.text, fontSize: 56, fontWeight: '600', letterSpacing: -2, marginVertical: 2, maxWidth: '100%', fontFamily: mono },
  merchant: { color: t.text, fontSize: 18, fontFamily: mono, fontWeight: '700', textAlign: 'center' },
  meta: { color: t.dim, fontSize: 12.5, fontFamily: mono, marginTop: 4 },
});

const mk = (t: Theme) => StyleSheet.create({
  wrap: { flex: 1, paddingHorizontal: 16, paddingBottom: 14 },
  top: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingTop: 10 },
  brand: { color: t.text, fontSize: 20, fontFamily: mono, fontWeight: '700', letterSpacing: 5 },
  count: { backgroundColor: t.danger, borderRadius: 4, paddingHorizontal: 9, paddingVertical: 4 },
  countText: { color: t.onDanger, fontWeight: '700', fontFamily: mono, fontSize: 12, letterSpacing: 1.2 },
  hero: { flex: 1, justifyContent: 'center', minHeight: 120 },
  label: { marginBottom: 6 },
  back: { color: t.link, fontFamily: mono, fontWeight: '700', fontSize: 12.5, letterSpacing: 1.6, textTransform: 'uppercase' },
  elsewhere: { minHeight: 48, justifyContent: 'center', alignSelf: 'flex-start', marginTop: 4 },
  elsewhereText: { color: t.dim, fontWeight: '600', fontSize: 14 },
  askRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-end', marginBottom: 6 },
});
