import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { X } from 'lucide-react-native';
import { NoteField } from '../components/NoteField';
import { DateField } from '../components/DateField';
import { Sheet } from '../components/Sheet';
import { TagGrid } from '../components/TagGrid';
import { Keypad, pressKey } from '../components/Keypad';
import { AccountRow, GroupToggle } from '../components/AccountRow';
import { SplitPanel } from '../components/SplitPanel';
import { CategorySplit, SplitLink } from '../components/CategorySplit';
import { guessAccount } from '../accounts';
import type { Account, Extra, Txn } from '../../modules/tally-capture/src';
import { rupees } from '../format';
import { moveTags, suggestion, tagLabel, useConfig } from '../config';
import { AskEvery } from '../components/AskEvery';
import { mono, useStyles, useTheme, type Theme } from '../theme';
import { Btn, Cap, IconBtn, Rule, Text, TextInput } from '../ui';

/**
 * A manual payment: amount, NEXT, then one scroll of details with SAVE pinned underneath.
 * Everything is anchored to the bottom edge so the thumb never has to reach the top of the screen:
 * the keypad and NEXT sit on the bottom, and in the details the category grid is the lowest block, with Paid from above it
 * and the rarely-used title, group toggle and note highest up. SAVE says what is still missing instead of guessing it.
 */
