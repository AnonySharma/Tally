import React, { useMemo, useState } from 'react';
import { Alert, FlatList, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { ChevronRight, Search, X } from 'lucide-react-native';
import { DragList } from '../../components/DragList';
import { CategoryForm } from '../../components/CategoryForm';
import { FormSheet, Note, Page } from '../../components/SettingsKit';
import { ICONS, otherLabel, uniqueId, useConfig, withOthers, withoutCats, type Cat, type Section } from '../../config';
import { mono, useStyles, useTheme, type Theme } from '../../theme';
import { Btn, Cap, Chip, IconBtn, Seg, Text, TextInput } from '../../ui';

type Tab = 'cats' | 'sections' | 'groups';
const TABS: { id: Tab; label: string }[] = [{ id: 'cats', label: 'Categories' }, { id: 'sections', label: 'Sections' }, { id: 'groups', label: 'Groups' }];
const ROW = 64;

/** One page for everything that shapes the tagging grid: categories, the sections that group them, and split groups. */
export function Organise() {
  const s = useStyles(mk);
  const [tab, setTab] = useState<Tab>('cats');
  const [catEdit, setCatEdit] = useState<Cat | 'new' | null>(null);
  const [secEdit, setSecEdit] = useState<Section | 'new' | null>(null);
  const [groupNew, setGroupNew] = useState(false);
  const label = tab === 'cats' ? 'New category' : tab === 'sections' ? 'New section' : 'New group';
  const create = () => (tab === 'cats' ? setCatEdit('new') : tab === 'sections' ? setSecEdit('new') : setGroupNew(true));
  return (
    <Page scroll={false} footer={<Btn kind="accent" label={label} onPress={create} />}>
      <Seg options={TABS} value={tab} onChange={setTab} style={{ marginBottom: 10 }} />
      {tab === 'cats' && <CatsTab onEdit={setCatEdit} />}
      {tab === 'sections' && <SectionsTab onEdit={setSecEdit} />}
      {tab === 'groups' && <GroupsTab />}
      {catEdit && <CategorySheet edit={catEdit} onClose={() => setCatEdit(null)} />}
      {secEdit && <SectionSheet edit={secEdit} onClose={() => setSecEdit(null)} />}
      {groupNew && <GroupSheet onClose={() => setGroupNew(false)} />}
    </Page>
  );
}

/* ───────────── categories ───────────── */
function CatRow({ c, sub, grip, dragging, onPress }: { c: Cat; sub: string; grip?: React.ReactNode; dragging?: boolean; onPress: () => void }) {
  const s = useStyles(mk); const t = useTheme();
  const I = ICONS[c.icon] ?? ICONS.dots;
  return (
    <View style={s.rowWrap}>
      <View style={[s.rowCard, dragging && { borderColor: t.accent }]}>
        {grip}
        <Pressable onPress={onPress} style={[s.rowBody, !grip && { paddingLeft: 12 }]} accessibilityRole="button" accessibilityLabel={`Edit ${c.label}. ${sub}`}>
          <View style={[s.dot, { backgroundColor: c.color + '26' }]}><I size={18} color={c.color} /></View>
          <View style={{ flex: 1 }}><Text style={s.label} numberOfLines={1}>{c.label}</Text><Text style={s.sub} numberOfLines={1}>{sub}</Text></View>
          <ChevronRight size={18} color={t.faint} />
        </Pressable>
      </View>
    </View>
  );
}

function CatsTab({ onEdit }: { onEdit: (c: Cat) => void }) {
  const s = useStyles(mk); const t = useTheme();
  const { config, setConfig } = useConfig();
  const [q, setQ] = useState('');
  const [filter, setFilter] = useState<string>('all'); // 'all' | 'none' | section id
  const byId = useMemo(() => new Map(config.tags.map(c => [c.id, c])), [config.tags]);
  const secOf = (id: string) => config.sections.filter(x => x.tags.includes(id));
  const sub = (c: Cat) => { const n = secOf(c.id).map(x => x.name); return n.length === 0 ? 'No section' : n.length <= 2 ? n.join(', ') : `${n.slice(0, 2).join(', ')} +${n.length - 2}`; };
  const section = config.sections.find(x => x.id === filter);
  const base: Cat[] = section ? section.tags.map(id => byId.get(id)).filter((c): c is Cat => !!c)
    : filter === 'none' ? config.tags.filter(c => secOf(c.id).length === 0)
    : config.tags;
  const needle = q.trim().toLowerCase();
  const list = needle ? base.filter(c => c.label.toLowerCase().includes(needle)) : base;
  const canDrag = !!section && !needle;
  return (
    <View style={{ flex: 1 }}>
      <View style={s.search}>
        <Search size={18} color={t.dim} />
        <TextInput value={q} onChangeText={setQ} placeholder={`Search ${config.tags.length} categories`} placeholderTextColor={t.faint} style={s.searchInput} autoCorrect={false} accessibilityLabel="Search categories" />
        {q.length > 0 && <Pressable onPress={() => setQ('')} style={s.clear} accessibilityRole="button" accessibilityLabel="Clear search"><X size={18} color={t.text} /></Pressable>}
      </View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ flexGrow: 0, flexShrink: 0 }} contentContainerStyle={s.chips} keyboardShouldPersistTaps="handled">
        <Chip label="All" on={filter === 'all'} onPress={() => setFilter('all')} a11y="All categories" />
        {config.sections.map(x => <Chip key={x.id} label={x.name} on={filter === x.id} onPress={() => setFilter(x.id)} a11y={`Section ${x.name}`} />)}
        <Chip label="No section" on={filter === 'none'} onPress={() => setFilter('none')} />
      </ScrollView>
      <Note style={{ marginBottom: 4, marginTop: 2 }}>
        {canDrag ? `Drag the grip to reorder “${section!.name}” in the tagging grid.` : section ? 'Clear the search to reorder.' : 'Pick a section above to reorder its categories.'}
      </Note>
      {canDrag ? (
        <DragList items={list} keyOf={c => c.id} rowHeight={ROW}
          onReorder={next => setConfig({ ...config, sections: config.sections.map(x => (x.id === section!.id ? { ...x, tags: [...next.map(c => c.id), ...x.tags.filter(id => !byId.has(id))] } : x)) })}
          renderItem={(c, grip, dragging) => <CatRow c={c} sub={sub(c)} grip={grip} dragging={dragging} onPress={() => onEdit(c)} />} />
      ) : (
        <FlatList data={list} keyExtractor={c => c.id} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}
          getItemLayout={(_, i) => ({ length: ROW, offset: ROW * i, index: i })}
          ListEmptyComponent={<Text style={s.empty}>{needle ? 'No category matches.' : 'Nothing here yet.'}</Text>}
          renderItem={({ item }) => <CatRow c={item} sub={sub(item)} onPress={() => onEdit(item)} />} />
      )}
    </View>
  );
}

