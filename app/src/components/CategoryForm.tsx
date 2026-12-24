import React, { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { Check, ChevronLeft } from 'lucide-react-native';
import { COLORS, ICONS, type Cat, type Section } from '../config';
import { useStyles, useTheme, type Theme } from '../theme';
import { Btn, Cap, Chip, Text, TextInput } from '../ui';

/** Create or edit one category: name, colour, icon and, when `sections` is given, which sections it appears in. The id never changes, so history keeps its tag.
 *  `pinned` is for use inside a sheet: no back header, the fields scroll and the buttons stay at the bottom. */
export function CategoryForm({ initial, submit, existing, onSubmit, onCancel, onDelete, sections, initialSections, lockedSections, pinned }: {
  initial?: Cat; submit: string; existing: string[]; onSubmit: (c: Cat, sectionIds: string[]) => void; onCancel: () => void; onDelete?: () => void;
  sections?: Section[]; initialSections?: string[]; /** Sections whose own “Other” this is: always on. */ lockedSections?: string[]; pinned?: boolean;
}) {
  const s = useStyles(mk);
  const t = useTheme();
  const [name, setName] = useState(initial?.label ?? '');
  const [color, setColor] = useState(initial?.color ?? COLORS[14]);
  const [icon, setIcon] = useState(initial?.icon ?? 'dots');
  const [inSec, setInSec] = useState<string[]>(initialSections ?? []);
  const [sure, setSure] = useState(false);
  const clean = name.trim().slice(0, 28);
  const taken = existing.includes(clean.toLowerCase()) && clean.toLowerCase() !== initial?.label.toLowerCase();
  const ok = clean.length > 0 && !taken;
  const locked = lockedSections ?? [];
  const fields = (
    <View>
      {!pinned && (
        <View style={s.head}>
          <Pressable onPress={onCancel} style={s.back} accessibilityRole="button" accessibilityLabel="Back"><ChevronLeft size={22} color={t.text} /></Pressable>
          <Cap style={{ flex: 1 }}>{initial ? 'Edit category' : 'New category'}</Cap>
        </View>
      )}
      <TextInput value={name} onChangeText={setName} placeholder="Name (e.g. Gym)" placeholderTextColor={t.faint} maxLength={28} autoFocus={!initial && !pinned} style={s.input} accessibilityLabel="Category name" />
      {taken && <Text style={s.err}>You already have a category with that name.</Text>}
      {sections && sections.length > 0 && (
        <View style={{ marginTop: 16 }}>
          <Cap>Shows in</Cap>
          <View style={s.chips}>
            {sections.map(x => {
              const lock = locked.includes(x.id);
              const on = lock || inSec.includes(x.id);
              return <Chip key={x.id} label={x.name} on={on} a11y={lock ? `${x.name}, this is its default category, always included` : x.name} onPress={() => { if (!lock) setInSec(on ? inSec.filter(i => i !== x.id) : [...inSec, x.id]); }} />;
            })}
          </View>
          <Text style={s.hint}>{inSec.length + locked.length === 0 ? 'Not in any section: it shows under “More”.' : 'It appears in the tagging grid under each section ticked.'}</Text>
        </View>
      )}
      <Cap style={{ marginTop: 16 }}>Colour</Cap>
      <View style={s.swatches}>{COLORS.map(c => (
        <Pressable key={c} onPress={() => setColor(c)} accessibilityRole="button" accessibilityLabel={`Colour ${c}`} accessibilityState={{ selected: color === c }} style={[s.sw, { backgroundColor: c }]}>
          {color === c && <Check size={18} color={t.onColor} strokeWidth={3.2} />}
        </Pressable>
      ))}</View>
      <Cap>Icon</Cap>
      <View style={s.icons}>{Object.entries(ICONS).map(([k, I]) => (
        <Pressable key={k} onPress={() => setIcon(k)} accessibilityRole="button" accessibilityLabel={`Icon ${k}`} accessibilityState={{ selected: icon === k }} style={[s.ic, icon === k && { backgroundColor: color + '33', borderColor: color }]}><I size={20} color={icon === k ? color : t.dim} /></Pressable>
      ))}</View>
    </View>
  );
  const buttons = (
    <>
      <Btn label={submit} disabled={!ok} onPress={() => onSubmit({ id: initial?.id ?? clean, label: clean, icon, color }, inSec)} />
      {onDelete && (
        <Btn kind="danger" size="md" label={sure ? 'Tap again to delete' : 'Delete category'} hint="Past payments keep their tag" onPress={() => (sure ? onDelete() : setSure(true))} style={{ marginTop: 12 }} />
      )}
    </>
  );
  if (pinned) return (
    <View style={{ flexShrink: 1 }}>
      <ScrollView style={{ flexShrink: 1 }} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>{fields}</ScrollView>
      <View style={{ paddingTop: 10, gap: 8 }}>{buttons}</View>
    </View>
  );
  return <View>{fields}<View style={{ height: 16 }} />{buttons}</View>;
}

const mk = (t: Theme) => StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 6 },
  back: { width: 48, height: 48, alignItems: 'center', justifyContent: 'center', marginLeft: -10 },
  input: { minHeight: 52, borderBottomWidth: 1.5, borderBottomColor: t.line2, color: t.text, paddingHorizontal: 2, fontSize: 17, fontWeight: '600' },
  err: { color: t.danger, fontSize: 12.5, marginTop: 6 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 8 },
  hint: { color: t.dim, fontSize: 12.5, marginTop: 8, lineHeight: 17 },
  swatches: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 8, marginBottom: 14 },
  sw: { width: 38, height: 38, borderRadius: 4, alignItems: 'center', justifyContent: 'center' },
  icons: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 8, marginBottom: 8 },
  ic: { width: 46, height: 44, borderRadius: 6, alignItems: 'center', justifyContent: 'center', borderWidth: 1.5, borderColor: t.line },
});
