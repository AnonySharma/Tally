import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput } from 'react-native';
import { StickyNote } from 'lucide-react-native';
import { useStyles, useTheme, type Theme } from '../theme';

/** Optional note: a quiet link until tapped, so it costs nothing when you don't use it. */
export function NoteField({ value, onChange, light }: { value: string; onChange: (v: string) => void; light?: boolean }) {
  const s = useStyles(mk);
  const t = useTheme();
  const [open, setOpen] = useState(!!value);
  if (!open) return (
    <Pressable onPress={() => setOpen(true)} hitSlop={8} style={s.link} accessibilityLabel="Add a note">
      <StickyNote size={15} color={t.link} /><Text style={s.linkText}>Add note</Text>
    </Pressable>
  );
  return <TextInput value={value} onChangeText={onChange} placeholder="Note (optional)" placeholderTextColor={t.faint} autoFocus={!value} maxLength={120} style={[s.input,]} />;
}
const mk = (t: Theme) => StyleSheet.create({
  link: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 10 },
  linkText: { color: t.link, fontWeight: '700', fontSize: 13.5 },
  input: { alignSelf: 'stretch', marginTop: 10, height: 42, borderRadius: 12, backgroundColor: t.fill, color: t.text, paddingHorizontal: 12, fontSize: 14, fontWeight: '600' },
});
