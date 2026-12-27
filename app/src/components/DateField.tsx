import React, { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { CalendarDays, ChevronLeft, ChevronRight } from 'lucide-react-native';
import { mono, useStyles, useTheme, type Theme } from '../theme';
import { Cap, Text, TextInput } from '../ui';

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const DOW = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];
const pad = (n: number) => String(n).padStart(2, '0');
const sameDay = (a: Date, b: Date) => a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();

/** "2:30 pm". */
const clock = (d: Date) => `${d.getHours() % 12 || 12}:${pad(d.getMinutes())} ${d.getHours() >= 12 ? 'pm' : 'am'}`;

/** "Today, 2:30 pm", "Yesterday, 09:05" or "12 Oct 2026, 18:00". */
export function whenLabel(ts: number, now = Date.now()): string {
  const d = new Date(ts), n = new Date(now), y = new Date(now - 86400000);
  const time = clock(d);
  if (sameDay(d, n)) return `Today, ${time}`;
  if (sameDay(d, y)) return `Yesterday, ${time}`;
  return `${d.getDate()} ${MONTHS[d.getMonth()].slice(0, 3)} ${d.getFullYear()}, ${time}`;
}

/** A number you type: committed when you leave the field, snapped back if it isn't one. */
function NumBox({ value, label, onCommit }: { value: number; label: string; onCommit: (n: number) => void }) {
  const s = useStyles(mk);
  const t = useTheme();
  const [draft, setDraft] = useState<string | null>(null);
  const done = () => { const n = parseInt(draft ?? '', 10); setDraft(null); if (Number.isFinite(n)) onCommit(n); };
  return (
    <TextInput value={draft ?? pad(value)} onChangeText={x => setDraft(x.replace(/\D/g, '').slice(0, 2))} onFocus={() => setDraft(pad(value))} selectTextOnFocus onBlur={done} onSubmitEditing={done}
      keyboardType="number-pad" maxLength={2} selectionColor={t.link} style={s.box} accessibilityLabel={label} returnKeyType="done" />
  );
}

/**
 * When the payment happened. `null` means "right now" (kept live until saved). A quiet row until tapped, then a month grid and a typed time
 * (hour, minutes, am/pm). The future is not selectable: a payment has already happened.
 */
