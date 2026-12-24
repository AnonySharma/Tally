import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { COLORS, ICONS, type Cat } from '../config';
import { useStyles, useTheme, type Theme } from '../theme';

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
      <View style={s.head}><Pressable onPress={onCancel} hitSlop={12}><Text style={s.back}>‹ Back</Text></Pressable><Text style={s.title}>{initial ? 'EDIT CATEGORY' : 'NEW CATEGORY'}</Text><View style={{ width: 44 }} /></View>
      <TextInput value={name} onChangeText={setName} placeholder="Name (e.g. Gym)" placeholderTextColor={t.faint} maxLength={28} autoFocus={!initial} style={s.input} />
      {taken && <Text style={s.err}>You already have a category with that name.</Text>}
      <View style={s.swatches}>{COLORS.map(c => <Pressable key={c} onPress={() => setColor(c)} accessibilityLabel={`Colour ${c}`} style={[s.sw, { backgroundColor: c }, color === c && s.swOn]} />)}</View>
      <View style={s.icons}>{Object.entries(ICONS).map(([k, I]) => (
        <Pressable key={k} onPress={() => setIcon(k)} accessibilityLabel={`Icon ${k}`} style={[s.ic, icon === k && { backgroundColor: color + '33', borderColor: color }]}><I size={20} color={icon === k ? color : t.dim} /></Pressable>
      ))}</View>
      <Pressable disabled={!ok} onPress={() => onSubmit({ id: initial?.id ?? clean, label: clean, icon, color })} style={[s.create, { backgroundColor: color }, !ok && { opacity: 0.35 }]}><Text style={s.createText}>{submit}</Text></Pressable>
      {onDelete && (
        <Pressable onPress={() => (sure ? onDelete() : setSure(true))} style={s.del}><Text style={s.delText}>{sure ? 'Tap again to delete. Past payments keep their tag.' : 'Delete category'}</Text></Pressable>
      )}
    </View>
  );
}

const mk = (t: Theme) => StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 },
  back: { color: t.link, fontWeight: '700', fontSize: 15, width: 44 },
  title: { color: t.dim, fontSize: 12, fontWeight: '800', letterSpacing: 1.5 },
  input: { height: 48, borderRadius: 14, backgroundColor: t.fill, color: t.text, paddingHorizontal: 14, fontSize: 16, fontWeight: '700' },
  err: { color: t.danger, fontSize: 12.5, marginTop: 6, marginLeft: 4 },
  swatches: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginVertical: 12 },
  sw: { width: 28, height: 28, borderRadius: 14, borderWidth: 2, borderColor: 'transparent' },
  swOn: { borderColor: t.text },
  icons: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 14 },
  ic: { width: 44, height: 40, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: t.fill, borderWidth: 1.5, borderColor: 'transparent' },
  create: { height: 52, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  createText: { color: '#0b0b0f', fontWeight: '800', fontSize: 16 },
  del: { alignItems: 'center', paddingVertical: 16 },
  delText: { color: t.danger, fontWeight: '700', fontSize: 14 },
});
