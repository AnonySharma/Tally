import React, { useEffect, useState } from 'react';
import { Keyboard, Modal, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ChevronRight, Plus, type LucideIcon } from 'lucide-react-native';
import { mono, useStyles, useTheme, type Theme } from '../theme';
import { Cap, Header, Text } from '../ui';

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

/**
 * A form on its own full-screen page, for adding or editing one thing: a Back header on top, the fields scroll, and the action stays
 * pinned under them, clear of the keyboard. Hardware Back closes it.
 */
export function FormSheet({ visible, title, onClose, children, footer, scroll }: { visible: boolean; title: string; onClose: () => void; children: React.ReactNode; footer?: React.ReactNode; /** false when the children scroll themselves. */ scroll?: boolean }) {
  return (
    <Modal visible={visible} animationType="fade" statusBarTranslucent onRequestClose={onClose}>
      <FormBody title={title} onClose={onClose} footer={footer} scroll={scroll !== false}>{children}</FormBody>
    </Modal>
  );
}
function FormBody({ title, onClose, children, footer, scroll }: { title: string; onClose: () => void; children: React.ReactNode; footer?: React.ReactNode; scroll: boolean }) {
  const s = useStyles(mk);
  const insets = useSafeAreaInsets();
  // The window does not shrink for the keyboard, so the page leaves room for it itself.
  const [kb, setKb] = useState(0);
  useEffect(() => {
    const show = Keyboard.addListener('keyboardDidShow', e => setKb(e.endCoordinates.height));
    const hide = Keyboard.addListener('keyboardDidHide', () => setKb(0));
    return () => { show.remove(); hide.remove(); };
  }, []);
  return (
    <View style={[s.wrap, { paddingTop: insets.top, paddingBottom: kb || insets.bottom }]}>
      <Header title={title} onBack={onClose} />
      {scroll
        ? <ScrollView style={{ flex: 1 }} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 24 }}>{children}</ScrollView>
        : <View style={{ flex: 1, paddingHorizontal: 16 }}>{children}</View>}
      {!!footer && <View style={s.pin}>{footer}</View>}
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
  about: { alignItems: 'center', gap: 6, marginTop: 30, paddingVertical: 8 },
  aboutName: { color: t.text, fontFamily: mono, fontWeight: '700', fontSize: 16, letterSpacing: 4 },
  tog: { width: 52, height: 30, borderRadius: 4, borderWidth: 1.5, borderColor: t.line2, justifyContent: 'center', padding: 3 },
  togOn: { backgroundColor: t.btn, borderColor: t.btn },
  knob: { width: 20, height: 20, borderRadius: 2, backgroundColor: t.dim },
  knobOn: { backgroundColor: t.onBtn, alignSelf: 'flex-end' },
  add: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 52 },
  input: { minHeight: 48, borderRadius: 6, borderWidth: 1.5, borderColor: t.line2, color: t.text, paddingHorizontal: 12, fontSize: 16, fontWeight: '600' },
  pin: { paddingHorizontal: 16, paddingTop: 10, paddingBottom: 10, borderTopWidth: 1.5, borderTopColor: t.line2, backgroundColor: t.bg },
});