export function DateField({ value, onChange }: { value: number | null; onChange: (ts: number | null) => void }) {
  const s = useStyles(mk);
  const t = useTheme();
  const [open, setOpen] = useState(false);
  const now = Date.now();
  const cur = new Date(value ?? now);
  const [view, setView] = useState({ y: cur.getFullYear(), m: cur.getMonth() });
  const today = new Date(now);
  const set = (d: Date) => {
    const ts = Math.min(d.getTime(), Date.now());
    // Landing back on today with the clock untouched means "now" again.
    onChange(value === null && sameDay(new Date(ts), new Date()) && d.getHours() === cur.getHours() && d.getMinutes() === cur.getMinutes() ? null : ts);
  };
  const toggle = () => { if (!open) { const d = new Date(value ?? Date.now()); setView({ y: d.getFullYear(), m: d.getMonth() }); } setOpen(o => !o); };
  const first = new Date(view.y, view.m, 1).getDay();
  const days = new Date(view.y, view.m + 1, 0).getDate();
  const cells: (number | null)[] = [...Array(first).fill(null), ...Array.from({ length: days }, (_, i) => i + 1)];
  while (cells.length % 7) cells.push(null);
  const atNow = view.y === today.getFullYear() && view.m === today.getMonth();
  const go = (dm: number) => { const d = new Date(view.y, view.m + dm, 1); setView({ y: d.getFullYear(), m: d.getMonth() }); };
  const pick = (day: number) => set(new Date(view.y, view.m, day, cur.getHours(), cur.getMinutes()));
  const hour = (dh: number) => { const d = new Date(cur); d.setHours((cur.getHours() + dh + 24) % 24); set(d); };
  const minute = (dm: number) => { const d = new Date(cur); d.setMinutes((cur.getMinutes() + dm + 60) % 60); set(d); };
  const Step = ({ label, onPress, children }: { label: string; onPress: () => void; children: React.ReactNode }) => (
    <Pressable onPress={onPress} style={s.step} hitSlop={4} accessibilityRole="button" accessibilityLabel={label}>{children}</Pressable>
  );
  return (
    <View>
      <Pressable onPress={toggle} style={s.row} accessibilityRole="button" accessibilityState={{ expanded: open }} accessibilityLabel={`Date and time: ${whenLabel(value ?? now)}. Tap to change`}>
        <CalendarDays size={16} color={t.link} strokeWidth={2.4} />
        <Text style={s.when}>{whenLabel(value ?? now)}</Text>
        <Text style={s.change}>{open ? 'Done' : 'Change'}</Text>
      </Pressable>
      {open && (
        <View style={s.panel}>
          <View style={s.nav}>
            <Step label="Previous month" onPress={() => go(-1)}><ChevronLeft size={20} color={t.text} strokeWidth={2.4} /></Step>
            <Text style={s.month} accessibilityRole="header">{MONTHS[view.m]} {view.y}</Text>
            <Pressable onPress={() => go(1)} disabled={atNow} style={[s.step, atNow && { opacity: 0.25 }]} hitSlop={4} accessibilityRole="button" accessibilityLabel="Next month" accessibilityState={{ disabled: atNow }}>
              <ChevronRight size={20} color={t.text} strokeWidth={2.4} />
            </Pressable>
          </View>
          <View style={s.week}>{DOW.map((d, i) => <Text key={i} style={s.dow}>{d}</Text>)}</View>
          {Array.from({ length: cells.length / 7 }, (_, r) => (
            <View key={r} style={s.week}>
              {cells.slice(r * 7, r * 7 + 7).map((day, i) => {
                if (!day) return <View key={i} style={s.cell} />;
                const d = new Date(view.y, view.m, day);
                const future = d.getTime() > now;
                const on = sameDay(d, cur);
                return (
                  <Pressable key={i} disabled={future} onPress={() => pick(day)} style={[s.cell, on && { backgroundColor: t.btn }]}
                    accessibilityRole="button" accessibilityState={{ selected: on, disabled: future }} accessibilityLabel={`${day} ${MONTHS[view.m]} ${view.y}`}>
                    <Text style={[s.day, on && { color: t.onBtn }, future && { color: t.faint }, !on && sameDay(d, today) && { textDecorationLine: 'underline' }]}>{day}</Text>
                  </Pressable>
                );
              })}
            </View>
          ))}
          <View style={s.time}>
            <Cap>Time</Cap>
            <View style={s.clock}>
              <NumBox value={cur.getHours() % 12 || 12} label="Hour" onCommit={n => { const d = new Date(cur); d.setHours(n > 12 ? Math.min(n, 23) : (n % 12) + (cur.getHours() >= 12 ? 12 : 0)); set(d); }} />
              <Text style={s.colon}>:</Text>
              <NumBox value={cur.getMinutes()} label="Minutes" onCommit={n => { const d = new Date(cur); d.setMinutes(Math.min(n, 59)); set(d); }} />
              <View style={s.ampm}>
                {(['am', 'pm'] as const).map(m => {
                  const on = (cur.getHours() >= 12) === (m === 'pm');
                  return (
                    <Pressable key={m} onPress={() => { if (!on) { const d = new Date(cur); d.setHours(cur.getHours() + (m === 'pm' ? 12 : -12)); set(d); } }} style={[s.half, on && { backgroundColor: t.btn }]}
                      accessibilityRole="button" accessibilityState={{ selected: on }} accessibilityLabel={m === 'am' ? 'Morning' : 'Afternoon or evening'}>
                      <Text style={[s.halfText, on && { color: t.onBtn }]}>{m}</Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>
          </View>
          {value !== null && (
            <Pressable onPress={() => { onChange(null); setOpen(false); }} style={s.now} accessibilityRole="button" accessibilityLabel="Use the current time">
              <Text style={s.nowText}>Use now</Text>
            </Pressable>
          )}
        </View>
      )}
    </View>
  );
}

const mk = (t: Theme) => StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 48 },
  when: { flex: 1, color: t.text, fontFamily: mono, fontSize: 14, fontWeight: '600' },
  change: { color: t.link, fontFamily: mono, fontWeight: '700', fontSize: 12.5, letterSpacing: 1.6, textTransform: 'uppercase' },
  panel: { borderTopWidth: 1, borderTopColor: t.line2, paddingTop: 6, paddingBottom: 4 },
  nav: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  step: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  month: { color: t.text, fontWeight: '700', fontSize: 15 },
  week: { flexDirection: 'row' },
  dow: { flex: 1, textAlign: 'center', color: t.dim, fontFamily: mono, fontSize: 12, fontWeight: '700', paddingVertical: 4 },
  cell: { flex: 1, height: 40, alignItems: 'center', justifyContent: 'center', borderRadius: 4 },
  day: { color: t.text, fontFamily: mono, fontSize: 14, fontWeight: '600' },
  time: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 6 },
  clock: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  box: { width: 56, height: 48, textAlign: 'center', color: t.text, fontFamily: mono, fontSize: 20, fontWeight: '700', borderBottomWidth: 1.5, borderBottomColor: t.line2, padding: 0 },
  colon: { color: t.dim, fontFamily: mono, fontSize: 20, fontWeight: '700' },
  ampm: { flexDirection: 'row', marginLeft: 8, borderWidth: 1.5, borderColor: t.line2, borderRadius: 6, overflow: 'hidden' },
  half: { minWidth: 48, height: 44, alignItems: 'center', justifyContent: 'center' },
  halfText: { color: t.text, fontFamily: mono, fontSize: 14, fontWeight: '700', textTransform: 'uppercase' },
  now: { alignSelf: 'flex-start', minHeight: 44, justifyContent: 'center' },
  nowText: { color: t.link, fontFamily: mono, fontWeight: '700', fontSize: 12.5, letterSpacing: 1.6, textTransform: 'uppercase' },
});
