import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { Check, Plus, Star } from 'lucide-react-native';
import * as Haptics from 'expo-haptics';
import { ICONS, isOther, useConfig, type Cat } from '../config';
import { CategoryForm } from './CategoryForm';
import { useStyles, useTheme, type Theme } from '../theme';
import { Text } from '../ui';

export const FREQ = '__freq', MORE = '__more';
type Props = {
  onPick: (id: string) => void; selected?: string | null; suggest?: string | null; compact?: boolean; disabled?: boolean; maxHeight?: number;
  /** Controlled section tab: FREQ, MORE or a section id. Leave out and the grid keeps its own. */
  tab?: string; onTab?: (id: string) => void;
};

/** Section tabs on top, category buttons below. Frequent (and the hinted category) come first so the usual tap is one touch. */
export function TagGrid({ onPick, selected, suggest, compact, disabled, maxHeight, tab: tabProp, onTab }: Props) {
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
  const [own, setOwn] = useState<string>(() => tabs[0]?.id ?? MORE);
  const want = tabProp ?? own;
  const active = tabs.some(t => t.id === want) ? want : tabs[0]?.id ?? MORE;
  const go = (id: string) => { setOwn(id); onTab?.(id); };
  const strip = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const xs = useRef<Record<string, number>>({});
  const reveal = (id: string) => { const x = xs.current[id]; if (x != null) strip.current?.scrollTo({ x: Math.max(0, x - 24), animated: false }); };
  useEffect(() => { reveal(active); }, [active]);
  const section = config.sections.find(x => x.id === active);
  const shown: Cat[] = (active === FREQ ? frequent.map(id => byId.get(id)!)
    : active === MORE ? orphans
    : (section?.tags ?? []).map(id => byId.get(id)).filter((t): t is Cat => !!t));

  if (creating) return (
    <ScrollView nestedScrollEnabled style={{ maxHeight: maxHeight ? maxHeight + 60 : undefined }} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
      <CategoryForm submit="Create and use" existing={config.tags.map(t => t.label.toLowerCase())} onCancel={() => setCreating(false)}
        onSubmit={c => { addTag(c, section ? active : undefined); setCreating(false); onPick(c.id); }} />
    </ScrollView>
  );

  return (
    <View style={disabled && { opacity: 0.3 }} pointerEvents={disabled ? 'none' : 'auto'}>
      <ScrollView ref={strip} horizontal showsHorizontalScrollIndicator={false} style={{ flexGrow: 0, marginBottom: 10 }} contentContainerStyle={{ gap: 8 }} accessibilityRole="tablist">
        {tabs.map(t => {
          const on = active === t.id;
          return (
            <Pressable key={t.id} onLayout={e => { xs.current[t.id] = e.nativeEvent.layout.x; if (t.id === active) reveal(t.id); }} onPress={() => go(t.id)} accessibilityRole="tab" accessibilityLabel={t.id === FREQ ? 'Frequent categories' : `Section ${t.name}`} accessibilityState={{ selected: on }} style={[s.chip, on && s.chipOn]}>
              {t.id === FREQ && <Star size={14} color={on ? th.onBtn : th.accent} fill={on ? th.onBtn : 'none'} />}
              <Text style={[s.chipText, on && { color: th.onBtn }]}>{t.name}</Text>
            </Pressable>
          );
        })}
      </ScrollView>
      <ScrollView style={{ flexGrow: 0, maxHeight }} contentContainerStyle={s.grid} nestedScrollEnabled showsVerticalScrollIndicator={false}>
        {shown.map(t => {
          const on = selected === t.id, hint = suggest === t.id, Icon = ICONS[t.icon] ?? ICONS.dots;
          // Inside its own section a catch-all is just "Other"; everywhere else it needs the section name to mean anything.
          const label = isOther(section, t.id) ? 'Other' : t.label;
          return (
            <Pressable
              key={t.id} accessibilityRole="button" accessibilityLabel={`Tag as ${t.label}${hint ? ', suggested' : ''}`} accessibilityState={{ selected: on }}
              onPress={() => { Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {}); onPick(t.id); }}
              style={({ pressed }) => [s.cell, compact && s.cellCompact, { backgroundColor: on ? t.color : t.color + '1f', borderColor: hint && !on ? th.text : t.color + (on ? 'ff' : '66') }, hint && !on && { borderWidth: 2.5 }, pressed && { opacity: 0.78 }]}
            >
              <Icon size={compact ? 22 : 24} color={on ? th.onColor : t.color} strokeWidth={2.3} />
              <Text style={[s.label, { color: on ? th.onColor : th.text }, compact && { flex: 1 }]} numberOfLines={2}>{label}{hint && !on ? '  ✦' : ''}</Text>
              {on && <Check size={18} color={th.onColor} strokeWidth={3} style={compact ? undefined : s.tick} />}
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
  chip: { flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 48, paddingHorizontal: 16, borderRadius: 6, borderWidth: 1.5, borderColor: t.line2 },
  chipOn: { backgroundColor: t.btn, borderColor: t.btn },
  chipText: { color: t.mid, fontWeight: '600', fontSize: 14 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  cell: { width: '48.4%', minHeight: 84, borderRadius: 6, borderWidth: 1.5, paddingHorizontal: 14, paddingVertical: 10, justifyContent: 'center', gap: 5 },
  cellCompact: { minHeight: 62, paddingVertical: 8, flexDirection: 'row', alignItems: 'center', gap: 10 },
  tick: { position: 'absolute', top: 8, right: 8 },
  newCell: { borderStyle: 'dashed', borderColor: t.line2, backgroundColor: 'transparent' },
  label: { fontSize: 14, fontWeight: '700', lineHeight: 17 },
});
