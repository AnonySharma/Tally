import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Check } from 'lucide-react-native';
import type { Txn } from '../../modules/tally-capture/src';
import { mine } from '../accounts';
import { ICONS, tagIn, tagLabel, useConfig } from '../config';
import { mono, useStyles, useTheme, type Theme } from '../theme';
import { ago, rupees } from '../format';
import { Text } from '../ui';

/** One tagged payment on the desk: icon in its category colour, merchant, category and when, my share on the right. */
export function PaymentRow({ txn, onPress, onLongPress, selected, when, route }: { txn: Txn; onPress: (t: Txn) => void; onLongPress?: (t: Txn) => void; selected?: boolean; when?: string; /** "SBI → HDFC" for money moved between my accounts. */ route?: string }) {
  const s = useStyles(mk);
  const t = useTheme();
  const { config } = useConfig();
  const tag = tagIn(config, txn.tag);
  const Icon = ICONS[tag?.icon ?? 'dots'] ?? ICONS.dots;
  return (
    <Pressable onPress={() => onPress(txn)} onLongPress={onLongPress ? () => onLongPress(txn) : undefined} delayLongPress={350}
      style={[s.row, selected && s.rowOn]} accessibilityRole={selected != null ? 'checkbox' : 'button'} accessibilityState={selected != null ? { checked: selected } : undefined}
      accessibilityLabel={`${txn.merchant}, ${rupees(txn.amount)}, ${tagLabel(config, txn)}${selected != null ? '' : '. Change tag'}`}
      accessibilityActions={onLongPress ? [{ name: 'longpress', label: 'Select' }] : undefined} onAccessibilityAction={() => onLongPress?.(txn)}>
      {selected != null ? (
        <View style={[s.box, selected && s.boxOn]}>{selected && <Check size={18} color={t.onAccent} strokeWidth={3} />}</View>
      ) : (
        <View style={[s.dot, { backgroundColor: (tag?.color ?? t.faint) + '26', borderColor: (tag?.color ?? t.faint) + '77' }]}>{tag && <Icon size={17} color={tag.color} strokeWidth={2.3} />}</View>
      )}
      <View style={{ flex: 1 }}>
        <Text style={s.merchant} numberOfLines={1}>{txn.merchant}</Text>
        <Text style={s.meta} numberOfLines={1}>{tagLabel(config, txn)}{txn.group ? ` · ${txn.group}` : ''}{route ? ` · ${route}` : ''} · {when ?? ago(txn.ts)}</Text>
      </View>
      <View style={{ alignItems: 'flex-end' }}>
        <Text style={s.amt}>{rupees(mine(txn))}</Text>
        {mine(txn) < txn.amount && <Text style={s.meta}>of {rupees(txn.amount)}</Text>}
      </View>
    </Pressable>
  );
}

const mk = (t: Theme) => StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 60, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: t.line2 },
  rowOn: { backgroundColor: t.line2 },
  box: { width: 38, height: 38, borderRadius: 4, borderWidth: 2, borderColor: t.line, alignItems: 'center', justifyContent: 'center' },
  boxOn: { backgroundColor: t.accent, borderColor: t.accent },
  dot: { width: 38, height: 38, borderRadius: 4, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center' },
  merchant: { color: t.text, fontWeight: '600', fontSize: 15 },
  meta: { color: t.dim, fontFamily: mono, fontSize: 11.5, marginTop: 1 },
  amt: { color: t.text, fontFamily: mono, fontWeight: '700', fontSize: 15 },
});