function CategorySheet({ edit, onClose }: { edit: Cat | 'new'; onClose: () => void }) {
  const { config, setConfig } = useConfig();
  const cat = edit === 'new' ? undefined : edit;
  const names = config.tags.map(x => x.label.toLowerCase());
  const save = (c: Cat, ids: string[]) => {
    const fresh = cat ? c : { ...c, id: uniqueId(c.id, config.tags.map(x => x.id)) };
    const tags = cat ? config.tags.map(x => (x.id === c.id ? c : x)) : [...config.tags, fresh];
    // Membership follows the chips. A section's own “Other” stays in it no matter what.
    const sections = config.sections.map(x => {
      const want = ids.includes(x.id) || x.other === fresh.id;
      const has = x.tags.includes(fresh.id);
      return want && !has ? { ...x, tags: [...x.tags, fresh.id] } : !want && has ? { ...x, tags: x.tags.filter(i => i !== fresh.id) } : x;
    });
    setConfig({ ...config, tags, sections });
    onClose();
  };
  // Deleting a section's Other leaves that section without one (the grid then shows no default for it).
  const remove = () => {
    if (!cat) return;
    setConfig(withoutCats(config, [cat.id]));
    onClose();
  };
  return (
    <FormSheet visible title={cat ? 'Edit category' : 'New category'} onClose={onClose} tall={0.9} scroll={false}>
      <CategoryForm pinned initial={cat} submit={cat ? 'Save' : 'Create'} existing={names} onCancel={onClose} onSubmit={save} onDelete={cat ? remove : undefined}
        sections={config.sections} initialSections={cat ? config.sections.filter(x => x.tags.includes(cat.id)).map(x => x.id) : []} lockedSections={cat ? config.sections.filter(x => x.other === cat.id).map(x => x.id) : []} />
    </FormSheet>
  );
}

/* ───────────── sections ───────────── */
function SectionsTab({ onEdit }: { onEdit: (x: Section) => void }) {
  const s = useStyles(mk); const t = useTheme();
  const { config, setConfig } = useConfig();
  return (
    <View style={{ flex: 1 }}>
      <Note style={{ marginBottom: 4 }}>These are the tabs above the tagging grid. Drag to reorder. Every section keeps its own “Other” category.</Note>
      <DragList items={config.sections} keyOf={x => x.id} rowHeight={ROW} onReorder={sections => setConfig({ ...config, sections })}
        renderItem={(x, grip, dragging) => (
          <View style={s.rowWrap}>
            <View style={[s.rowCard, dragging && { borderColor: t.accent }]}>
              {grip}
              <Pressable onPress={() => onEdit(x)} style={s.rowBody} accessibilityRole="button" accessibilityLabel={`Edit ${x.name}, ${x.tags.length} categories`}>
                <Text style={[s.label, { flex: 1 }]} numberOfLines={1}>{x.name}</Text>
                <Text style={s.value}>{x.tags.length}</Text>
                <ChevronRight size={18} color={t.faint} />
              </Pressable>
            </View>
          </View>)} />
    </View>
  );
}

