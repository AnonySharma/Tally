import React, { useEffect, useState } from 'react';
import { AppState, StyleSheet, View } from 'react-native';
import { Check, X } from 'lucide-react-native';
import * as Tally from '../../../modules/tally-capture/src';
import { Note, Page } from '../../components/SettingsKit';
import { mono, useStyles, useTheme, type Theme } from '../../theme';
import { Btn, Rule, Slip, Text } from '../../ui';

/* ───────────── FAQ and fixes ───────────── */
const FAQ: { q: string; a: string }[] = [
  { q: 'A payment did not show up', a: 'Tally only sees payments that arrive as a notification from a UPI or bank app. Check Help → Check capture status: notification access and tracking must both be on. Also make sure the paying app is allowed to show notifications, and that the phone is not stopping Tally in the background (battery settings → Tally → Unrestricted). Anything missed can be added by hand with the + button.' },
  { q: 'Notification access is greyed out or says "Restricted setting"', a: 'Android blocks this for apps installed from a file. Open App info for Tally, tap the menu (three dots, top right), choose "Allow restricted settings", then turn notification access on.' },
  { q: 'What does Tally store?', a: 'Only the amount, the merchant, the app and the time of a payment, plus what you tag. The text of a notification is never kept. Nothing leaves this phone: no account, no analytics and no cloud backup. The only network use is the optional update check (Settings, Privacy and look), which is off until you turn it on: it just asks GitHub for the newest release and sends none of your data. If you then tap Update, Tally downloads that release file from GitHub, checks it against the checksum GitHub lists, and hands it to Android to install.' },
  { q: 'How is a balance worked out?', a: 'You type what an account holds today. Tally then takes off every payment tagged to that account since. Money coming in is not tracked, so tap the balance on its card to correct it after salary or a transfer. The old figure is kept, so past periods stay readable.' },
  { q: 'How do credit cards work?', a: 'A card shows what it owes. Set what it already owes when you add it (tap the amount any time to correct it). Purchases you tag add to it, and card spends do not lower the money you hold. Paying the bill from a bank is a transfer: tag it with a money-moves category and pick the card as where it went, and the amount owed goes down. The limit and goal bars track what you spent this statement cycle.' },
  { q: 'What is "safe per day"?', a: 'Money you hold, minus card spends still to be paid, spread over the days left until your payday. It is a rough guess because income is not tracked. Set the payday under Settings → Money → Budgets and payday.' },
  { q: 'Transfers and card bills are counted as spending', a: 'Put their categories in a section marked as money moves (Settings → Tagging → Categories and sections). Those payments still move balances but are left out of spending totals, insights, the widget and the nightly check.' },
  { q: 'How do I delete or fix a payment?', a: 'Open History, long-press a payment to select it, and delete. Balances are worked out from payments, so deleting one puts the money back. To change its tag, tap it.' },
  { q: 'Moving to a new phone', a: 'Settings → Data → Full backup saves a file to Downloads. Copy it to the new phone, install Tally, and choose Restore from backup. Tally never backs up to the cloud on its own.' },
];

export function Faq() {
  return <Page><Slip><FaqList /></Slip></Page>;
}

function FaqList() {
  const s = useStyles(mk);
  return (
    <View>
      {FAQ.map((f, i) => (
        <View key={f.q}>
          <View style={s.item}>
            <Text style={s.q}>{f.q}</Text>
            <Text style={s.a}>{f.a}</Text>
          </View>
          {i < FAQ.length - 1 && <Rule />}
        </View>
      ))}
    </View>
  );
}

/* ───────────── capture status ───────────── */
/** A read-only check of what payment capture needs. Re-reads when the app returns from the phone's own settings. */
export function Status() {
  const read = () => ({ access: Tally.hasAccess(), tracking: Tally.isTracking() });
  const [st, setSt] = useState(read);
  useEffect(() => {
    const sub = AppState.addEventListener('change', x => { if (x === 'active') setSt(read()); });
    return () => sub.remove();
  }, []);
  const ok = st.access && st.tracking;
  return (
    <Page>
      <Note>{ok ? 'Everything needed to catch payments is on.' : 'Payments will not be caught until the items below are fixed.'}</Note>
      <Slip><StatusRows access={st.access} tracking={st.tracking} /></Slip>
    </Page>
  );
}

function StatusRows({ access, tracking }: { access: boolean; tracking: boolean }) {
  const s = useStyles(mk);
  return (
    <View>
      <Check3 on={access} label="Notification access" good="Allowed: Tally can see payment notifications." bad="Off: Tally cannot see any payment notification.">
        {!access && <Btn size="md" kind="ghost" label="Open notification access" onPress={() => Tally.openAccessSettings()} />}
        {!access && <Text style={s.hint}>If the switch is greyed out, open App info, tap the menu, and choose "Allow restricted settings" first.</Text>}
        {!access && <Btn size="md" kind="ghost" label="Open App info" onPress={() => Tally.openAppInfo()} />}
      </Check3>
      <Rule />
      <Check3 on={tracking} label="Track from notifications" good="On: new payments are recorded." bad="Off: nothing new is recorded. Turn it on under Settings → Capture.">{null}</Check3>
    </View>
  );
}

function Check3({ on, label, good, bad, children }: { on: boolean; label: string; good: string; bad: string; children: React.ReactNode }) {
  const s = useStyles(mk);
  const t = useTheme();
  const Icon = on ? Check : X;
  return (
    <View style={s.item}>
      <View style={s.head}>
        <View style={[s.dot, { borderColor: on ? t.accent : t.danger }]}><Icon size={16} color={on ? t.accent : t.danger} strokeWidth={3} /></View>
        <Text style={s.q}>{label}</Text>
      </View>
      <Text style={s.a} accessibilityLiveRegion="polite">{on ? good : bad}</Text>
      {children}
    </View>
  );
}

const mk = (t: Theme) => StyleSheet.create({
  item: { paddingVertical: 14, gap: 8 },
  head: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  dot: { width: 26, height: 26, borderRadius: 13, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  q: { color: t.text, fontSize: 15.5, fontWeight: '700', flexShrink: 1 },
  a: { color: t.dim, fontSize: 14, lineHeight: 20 },
  hint: { color: t.dim, fontSize: 12.5, lineHeight: 18, fontFamily: mono },
});
