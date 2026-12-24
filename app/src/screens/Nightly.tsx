import React, { useRef } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { Moon, Plus } from 'lucide-react-native';
import type { Account, Txn } from '../../modules/tally-capture/src';
import { BalanceCards, useKeyboardReveal } from '../components/BalanceCards';
import { mine } from '../accounts';
import { ICONS, moveTags, tagIn, useConfig } from '../config';
import { ago, rupees } from '../format';
import { mono, useStyles, useTheme, type Theme } from '../theme';
import { Btn, Cap, Leader, Rule, Slip, Stamp, Text } from '../ui';

type Props = {
  today: Txn[]; txns: Txn[]; accounts: Account[]; preview?: boolean;
  onEdit: (t: Txn) => void; onAdd: () => void; onDone: () => void; onBalance: (id: string, bal: number) => void;
};

/** Full-page nightly check: everything is tagged by now (the Gate guarantees it), so this is the last look + cash top-up. */
export function Nightly({ today, txns, accounts, preview, onEdit, onAdd, onDone, onBalance }: Props) {
  const s = useStyles(mk);
  const th = useTheme();
  const { config } = useConfig();
  const moves = moveTags(config);
  // A preview on a quiet day would show an empty page, so lay out a few made-up payments (display only, never stored).
  const sample = !!preview && today.length === 0;
  if (sample) today = sampleDay(config.tags.filter(t => !moves.has(t.id)).map(t => t.id));
  const spent = today.filter(t => !t.tag || !moves.has(t.tag)).reduce((n, t) => n + mine(t), 0);
  const scroll = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const kb = useKeyboardReveal(y => scroll.current?.scrollTo({ y, animated: true }));
  return (
    <View ref={kb.box} collapsable={false} style={s.wrap}>
      <ScrollView ref={scroll} onScroll={kb.onScroll} scrollEventThrottle={16} contentContainerStyle={{ paddingHorizontal: 16, paddingTop: 20, paddingBottom: 130 + kb.pad }} showsVerticalScrollIndicator={false}>
        <Slip style={s.slip}><Summary count={today.length} spent={spent} preview={preview} /></Slip>
        <Slip style={s.slip}>
          <Cap>Does a balance look off?</Cap>
          <Text style={s.hint}>Tap the pencil and set what your bank app shows.</Text>
          <Rule style={{ marginVertical: 10 }} />
          <BalanceCards accounts={accounts} txns={txns} onUpdate={onBalance} showTotal={false} onEditStart={kb.reveal} />
        </Slip>
        <Pressable onPress={onAdd} style={s.add} accessibilityRole="button" accessibilityLabel="Add a cash or missed spend">
          <Plus size={18} color={th.link} strokeWidth={2.6} /><Text style={s.addText}>Cash or missed spend</Text>
        </Pressable>
        {today.length > 0 && <Slip style={s.slip}><TodayLines today={today} onEdit={sample ? () => {} : onEdit} /></Slip>}
      </ScrollView>
      <View style={s.bar}><Btn label={preview ? 'Close preview' : 'All done for today'} kind="accent" onPress={onDone} /></View>
    </View>
  );
}

const SAMPLE: [string, number, number][] = [['Sample cafe', 120, 14], ['Sample grocer', 640, 11], ['Sample cab', 215, 5]];
function sampleDay(tags: string[]): Txn[] {
  const now = Date.now();
  return SAMPLE.map(([merchant, amount, h], i) => ({ id: `preview-${i}`, amount, merchant, app: 'Sample', ts: now - h * 60_000 * 20, source: 'manual', tag: tags[i % Math.max(1, tags.length)] ?? null, account: null } as unknown as Txn));
}

function Summary({ count, spent, preview }: { count: number; spent: number; preview?: boolean }) {
  const s = useStyles(mkSlip);
  const th = useTheme();
  return (
    <View>
      <View style={s.top}><Moon size={26} color={th.accent} strokeWidth={2.2} /><Text style={s.title} accessibilityRole="header">NIGHTLY CHECK</Text></View>
      <Rule double style={{ marginVertical: 10 }} />
      <Text style={s.sub}>{count ? `${count} payment${count > 1 ? 's' : ''} today · ${rupees(spent)} your share.` : 'No payments recorded today.'}</Text>
      <Text style={s.sub}>Spent cash or paid some other way? Add it now.</Text>
      {preview && <Stamp label="PREVIEW" color={th.accent} tilt={-5} style={{ marginTop: 12 }} />}
    </View>
  );
}

function TodayLines({ today, onEdit }: { today: Txn[]; onEdit: (t: Txn) => void }) {
  const s = useStyles(mkSlip);
  const { config } = useConfig();
  return (
    <View>
      <Cap>Today · tap to fix</Cap>
      <Rule style={{ marginVertical: 8 }} />
      {today.map(item => {
        const tag = tagIn(config, item.tag); const I = ICONS[tag?.icon ?? 'dots'] ?? ICONS.dots;
        return (
          <Pressable key={item.id} onPress={() => onEdit(item)} style={s.row} accessibilityRole="button" accessibilityLabel={`${item.merchant}, ${rupees(mine(item))}, ${tag?.label ?? item.tag}. Change tag`}>
            <View style={[s.dot, { backgroundColor: (tag?.color ?? '#9ca3af') + '26' }]}><I size={17} color={tag?.color ?? '#9ca3af'} strokeWidth={2.3} /></View>
            <View style={{ flex: 1 }}>
              <Leader left={item.merchant} right={rupees(mine(item))} />
              <Text style={s.meta} numberOfLines={1}>{tag?.label ?? item.tag}{item.note ? ` · ${item.note}` : ''} · {ago(item.ts)}</Text>
            </View>
          </Pressable>
        );
      })}
    </View>
  );
}

const mkSlip = (t: Theme) => StyleSheet.create({
  top: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  title: { color: t.text, fontFamily: mono, fontWeight: '700', fontSize: 20, letterSpacing: 3 },
  sub: { color: t.dim, fontSize: 14.5, lineHeight: 21, marginTop: 2 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 56, paddingVertical: 4 },
  dot: { width: 38, height: 38, borderRadius: 4, alignItems: 'center', justifyContent: 'center' },
  meta: { color: t.dim, fontFamily: mono, fontSize: 11.5, marginTop: 1 },
});

const mk = (t: Theme) => StyleSheet.create({
  wrap: { flex: 1, backgroundColor: t.bg },
  slip: { marginBottom: 18 },
  hint: { color: t.dim, fontSize: 13.5, marginTop: 4 },
  add: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 48, marginBottom: 14 },
  addText: { color: t.link, fontFamily: mono, fontWeight: '700', fontSize: 13, letterSpacing: 1.4, textTransform: 'uppercase' },
  bar: { position: 'absolute', left: 0, right: 0, bottom: 0, padding: 16, backgroundColor: t.bg, borderTopWidth: 1, borderTopColor: t.line },
});
