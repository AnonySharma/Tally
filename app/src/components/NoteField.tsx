import React, { useState } from 'react';
import { Pressable, StyleSheet } from 'react-native';
import { Plus } from 'lucide-react-native';
import { mono, useStyles, useTheme, type Theme } from '../theme';
import { Text, TextInput } from '../ui';

/** Optional note: a quiet link until tapped, so it costs nothing when you don't use it. */
export function NoteField({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const s = useStyles(mk);
  const t = useTheme();
  const [open, setOpen] = useState(!!value);
  if (!open) return (
    <Pressable onPress={() => setOpen(true)} style={s.link} accessibilityRole="button" accessibilityLabel="Add a note">
      <Plus size={16} color={t.link} strokeWidth={2.6} /><Text style={s.linkText}>Note</Text>
    </Pressable>
  );
  return <TextInput value={value} onChangeText={onChange} placeholder="Note (optional)" placeholderTextColor={t.faint} autoFocus={!value} maxLength={120} accessibilityLabel="Note" style={s.input} />;
}
const mk = (t: Theme) => StyleSheet.create({
  link: { flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 48, alignSelf: 'flex-start' },
  linkText: { color: t.link, fontFamily: mono, fontWeight: '700', fontSize: 12.5, letterSpacing: 1.6, textTransform: 'uppercase' },
  input: { alignSelf: 'stretch', minHeight: 48, borderBottomWidth: 1.5, borderBottomColor: t.line2, color: t.text, paddingHorizontal: 2, fontSize: 15, fontWeight: '500' },
});
