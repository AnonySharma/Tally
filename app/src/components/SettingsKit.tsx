import React from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { ChevronRight, Plus, X, type LucideIcon } from 'lucide-react-native';
import { mono, useStyles, useTheme, type Theme } from '../theme';
import { Cap, IconBtn, Text } from '../ui';
import { Sheet } from './Sheet';

/** Shared pieces of every Settings page. Anything rendered inside a Slip or Sheet reads paper colours automatically. */
export const fmtTime = (h: number, m: number) => `${h % 12 || 12}:${String(m).padStart(2, '0')} ${h < 12 ? 'am' : 'pm'}`;

export function Label({ children, first }: { children: string; first?: boolean }) {
  const s = useStyles(mk);
  return <Cap style={[s.group, first && { marginTop: 0 }]}>{children}</Cap>;
}

export function Note({ children, style }: { children: React.ReactNode; style?: object }) {
  const s = useStyles(mk);
  return <Text style={[s.note, style]}>{children}</Text>;
}

export function Row({ icon: I, label, value, sub, onPress, last, right }: { icon?: LucideIcon; label: string; value?: string; sub?: string; onPress?: () => void; last?: boolean; right?: React.ReactNode }) {
  const s = useStyles(mk); const t = useTheme();
  const body = (
    <>
      {I && <View style={s.tile}><I size={18} color={t.mid} strokeWidth={2} /></View>}
      <View style={{ flex: 1 }}>
        <Text style={s.rowLabel}>{label}</Text>
        {!!sub && <Text style={s.sub}>{sub}</Text>}
      </View>
      {!!value && <Text style={s.rowValue}>{value}</Text>}
      {right ?? (onPress ? <ChevronRight size={18} color={t.faint} /> : null)}
    </>
  );
  return onPress
    ? <Pressable onPress={onPress} style={[s.row, last && s.rowLast]} accessibilityRole="button" accessibilityLabel={value ? `${label}, ${value}` : label} android_ripple={{ color: t.fill }}>{body}</Pressable>
    : <View style={[s.row, last && s.rowLast]}>{body}</View>;
}

export function Toggle({ value, onChange, label }: { value: boolean; onChange: (v: boolean) => void; label: string }) {
  const s = useStyles(mk);
  return (
    <Pressable onPress={() => onChange(!value)} hitSlop={10} accessibilityRole="switch" accessibilityState={{ checked: value }} accessibilityLabel={label} style={[s.tog, value && s.togOn]}>
      <View style={[s.knob, value && s.knobOn]} />
    </Pressable>
  );
}

/** A page body: scrolls, with an optional footer pinned to the bottom edge where the thumb is. */
export function Page({ children, footer, scroll = true }: { children: React.ReactNode; footer?: React.ReactNode; scroll?: boolean }) {
  const s = useStyles(mk);
  return (
    <View style={{ flex: 1 }}>
      {scroll
        ? <ScrollView style={{ flex: 1 }} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 24 }}>{children}</ScrollView>
        : <View style={{ flex: 1, paddingHorizontal: 16 }}>{children}</View>}
      {!!footer && <View style={s.pin}>{footer}</View>}
    </View>
  );
}

/** A bottom sheet for editing one thing: title and close on top, fields scroll, the action stays pinned under them. */
export function FormSheet({ visible, title, onClose, children, footer, tall, scroll }: { visible: boolean; title: string; onClose: () => void; children: React.ReactNode; footer?: React.ReactNode; tall?: number; /** false when the children scroll themselves. */ scroll?: boolean }) {
  return (
    <Sheet visible={visible} onClose={onClose} tall={tall}>
      <FormBody title={title} onClose={onClose} footer={footer} tall={!!tall} scroll={scroll !== false}>{children}</FormBody>
    </Sheet>
  );
}
function FormBody({ title, onClose, children, footer, tall, scroll }: { title: string; onClose: () => void; children: React.ReactNode; footer?: React.ReactNode; tall: boolean; scroll: boolean }) {
  const s = useStyles(mk);
  return (
    <View style={tall ? { flex: 1 } : { flexShrink: 1 }}>
      <View style={s.sheetHead}>
        <Text style={s.sheetTitle} accessibilityRole="header" numberOfLines={1}>{title}</Text>
        <IconBtn icon={X} size={44} label="Close" onPress={onClose} />
      </View>
      {scroll
        ? <ScrollView style={tall ? { flex: 1 } : { flexShrink: 1 }} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">{children}</ScrollView>
        : children}
      {!!footer && <View style={s.sheetFoot}>{footer}</View>}
    </View>
  );
}

export function AddRow({ label, onPress }: { label: string; onPress: () => void }) {
  const s = useStyles(mk); const t = useTheme();
  return <Pressable onPress={onPress} style={s.add} accessibilityRole="button" accessibilityLabel={label}><View style={[s.tile, { backgroundColor: t.accent + '26', borderColor: t.accent }]}><Plus size={19} color={t.accent} /></View><Text style={[s.rowLabel, { color: t.accent }]}>{label}</Text></Pressable>;
}

export const mk = (t: Theme) => StyleSheet.create({
  wrap: { flex: 1, backgroundColor: t.bg },
  group: { marginTop: 22, marginBottom: 2 },
  card: { borderTopWidth: 1.5, borderBottomWidth: 1.5, borderColor: t.line2 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 58, paddingVertical: 8, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: t.line2 },
  rowLast: { borderBottomWidth: 0 },
  tile: { width: 36, height: 36, borderRadius: 4, borderWidth: 1, borderColor: t.line2, alignItems: 'center', justifyContent: 'center' },
  rowLabel: { color: t.text, fontSize: 15.5, fontWeight: '600' },
  rowValue: { color: t.dim, fontSize: 13.5, fontWeight: '600', fontFamily: mono },
  sub: { color: t.dim, fontSize: 12.5, marginTop: 2, lineHeight: 17 },
  note: { color: t.dim, fontSize: 13.5, lineHeight: 19, marginBottom: 12 },
  err: { color: t.danger },
  foot: { color: t.faint, textAlign: 'center', fontSize: 12, marginTop: 22, fontFamily: mono, letterSpacing: 1 },
  tog: { width: 52, height: 30, borderRadius: 4, borderWidth: 1.5, borderColor: t.line2, justifyContent: 'center', padding: 3 },
  togOn: { backgroundColor: t.btn, borderColor: t.btn },
  knob: { width: 20, height: 20, borderRadius: 2, backgroundColor: t.dim },
  knobOn: { backgroundColor: t.onBtn, alignSelf: 'flex-end' },
  add: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 52 },
  input: { minHeight: 48, borderRadius: 6, borderWidth: 1.5, borderColor: t.line2, color: t.text, paddingHorizontal: 12, fontSize: 16, fontWeight: '600' },
  pin: { paddingHorizontal: 16, paddingTop: 10, paddingBottom: 10, borderTopWidth: 1.5, borderTopColor: t.line2, backgroundColor: t.bg },
  sheetHead: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 8 },
  sheetTitle: { flex: 1, color: t.text, fontFamily: mono, fontWeight: '700', fontSize: 15, letterSpacing: 2, textTransform: 'uppercase' },
  sheetFoot: { paddingTop: 10, gap: 8 },
});