const ADD_HEIGHT = 0.78;
export function AddSheet({ visible, preset, accounts, history, onClose, onSave }: {
  visible: boolean; /** Section id from the FAB long-press: opens on that section with its "Other" selected (still changeable). */ preset?: string | null;
  accounts: Account[]; history: Txn[]; onClose: () => void;
  onSave: (amount: number, tag: string, account: string, share: number, x: Extra, merchant?: string, ts?: number) => void;
}) {
  const s = useStyles(mk);
  const t = useTheme();
  const { config, setConfig } = useConfig();
  const [v, setV] = useState('');
  const [step, setStep] = useState<'amount' | 'details' | 'split' | 'cats'>('amount');
  const [account, setAccount] = useState<string | null>(null);
  const [group, setGroup] = useState(false);
  const [tag, setTag] = useState('');
  const [tab, setTab] = useState<string | undefined>(undefined);
  const [title, setTitle] = useState('');
  const [note, setNote] = useState('');
  /** When it happened; null = now. */
  const [when, setWhen] = useState<number | null>(null);
  /** Where a transfer went (only asked for when the category is a money move). */
  const [to, setTo] = useState<string | null>(null);
  const scroll = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const atEnd = useRef(false);
  const titleRef = useRef<React.ComponentRef<typeof TextInput>>(null);
  const section = config.sections.find(x => x.id === preset);
  useEffect(() => {
    if (!visible) return;
    setV(''); setStep('amount'); setGroup(false); setNote(''); setTitle(''); setWhen(null); setTo(null);
    setTab(section?.id);
    setTag(section?.other ?? '');
    setAccount(guessAccount('Manual', history, accounts) ?? (accounts.length === 1 ? accounts[0].id : null));
  }, [visible, preset]);
  const amount = parseFloat(v) || 0;
  const name = title.trim();
  const suggest = useMemo(() => (name.length > 1 ? suggestion(config, history, name) : null), [name, history, config]);
  const moving = accounts.length > 1 && moveTags(config).has(tag) && !group;
  const dest = moving && to && to !== account ? to : undefined;
  const missing = !tag ? 'Pick a category' : !account ? 'Pick an account' : null;
  const save = (share: number, grp?: string | null, people?: number | null) => {
    // An equal split remembers its head-count, for that group and as the last one used.
    if (people) setConfig({ ...config, groupPeople: { ...config.groupPeople, ...(grp ? { [grp]: people } : {}), '': people } });
    onSave(amount, tag, account!, share, { note: note.trim() || undefined, group: grp ?? undefined, to: dest }, name || undefined, when ?? undefined);
  };
  // The details open scrolled to the bottom, where the category grid is. Later growth (switching tabs) leaves the scroll alone.
  useEffect(() => { atEnd.current = false; }, [step, visible]);
  // Next goes straight to typing the title: keyboard up, a title kept from before selected. Not `selectTextOnFocus`: on Android it
  // re-selects while the first key is arriving and swallows it ("ABC" came out as "BC"), and there is nothing to select when it is empty.
  useEffect(() => {
    if (!visible || step !== 'details') return;
    const h = setTimeout(() => {
      titleRef.current?.focus();
      if (title) titleRef.current?.setSelection(0, title.length);
    }, 150);
    return () => clearTimeout(h);
  }, [step, visible]);
  const settle = () => { if (!atEnd.current) { atEnd.current = true; scroll.current?.scrollToEnd({ animated: false }); } };
  const head = (
    <View style={s.head}>
      <View style={{ flex: 1 }}>
        <Cap>New payment</Cap>
        {section && <Text style={s.preset} numberOfLines={1}>{section.name}</Text>}
      </View>
      <IconBtn icon={X} size={44} label="Close" onPress={onClose} />
    </View>
  );
  // Short content hugs the bottom; on a small screen it scrolls instead of being cut off.
  const bottom = { flexGrow: 1, justifyContent: 'flex-end' } as const;
  return (
    <Sheet visible={visible} onClose={onClose} onBack={step === 'split' || step === 'cats' ? () => setStep('details') : step === 'details' ? () => setStep('amount') : undefined} tall={ADD_HEIGHT}>
      {step === 'cats' ? (
        <View style={{ flex: 1 }}>
          <ScrollView style={{ flex: 1 }} contentContainerStyle={bottom} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
            <CategorySplit amount={amount} onBack={() => setStep('details')} onDone={parts => onSave(amount, parts[0].tag, account!, amount, { note: note.trim() || undefined, parts }, name || undefined, when ?? undefined)} />
          </ScrollView>
        </View>
      ) : step === 'split' ? (
        <View style={{ flex: 1 }}>
          <ScrollView style={{ flex: 1 }} contentContainerStyle={bottom} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
            <SplitPanel amount={amount} onBack={() => setStep('details')} onDone={(share, grp, people) => save(share, grp, people)} />
          </ScrollView>
        </View>
      ) : step === 'amount' ? (
        <View style={{ flex: 1 }}>
          {head}
          <ScrollView style={{ flex: 1 }} contentContainerStyle={bottom} showsVerticalScrollIndicator={false}>
            <View style={s.big}>
              <Text style={[s.amount, !amount && { color: t.faint }]} accessibilityLabel={amount ? `Amount ${v} rupees` : 'Amount, nothing entered yet'}>{v ? '₹' + v : '₹0'}</Text>
            </View>
            <Rule double style={{ marginBottom: 12 }} />
            <Keypad onKey={k => setV(p => pressKey(p, k))} />
            <Btn label="Next" disabled={!amount} onPress={() => setStep('details')} hint="Then add a title and pick a category" style={{ marginTop: 12 }} />
          </ScrollView>
        </View>
      ) : (
        <View style={{ flex: 1 }}>
          {head}
          <Pressable onPress={() => setStep('amount')} style={s.amountRow} accessibilityRole="button" accessibilityLabel={`Amount ${rupees(amount)}. Tap to change`}>
            <Text style={s.amountSm}>{rupees(amount)}</Text><Text style={s.edit}>Edit</Text>
          </Pressable>
          <Rule style={{ marginBottom: 4 }} />
          <ScrollView ref={scroll} style={{ flex: 1 }} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}
            contentContainerStyle={[bottom, { paddingBottom: 8 }]} onContentSizeChange={settle}>
            <Cap style={s.label}>Title</Cap>
            <TextInput ref={titleRef} value={title} onChangeText={setTitle} placeholder="Who or what? (optional)" placeholderTextColor={t.faint} maxLength={40} style={s.input} accessibilityLabel="Title, optional" returnKeyType="done" />
            <GroupToggle value={group} onChange={setGroup} />
            <NoteField value={note} onChange={setNote} />
            <DateField value={when} onChange={setWhen} />
            <Cap style={s.label}>Paid from</Cap>
            <AccountRow accounts={accounts} value={account} onChange={setAccount} highlight />
            {moving && (
              <>
                <Cap style={s.label}>Moved to (optional)</Cap>
                <AccountRow accounts={accounts} exclude={account} value={dest ?? null} verb="Moved to" onChange={id => setTo(v => (v === id ? null : id))} />
              </>
            )}
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-end' }}><Cap style={s.label}>Category{suggest ? '  ✦ remembered' : ''}</Cap>{name.length > 1 && <AskEvery merchant={name} />}</View>
            <TagGrid compact selected={tag || null} suggest={suggest} tab={tab} onTab={setTab} onPick={setTag} />
            {!group && <SplitLink disabled={!account || !amount} onPress={() => setStep('cats')} />}
          </ScrollView>
          <Rule style={{ marginVertical: 6 }} />
          <Btn label={missing ? missing : group ? 'Your share' : `Save ${rupees(amount)}`} disabled={!!missing} onPress={() => (group ? setStep('split') : save(amount))}
            a11y={missing ?? (group ? 'Next: your share' : `Save ${rupees(amount)}`)} />
        </View>
      )}
    </Sheet>
  );
}

