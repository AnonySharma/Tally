import React, { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { NoteField } from '../components/NoteField';
import { Sheet } from '../components/Sheet';
import { TagGrid } from '../components/TagGrid';
import { Keypad, pressKey } from '../components/Keypad';
import { AccountRow, GroupToggle } from '../components/AccountRow';
import { SplitPanel } from '../components/SplitPanel';
import { AccountsEditor } from '../components/AccountsEditor';
import { guessAccount } from '../accounts';
import type { Account, Extra, Txn } from '../../modules/tally-capture/src';
import { rupees } from '../format';
import { useStyles, useTheme, type Theme } from '../theme';

/** Cash / anything the listener missed: amount → account + tag (+ my share if it was a group bill). */
export function AddSheet({ visible, accounts, history, onClose, onSave }: {
  visible: boolean; accounts: Account[]; history: Txn[]; onClose: () => void;
  onSave: (amount: number, tag: string, account: string, share: number, x: Extra) => void;
}) {
  const s = useStyles(mk);
  const [v, setV] = useState('');
  const [step, setStep] = useState<'amount' | 'details' | 'split'>('amount');
  const [account, setAccount] = useState<string | null>(null);
  const [group, setGroup] = useState(false);
  const [tag, setTag] = useState('');
  const [note, setNote] = useState('');
  useEffect(() => {
    if (!visible) return;
    setV(''); setStep('amount'); setGroup(false); setTag(''); setNote('');
    setAccount(guessAccount('Manual', history, accounts) ?? accounts.find(a => a.kind === 'cash')?.id ?? null);
  }, [visible]);
  const amount = parseFloat(v) || 0;
  return (
    <Sheet visible={visible} onClose={onClose}>
      {step === 'split' ? (
        <SplitPanel amount={amount} onBack={() => setStep('details')} onDone={(share, grp) => onSave(amount, tag, account!, share, { note, group: grp ?? undefined })} />
      ) : (
        <>
          <Text style={s.kicker}>{step === 'amount' ? 'HOW MUCH?' : 'WHAT FOR?'}</Text>
          <Text style={[s.amount, !amount && { color: '#4a4a52' }]}>{v ? '₹' + v : '₹0'}</Text>
          {step === 'amount' ? (
            <>
              <Keypad onKey={k => setV(p => pressKey(p, k))} />
              <Pressable disabled={!amount} onPress={() => setStep('details')} style={[s.next, !amount && { opacity: 0.35 }]}><Text style={s.nextText}>Next</Text></Pressable>
            </>
          ) : (
            <>
              <AccountRow accounts={accounts} value={account} onChange={setAccount} highlight />
              <Pressable style={{ height: 8 }} />
              <GroupToggle value={group} onChange={setGroup} />
              <NoteField value={note} onChange={setNote} />
              <Pressable style={{ height: 10 }} />
              <TagGrid compact maxHeight={280} disabled={!account} onPick={t => { if (group) { setTag(t); setStep('split'); } else onSave(amount, t, account!, amount, { note }); }} />
            </>
          )}
        </>
      )}
    </Sheet>
  );
}

export function EditSheet({ txn, accounts, onClose, onPick }: { txn: Txn | null; accounts: Account[]; onClose: () => void; onPick: (tag: string, account: string | null, note: string, refund: number) => void }) {
  const s = useStyles(mk);
  const th = useTheme();
  const [account, setAccount] = useState<string | null>(null);
  const [note, setNote] = useState('');
  const [refund, setRefund] = useState('');
  useEffect(() => { setAccount(txn?.account ?? null); setNote(txn?.note ?? ''); setRefund(txn?.refund ? String(txn.refund) : ''); }, [txn?.id]);
  return (
    <Sheet visible={!!txn} onClose={onClose}>
      {txn && (
        <>
          <Text style={s.kicker}>CHANGE TAG</Text>
          <Text style={s.amount}>{rupees(txn.amount)}</Text>
          <Text style={s.merchant}>{txn.merchant}{txn.share != null && txn.share < txn.amount ? ` · your share ${rupees(txn.share)}` : ''}</Text>
          <AccountRow accounts={accounts} value={account} onChange={setAccount} />
          <NoteField key={txn.id} value={note} onChange={setNote} />
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 10 }}>
            <Text style={[s.merchant, { marginTop: 0 }]}>Money back (refund) ₹</Text>
            <TextInput value={refund} onChangeText={v => setRefund(v.replace(/[^0-9.]/g, ''))} keyboardType="decimal-pad" placeholder="0" placeholderTextColor={th.faint} style={{ flex: 1, height: 38, borderRadius: 12, paddingHorizontal: 12, backgroundColor: th.fill, color: th.text, fontSize: 15, fontWeight: '700' }} />
          </View>
          <Pressable style={{ height: 10 }} />
          <TagGrid compact maxHeight={280} selected={txn.tag} onPick={t => onPick(t, account, note, Math.min(txn.amount, Number(refund) || 0))} />
        </>
      )}
    </Sheet>
  );
}

export function AccountsSheet({ visible, accounts, onClose, onSave }: { visible: boolean; accounts: Account[]; onClose: () => void; onSave: (a: Account[]) => void }) {
  const s = useStyles(mk);
  return (
    <Sheet visible={visible} onClose={onClose}>
      <Text style={s.kicker}>YOUR ACCOUNTS</Text>
      <Text style={s.merchant}>Change a balance to re-base it from now, e.g. after salary lands.</Text>
      {visible && <AccountsEditor accounts={accounts} onSave={onSave} cta="Save" maxHeight={300} />}
    </Sheet>
  );
}

const mk = (t: Theme) => StyleSheet.create({
  kicker: { color: t.dim, fontSize: 12, fontWeight: '800', letterSpacing: 2, textAlign: 'center' },
  amount: { color: t.text, fontSize: 52, fontWeight: '800', letterSpacing: -1.5, textAlign: 'center', marginVertical: 8, fontVariant: ['tabular-nums'] },
  merchant: { color: t.dim, fontSize: 14, fontWeight: '600', textAlign: 'center', marginBottom: 14 },
  next: { marginTop: 12, height: 54, borderRadius: 18, backgroundColor: t.btn, alignItems: 'center', justifyContent: 'center' },
  nextText: { color: t.onBtn, fontWeight: '800', fontSize: 16 },
});
