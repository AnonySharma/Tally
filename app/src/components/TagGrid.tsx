import React, { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Plus, Star } from 'lucide-react-native';
import * as Haptics from 'expo-haptics';
import { ICONS, useConfig, type Cat } from '../config';
import { CategoryForm } from './CategoryForm';
import { useStyles, useTheme, type Theme } from '../theme';

type Props = { onPick: (id: string) => void; selected?: string | null; suggest?: string | null; compact?: boolean; disabled?: boolean; maxHeight?: number };
const FREQ = '__freq', MORE = '__more';

/** Section chips on top, big category buttons below. Frequent (and the hinted category) come first so the usual tap is one touch. */
export function TagGrid({ onPick, selected, suggest, compact, disabled, maxHeight }: Props) {
  const s = useStyles(mk);
  const th = useTheme();
  const { config, addTag, usage } = useConfig();
  const [creating, setCreating] = useState(false);

  const byId = useMemo(() => new Map(config.tags.map(t => [t.id, t])), [config.tags]);
  const frequent = useMemo(() => {
    const top = Object.entries(usage).sort((a, b) => b[1] - a[1]).map(([id]) => id).filter(id => byId.has(id));
    return [...new Set([...(suggest && byId.has(suggest) ? [suggest] : []), ...top])].slice(0, 8);
  }, [usage, suggest, byId]);
  const inSection = useMemo(() => new Set(config.sections.flatMap(x => x.tags)), [config.sections]);
  const orphans = config.tags.filter(t => !inSection.has(t.id));

  const tabs = [
    ...(frequent.length ? [{ id: FREQ, name: 'Frequent' }] : []),
    ...config.sections.filter(x => x.tags.some(id => byId.has(id))).map(x => ({ id: x.id, name: x.name })),
    ...(orphans.length ? [{ id: MORE, name: 'More' }] : []),
  ];
  const [tab, setTab] = useState<string>(() => tabs[0]?.id ?? MORE);
  const active = tabs.some(t => t.id === tab) ? tab : tabs[0]?.id ?? MORE;
  const shown: Cat[] = (active === FREQ ? frequent.map(id => byId.get(id)!)
    : active === MORE ? orphans
    : (config.sections.find(x => x.id === active)?.tags ?? []).map(id => byId.get(id)).filter((t): t is Cat => !!t));

  if (creating) return (
    <ScrollView style={{ maxHeight: maxHeight ? maxHeight + 60 : undefined }} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
      <CategoryForm submit="Create and use" existing={config.tags.map(t => t.label.toLowerCase())} onCancel={() => setCreating(false)}
        onSubmit={c => { addTag(c, config.sections.some(x => x.id === active) ? active : undefined); setCreating(false); onPick(c.id); }} />
    </ScrollView>
  );

  return (
    <View style={disabled && { opacity: 0.3 }} pointerEvents={disabled ? 'none' : 'auto'}>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ flexGrow: 0, marginBottom: 10 }} contentContainerStyle={{ gap: 8 }}>
        {tabs.map(t => (
          <Pressable key={t.id} onPress={() => setTab(t.id)} accessibilityRole="tab" accessibilityState={{ selected: active === t.id }} style={[s.chip, active === t.id && s.chipOn]}>
            {t.id === FREQ && <Star size={13} color={active === t.id ? th.onBtn : '#fbbf24'} fill={active === t.id ? th.onBtn : 'none'} />}
            <Text style={[s.chipText, active === t.id && { color: th.onBtn }]}>{t.name}</Text>
          </Pressable>
        ))}
      </ScrollView>
      <ScrollView style={{ flexGrow: 0, maxHeight }} contentContainerStyle={s.grid} nestedScrollEnabled showsVerticalScrollIndicator={false}>
        {shown.map(t => {
          const on = selected === t.id, hint = suggest === t.id, Icon = ICONS[t.icon] ?? ICONS.dots;
          return (
            <Pressable
              key={t.id} accessibilityRole="button" accessibilityLabel={`Tag as ${t.label}${hint ? ', suggested' : ''}`}
              onPress={() => { Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {}); onPick(t.id); }}
              style={({ pressed }) => [s.cell, compact && s.cellCompact, { backgroundColor: on ? t.color : t.color + '1f', borderColor: hint && !on ? th.text : t.color + (on ? 'ff' : '55') }, hint && !on && { borderWidth: 2.5 }, pressed && { transform: [{ scale: 0.96 }] }]}
            >
              <Icon size={compact ? 22 : 24} color={on ? '#0b0b0f' : t.color} strokeWidth={2.3} />
              <Text style={[s.label, { color: on ? '#0b0b0f' : th.text }, compact && { flex: 1 }]} numberOfLines={2}>{t.label}{hint && !on ? '  ✦' : ''}</Text>
            </Pressable>
          );
        })}
        <Pressable onPress={() => setCreating(true)} accessibilityRole="button" accessibilityLabel="Create a new category" style={[s.cell, compact && s.cellCompact, s.newCell]}>
          <Plus size={compact ? 22 : 24} color={th.dim} strokeWidth={2.3} />
          <Text style={[s.label, { color: th.dim }]}>New category</Text>
        </Pressable>
      </ScrollView>
    </View>
  );
}

const mk = (t: Theme) => StyleSheet.create({
  chip: { flexDirection: 'row', alignItems: 'center', gap: 5, height: 34, paddingHorizontal: 14, borderRadius: 17, backgroundColor: t.fill },
  chipOn: { backgroundColor: t.btn },
  chipText: { color: t.mid, fontWeight: '700', fontSize: 13.5 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  cell: { width: '48.4%', height: 80, borderRadius: 22, borderWidth: 1.5, paddingHorizontal: 14, justifyContent: 'center', gap: 5 },
  cellCompact: { height: 62, flexDirection: 'row', alignItems: 'center', gap: 10 },
  newCell: { borderStyle: 'dashed', borderColor: t.line2, backgroundColor: 'transparent' },
  label: { fontSize: 14, fontWeight: '800', letterSpacing: -0.2, lineHeight: 17 },
});