function SectionSheet({ edit, onClose }: { edit: Section | 'new'; onClose: () => void }) {
  const { config, setConfig } = useConfig();
  const sec = edit === 'new' ? undefined : edit;
  const [name, setName] = useState(sec?.name ?? '');
  const [picked, setPicked] = useState<string[]>(sec?.tags ?? []);
  const [sure, setSure] = useState(false);
  const clean = name.trim();
  const save = () => {
    if (!sec) {
      // A new section gets its own “Other · name” category straight away.
      const next = withOthers(config.tags, [...config.sections, { id: 's_' + Date.now(), name: clean, tags: picked }]);
      setConfig({ ...config, tags: next.tags, sections: next.sections });
    } else {
      const was = config.tags.find(c => c.id === sec.other);
      // Keep a generated “Other · old name” label in step with the section's new name. A category the user named themselves is left alone.
      const rename = !!was && was.label === otherLabel(sec.name) && clean !== sec.name;
      const next: Section = { ...sec, name: clean, tags: sec.other && !picked.includes(sec.other) ? [...picked, sec.other] : picked };
      setConfig({ ...config, tags: rename ? config.tags.map(c => (c.id === was!.id ? { ...c, label: otherLabel(clean) } : c)) : config.tags, sections: config.sections.map(x => (x.id === next.id ? next : x)) });
    }
    onClose();
  };
  const del = () => {
    if (!sec) return;
    if (!sure) return setSure(true);
    // The section's generated Other goes with it, unless another section also lists it.
    const o = config.tags.find(c => c.id === sec.other);
    const orphan = !!o && o.label.startsWith('Other · ') && !config.sections.some(x => x.id !== sec.id && x.tags.includes(o.id));
    const { [sec.id]: _gone, ...sectionBudgets } = config.sectionBudgets;
    const rest = { ...config, sections: config.sections.filter(x => x.id !== sec.id), sectionBudgets };
    setConfig(orphan ? withoutCats(rest, [o!.id]) : rest);
    onClose();
  };
  return (
    <FormSheet visible title={sec ? 'Edit section' : 'New section'} onClose={onClose} tall={0.9} scroll={false}
      footer={<>
        <Btn label={sec ? 'Save section' : 'Create section'} disabled={!clean} onPress={save} />
        {sec && <Btn kind="danger" size="md" label={sure ? 'Tap again to delete. Categories are kept.' : 'Delete section'} onPress={del} />}
      </>}>
      <SectionFields sec={sec} name={name} setName={setName} picked={picked} setPicked={setPicked} />
    </FormSheet>
  );
}

/** Lives inside the sheet so it reads paper colours. */
function SectionFields({ sec, name, setName, picked, setPicked }: { sec?: Section; name: string; setName: (n: string) => void; picked: string[]; setPicked: (p: string[]) => void }) {
  const s = useStyles(mk); const t = useTheme();
  const { config } = useConfig();
  const [q, setQ] = useState('');
  const shown = config.tags.filter(c => c.label.toLowerCase().includes(q.trim().toLowerCase()));
  return (
    <View style={{ flex: 1 }}>
      <TextInput value={name} onChangeText={setName} placeholder="Section name (e.g. Weekend)" placeholderTextColor={t.faint} maxLength={20} style={s.sheetInput} accessibilityLabel="Section name" />
      <View style={s.pickHead}>
        <Cap>Categories in it · {picked.length}</Cap>
        {picked.length > 0 && <Pressable onPress={() => setPicked(sec?.other ? [sec.other] : [])} style={s.clearLink} accessibilityRole="button"><Text style={s.link}>Clear all</Text></Pressable>}
      </View>
      <View style={s.searchSm}>
        <Search size={16} color={t.dim} />
        <TextInput value={q} onChangeText={setQ} placeholder="Find a category" placeholderTextColor={t.faint} style={s.searchInput} autoCorrect={false} accessibilityLabel="Find a category" />
      </View>
      <ScrollView style={{ flex: 1 }} contentContainerStyle={s.pills} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
        {shown.map(c => {
          const locked = !!sec && sec.other === c.id;
          const on = locked || picked.includes(c.id);
          return <Chip key={c.id} label={c.label} on={on} color={c.color} a11y={locked ? `${c.label}, this section's default, always included` : c.label} onPress={() => { if (!locked) setPicked(on ? picked.filter(i => i !== c.id) : [...picked, c.id]); }} />;
        })}
        {shown.length === 0 && <Text style={s.empty}>No category matches.</Text>}
      </ScrollView>
    </View>
  );
}

