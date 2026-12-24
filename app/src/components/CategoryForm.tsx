import React, { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Check, ChevronLeft } from 'lucide-react-native';
import { COLORS, ICONS, type Cat } from '../config';
import { useStyles, useTheme, type Theme } from '../theme';
import { Btn, Cap, Text, TextInput } from '../ui';

/** Create or edit one category: name, colour, icon. The id never changes, so history keeps its tag. */
export function CategoryForm({ initial, submit, existing, onSubmit, onCancel, onDelete }: {
  initial?: Cat; submit: string; existing: string[]; onSubmit: (c: Cat) => void; onCancel: () => void; onDelete?: () => void;
}) {
  const s = useStyles(mk);
  const t = useTheme();
  const [name, setName] = useState(initial?.label ?? '');
  const [color, setColor] = useState(initial?.color ?? COLORS[14]);
  const [icon, setIcon] = useState(initial?.icon ?? 'dots');
  const [sure, setSure] = useState(false);
  const clean = name.trim().slice(0, 28);
  const taken = existing.includes(clean.toLowerCase()) && clean.toLowerCase() !== initial?.label.toLowerCase();
  const ok = clean.length > 0 && !taken;
  return (
    <View>
      <View style={s.head}>
        <Pressable onPress={onCancel} style={s.back} accessibilityRole="button" accessibilityLabel="Back"><ChevronLeft size={22} color={t.text} /></Pressable>
        <Cap style={{ flex: 1 }}>{initial ? 'Edit category' : 'New category'}</Cap>
      </View>
      <TextInput value={name} onChangeText={setName} placeholder="Name (e.g. Gym)" placeholderTextColor={t.faint} maxLength={28} autoFocus={!initial} style={s.input} accessibilityLabel="Category name" />
      {taken && <Text style={s.err}>You already have a category with that name.</Text>}
      <View style={s.swatches}>{COLORS.map(c => (
        <Pressable key={c} onPress={() => setColor(c)} accessibilityRole="button" accessibilityLabel={`Colour ${c}`} accessibilityState={{ selected: color === c }} style={[s.sw, { backgroundColor: c }]}>
          {color === c && <Check size={18} color={t.onColor} strokeWidth={3.2} />}
        </Pressable>
      ))}</View>
      <View style={s.icons}>{Object.entries(ICONS).map(([k, I]) => (
        <Pressable key={k} onPress={() => setIcon(k)} accessibilityRole="button" accessibilityLabel={`Icon ${k}`} accessibilityState={{ selected: icon === k }} style={[s.ic, icon === k && { backgroundColor: color + '33', borderColor: color }]}><I size={20} color={icon === k ? color : t.dim} /></Pressable>
      ))}</View>
      <Btn label={submit} disabled={!ok} onPress={() => onSubmit({ id: initial?.id ?? clean, label: clean, icon, color })} />
      {onDelete && (
        <Btn kind="danger" size="md" label={sure ? 'Tap again to delete' : 'Delete category'} hint="Past payments keep their tag" onPress={() => (sure ? onDelete() : setSure(true))} style={{ marginTop: 12 }} />
      )}
    </View>
  );
}

const mk = (t: Theme) => StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 6 },
  back: { width: 48, height: 48, alignItems: 'center', justifyContent: 'center', marginLeft: -10 },
  input: { minHeight: 52, borderBottomWidth: 1.5, borderBottomColor: t.line2, color: t.text, paddingHorizontal: 2, fontSize: 17, fontWeight: '600' },
  err: { color: t.danger, fontSize: 12.5, marginTop: 6 },
  swatches: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginVertical: 14 },
  sw: { width: 38, height: 38, borderRadius: 4, alignItems: 'center', justifyContent: 'center' },
  icons: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 16 },
  ic: { width: 46, height: 44, borderRadius: 6, alignItems: 'center', justifyContent: 'center', borderWidth: 1.5, borderColor: t.line },
});