/** Change a payment's tag. Content-sized and anchored to the bottom: the category grid (the common change) is the lowest block, Paid from sits above it. */
export function EditSheet({ txn, accounts, onClose, onPick }: { txn: Txn | null; accounts: Account[]; onClose: () => void; onPick: (tag: string, account: string | null, note: string, refund: number, keep: boolean, ts: number, title: string, to: string | null) => void }) {
  const s = useStyles(mk);
  const th = useTheme();
  const { config } = useConfig();
  const [account, setAccount] = useState<string | null>(null);
  const [note, setNote] = useState('');
  const [refund, setRefund] = useState('');
  const [when, setWhen] = useState(0);
  const [name, setName] = useState('');
  const [to, setTo] = useState<string | null>(null);
  /** A money-moves category picked here: the sheet stays open so the destination can be set, then Save. */
  const [mv, setMv] = useState<string | null>(null);
  useEffect(() => { setTo(txn?.to ?? null); setMv(null); setName(txn?.merchant ?? ''); setWhen(txn?.ts ?? 0); setAccount(txn?.account ?? null); setNote(txn?.note ?? ''); setRefund(txn?.refund ? String(txn.refund) : ''); }, [txn?.id]);
  const money = (t: Txn) => Math.min(t.amount, Number(refund) || 0);
  // Closing keeps a refund, note or account change that was typed, instead of silently throwing it away.
  const moves = moveTags(config);
  const moving = !!txn && accounts.length > 1 && (mv ? true : !!txn.tag && !txn.parts && moves.has(txn.tag));
  const dest = moving && to && to !== account ? to : null;
  const close = () => {
    if (mv) onPick(mv, account, note, money(txn!), false, when, name, dest);
    else if (txn?.tag && (money(txn) !== (txn.refund ?? 0) || note !== (txn.note ?? '') || account !== txn.account || when !== txn.ts || (name.trim() && name.trim() !== txn.merchant) || dest !== (txn.to ?? null))) onPick(txn.tag, account, note, money(txn), true, when, name, dest);
    else onClose();
  };
  return (
    <Sheet visible={!!txn} onClose={close}>
      {txn && (
        <View style={{ flexShrink: 1 }}>
          <View style={s.head}><Cap style={{ flex: 1 }}>Edit payment</Cap><IconBtn icon={X} size={44} label="Close" onPress={close} /></View>
          <Text style={s.amountSm}>{rupees(txn.amount)}</Text>
          {txn.share != null && txn.share < txn.amount && <Text style={s.sub}>Your share {rupees(txn.share)}</Text>}
          {txn.parts && txn.parts.length > 1 && <Text style={s.sub}>Split: {tagLabel(config, txn)}</Text>}
          <Rule style={{ marginVertical: 4 }} />
          <ScrollView keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false} style={{ flexShrink: 1 }}>
            <Cap style={s.label}>Title</Cap>
            <TextInput value={name} onChangeText={setName} placeholder="Who or what?" placeholderTextColor={th.faint} maxLength={40} style={s.input} accessibilityLabel="Title" returnKeyType="done" />
            <Cap style={s.label}>Money back (refund)</Cap>
            <View style={s.refund}>
              <Text style={s.rs}>₹</Text>
              <TextInput value={refund} onChangeText={x => setRefund(x.replace(/[^0-9.]/g, ''))} keyboardType="decimal-pad" placeholder="0" placeholderTextColor={th.faint} style={s.refundInput} accessibilityLabel="Refund amount" />
            </View>
            <NoteField key={txn.id} value={note} onChange={setNote} />
            <DateField key={`d${txn.id}`} value={when || txn.ts} onChange={ts => setWhen(ts ?? Date.now())} />
            <Cap style={s.label}>Paid from</Cap>
            <AccountRow accounts={accounts} value={account} onChange={setAccount} />
            {moving && (
              <>
                <Cap style={s.label}>Moved to (optional)</Cap>
                <AccountRow accounts={accounts} exclude={account} value={dest} verb="Moved to" onChange={id => setTo(v => (v === id ? null : id))} />
              </>
            )}
            <Cap style={s.label}>{txn.parts ? 'Category (picking one replaces the split)' : 'Category'}</Cap>
            <TagGrid compact selected={mv ?? (txn.parts ? null : txn.tag)}
              onPick={x => (accounts.length > 1 && moves.has(x) ? setMv(x) : onPick(x, account, note, money(txn), false, when, name, null))} />
            <View style={{ height: 6 }} />
          </ScrollView>
          {mv && <Btn label="Save" onPress={close} style={{ marginTop: 8 }} />}
        </View>
      )}
    </Sheet>
  );
}

const mk = (t: Theme) => StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 6 },
  preset: { color: t.text, fontWeight: '700', fontSize: 15, marginTop: 2 },
  big: { alignItems: 'center', justifyContent: 'center', paddingVertical: 14 },
  amount: { color: t.text, fontFamily: mono, fontSize: 54, fontWeight: '600', letterSpacing: -1.5 },
  amountRow: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', minHeight: 48, paddingVertical: 2 },
  amountSm: { color: t.text, fontFamily: mono, fontSize: 28, fontWeight: '600', letterSpacing: -0.5 },
  edit: { color: t.link, fontFamily: mono, fontWeight: '700', fontSize: 12.5, letterSpacing: 1.6, textTransform: 'uppercase' },
  label: { marginTop: 14, marginBottom: 6 },
  input: { minHeight: 52, borderBottomWidth: 1.5, borderBottomColor: t.line2, color: t.text, paddingHorizontal: 2, fontSize: 17, fontWeight: '600' },
  sub: { color: t.dim, fontSize: 14, fontWeight: '500', marginBottom: 6 },
  refund: { flexDirection: 'row', alignItems: 'center', gap: 6, borderBottomWidth: 1.5, borderBottomColor: t.line2, minHeight: 48 },
  rs: { color: t.dim, fontFamily: mono, fontSize: 16, fontWeight: '700' },
  refundInput: { flex: 1, color: t.text, fontFamily: mono, fontSize: 16, fontWeight: '600' },
});