/* ───────────── groups ───────────── */
function GroupsTab() {
  const s = useStyles(mk); const t = useTheme();
  const { config, setConfig } = useConfig();
  const remove = (g: string) => Alert.alert(`Delete “${g}”?`, 'Payments already tagged with it keep the name.', [
    { text: 'Cancel', style: 'cancel' },
    { text: 'Delete', style: 'destructive', onPress: () => { const { [g]: _drop, ...people } = config.groupPeople; setConfig({ ...config, groups: config.groups.filter(x => x !== g), groupPeople: people }); } },
  ]);
  return (
    <View style={{ flex: 1 }}>
      <Note style={{ marginBottom: 4 }}>Name the people you split bills with. They show up as chips when you mark a payment as a group bill. Drag to reorder.</Note>
      {config.groups.length === 0 ? <Text style={s.empty}>No groups yet. Add one below, or when you split your first bill.</Text> : (
        <DragList items={config.groups} keyOf={g => g} rowHeight={ROW} onReorder={groups => setConfig({ ...config, groups })}
          renderItem={(g, grip, dragging) => (
            <View style={s.rowWrap}>
              <View style={[s.rowCard, dragging && { borderColor: t.accent }]}>
                {grip}
                <View style={s.rowBody}>
                  <Text style={[s.label, { flex: 1 }]} numberOfLines={1}>{g}</Text>
                  {!!config.groupPeople[g] && <Text style={s.value}>{config.groupPeople[g]} people</Text>}
                  <IconBtn icon={X} size={44} label={`Delete ${g}`} onPress={() => remove(g)} />
                </View>
              </View>
            </View>)} />
      )}
    </View>
  );
}

function GroupSheet({ onClose }: { onClose: () => void }) {
  const { config, addGroup } = useConfig();
  const [name, setName] = useState('');
  const clean = name.trim();
  const dup = config.groups.some(g => g.toLowerCase() === clean.toLowerCase());
  const add = () => { if (clean && !dup) { addGroup(clean); onClose(); } };
  return (
    <FormSheet visible title="New group" onClose={onClose} footer={<Btn label="Add group" disabled={!clean || dup} onPress={add} />}>
      <GroupFields name={name} setName={setName} dup={dup} onSubmit={add} />
    </FormSheet>
  );
}

function GroupFields({ name, setName, dup, onSubmit }: { name: string; setName: (n: string) => void; dup: boolean; onSubmit: () => void }) {
  const s = useStyles(mk); const t = useTheme();
  return (
    <View style={{ paddingBottom: 14 }}>
      <TextInput value={name} onChangeText={setName} onSubmitEditing={onSubmit} autoFocus placeholder="e.g. Flatmates, Goa trip" placeholderTextColor={t.faint} maxLength={24} style={s.sheetInput} accessibilityLabel="Group name" />
      {dup && <Text style={[s.sub, { color: t.danger, marginTop: 6 }]}>You already have a group with that name.</Text>}
    </View>
  );
}

const mk = (t: Theme) => StyleSheet.create({
  search: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 48, paddingLeft: 12, borderWidth: 1.5, borderColor: t.line2, borderRadius: 6, marginBottom: 8 },
  searchSm: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 44, paddingLeft: 10, borderWidth: 1.5, borderColor: t.line2, borderRadius: 6, marginBottom: 8 },
  searchInput: { flex: 1, color: t.text, fontSize: 15, paddingVertical: 8 },
  clear: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  chips: { gap: 8, paddingBottom: 8 },
  rowWrap: { height: ROW, paddingVertical: 4 },
  rowCard: { flex: 1, flexDirection: 'row', alignItems: 'center', borderRadius: 6, backgroundColor: t.card, borderWidth: 1.5, borderColor: t.line2, paddingLeft: 2 },
  rowBody: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 12, paddingRight: 8, height: '100%' },
  dot: { width: 36, height: 36, borderRadius: 4, alignItems: 'center', justifyContent: 'center' },
  label: { color: t.text, fontSize: 15.5, fontWeight: '600' },
  sub: { color: t.dim, fontSize: 12.5, marginTop: 2 },
  value: { color: t.dim, fontSize: 13.5, fontWeight: '600', fontFamily: mono },
  empty: { color: t.dim, fontSize: 14.5, textAlign: 'center', paddingTop: 30, lineHeight: 21 },
  sheetInput: { minHeight: 52, borderBottomWidth: 1.5, borderBottomColor: t.line2, color: t.text, paddingHorizontal: 2, fontSize: 17, fontWeight: '600' },
  pickHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 12 },
  clearLink: { minHeight: 44, justifyContent: 'center' },
  link: { color: t.link, fontWeight: '700', fontSize: 14 },
  pills: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, paddingBottom: 8 },
});
