import React, { useEffect, useRef, useState } from 'react';
import { Linking, ScrollView, StyleSheet, View } from 'react-native';
import * as Tally from '../../modules/tally-capture/src';
import { APP_VERSION } from '../about';
import type { Release } from '../updates';
import { mono, useStyles, useTheme, type Theme } from '../theme';
import { Btn, Cap, Rule, Text } from '../ui';
import { Sheet } from './Sheet';

type Phase = 'idle' | 'loading' | 'installing' | 'permission' | 'failed';
const mb = (n: number) => `${(n / 1048576).toFixed(1)} MB`;

/**
 * "A newer Tally is out": its changelog, then the update itself. Download (checked against GitHub's SHA-256), then Android's own Install
 * prompt. A release without an .apk and checksum only gets the link to its page.
 */
export function UpdateSheet({ release, onLater, onSkip }: { release: Release | null; onLater: () => void; onSkip: () => void }) {
  const s = useStyles(mk);
  const t = useTheme();
  const [phase, setPhase] = useState<Phase>('idle');
  const [pct, setPct] = useState(0);
  const [err, setErr] = useState('');
  const live = useRef(true);
  useEffect(() => () => { live.current = false; }, []);
  useEffect(() => { setPhase('idle'); setPct(0); setErr(''); }, [release?.version]);

  const fail = (m: string) => { setErr(m); setPhase('failed'); };
  const install = () => {
    const r = Tally.apkInstall();
    if (r === 'ok') setPhase('installing');
    else if (r === 'permission') setPhase('permission');
    else fail('The downloaded file could not be used. Try again');
  };
  // Poll the system download until it finishes, then open the installer.
  useEffect(() => {
    if (phase !== 'loading') return;
    let stop = false;
    const tick = async () => {
      try {
        const p = await Tally.apkProgress();
        if (stop || !live.current) return;
        setPct(p.pct);
        if (p.state === 'done') { install(); return; }
        if (p.state === 'failed' || p.state === 'idle') { fail(p.error ?? 'The download stopped'); return; }
      } catch { if (!stop) { fail('The download could not be read'); return; } }
      if (!stop) timer = setTimeout(tick, 400);
    };
    let timer = setTimeout(tick, 400);
    return () => { stop = true; clearTimeout(timer); };
  }, [phase]);

  const download = () => {
    if (!release?.apk) return;
    const why = Tally.apkStart(release.apk.url, release.apk.sha256);
    if (why) { fail(why); return; }
    setErr(''); setPct(0); setPhase('loading');
  };
  const page = () => { if (release) Linking.openURL(release.url).catch(() => {}); };
  const busy = phase === 'loading';

  return (
    <Sheet visible={!!release} onClose={busy ? () => {} : onLater}>
      {release && (
        <View style={{ flexShrink: 1 }}>
          <Cap>Update available</Cap>
          <Text style={s.title}>Tally {release.version}</Text>
          <Text style={s.sub}>You have {APP_VERSION}</Text>
          <Rule style={{ marginVertical: 12 }} />
          <Cap style={{ marginBottom: 6 }}>What’s new</Cap>
          <ScrollView style={s.notes} showsVerticalScrollIndicator={false}>
            <Text style={s.body}>{release.notes || 'No notes were written for this release.'}</Text>
          </ScrollView>

          {busy && (
            <View style={{ marginTop: 14 }} accessible accessibilityRole="progressbar" accessibilityLabel={`Downloading, ${pct} percent`}>
              <View style={s.track}><View style={[s.fill, { width: `${Math.max(3, pct)}%`, backgroundColor: t.accent }]} /></View>
              <Text style={s.status}>Downloading… {pct}%</Text>
            </View>
          )}
          {phase === 'permission' && <Text style={[s.status, { marginTop: 14 }]} accessibilityLiveRegion="polite">Android needs your OK first. Allow Tally on the screen that opened, go back, then tap Install.</Text>}
          {phase === 'installing' && <Text style={[s.status, { marginTop: 14 }]} accessibilityLiveRegion="polite">Tap Install in the Android prompt. Tally closes and opens again on the new version.</Text>}
          {phase === 'failed' && <Text style={[s.status, { marginTop: 14, color: t.danger }]} accessibilityLiveRegion="polite">{err}</Text>}

          {!busy && (
            release.apk && phase !== 'failed' ? (
              <Btn label={phase === 'permission' || phase === 'installing' ? 'Install' : `Update${release.apk.size ? ` · ${mb(release.apk.size)}` : ''}`} a11y={phase === 'idle' ? 'Download and install the update' : 'Install the downloaded update'}
                onPress={phase === 'permission' || phase === 'installing' ? install : download} style={{ marginTop: 14 }} />
            ) : (
              <Btn label={phase === 'failed' && release.apk ? 'Try again' : 'View release'} a11y={phase === 'failed' && release.apk ? 'Try the download again' : 'View the release on GitHub'}
                onPress={phase === 'failed' && release.apk ? download : () => { page(); onLater(); }} style={{ marginTop: 14 }} />
            )
          )}
          {!busy && (
            <View style={s.two}>
              <Btn label="Later" kind="ghost" size="md" onPress={onLater} style={{ flex: 1 }} />
              {release.apk && (phase === 'failed' || phase === 'permission' || phase === 'installing')
                ? <Btn label="Release page" kind="ghost" size="md" onPress={page} style={{ flex: 1 }} />
                : <Btn label="Skip it" a11y="Skip this version" kind="ghost" size="md" onPress={onSkip} style={{ flex: 1 }} />}
            </View>
          )}
        </View>
      )}
    </Sheet>
  );
}

const mk = (t: Theme) => StyleSheet.create({
  title: { color: t.text, fontSize: 26, fontWeight: '700', marginTop: 4, fontFamily: mono },
  sub: { color: t.dim, fontSize: 13, fontWeight: '500', marginTop: 2 },
  notes: { maxHeight: 240 },
  body: { color: t.text, fontSize: 14.5, lineHeight: 21 },
  track: { height: 8, borderRadius: 4, backgroundColor: t.fill, overflow: 'hidden' },
  fill: { height: 8, borderRadius: 4 },
  status: { color: t.dim, fontSize: 13.5, fontWeight: '500', marginTop: 8 },
  two: { flexDirection: 'row', gap: 10, marginTop: 8 },
});
