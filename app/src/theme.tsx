import React, { createContext, useContext, useEffect, useMemo } from 'react';
import { Appearance, useColorScheme } from 'react-native';
import * as SystemUI from 'expo-system-ui';

/**
 * Marker for "set this in the figures face". The `Text` wrapper in `ui.tsx` turns it into IBM Plex Mono, and anything else into
 * IBM Plex Sans, picking the file that matches `fontWeight`. Numbers live in mono so columns of money line up like a ledger.
 */
export const mono = 'monospace';

export type ThemePref = 'dark' | 'light' | 'auto';

/**
 * Two surfaces. The "desk" is the app background; everything that matters sits on "paper" slips (bills) lying on it.
 * Components never choose paper or desk themselves: a `Slip` re-provides the theme with paper colours, so the same
 * `useStyles` code reads correctly on either.
 */
const base = { pink: '#e58fa8', violet: '#a99be0' };
const dark = {
  ...base, isDark: true,
  accent: '#e5b94e', onAccent: '#1a1305', amber: '#e5b94e', ok: '#7bc59a',
  bg: '#0d0d0b', card: '#161614', sheet: '#1b1b18', fill: 'rgba(255,246,222,0.06)', fill2: 'rgba(255,246,222,0.11)',
  line: 'rgba(255,246,222,0.1)', line2: 'rgba(255,246,222,0.24)', text: '#f3f0e6', mid: '#d2cebf', dim: '#9a9686', faint: '#6a675b',
  btn: '#f3f0e6', onBtn: '#0d0d0b', link: '#e5b94e', danger: '#ef6b5b', onDanger: '#1f0804', scrim: 'rgba(0,0,0,0.62)',
  onColor: '#0e0d0a', paper: '#211f1a', ink: '#efe8d6', ink2: '#a39c88', rule: 'rgba(239,232,214,0.3)',
};
const light: typeof dark = {
  ...base, isDark: false,
  accent: '#9a5b05', onAccent: '#ffffff', amber: '#9a5b05', ok: '#2f7d4f',
  bg: '#d8d2c1', card: '#e7e2d4', sheet: '#fdfbf3', fill: 'rgba(40,30,0,0.06)', fill2: 'rgba(40,30,0,0.1)',
  line: 'rgba(40,30,0,0.13)', line2: 'rgba(40,30,0,0.3)', text: '#17160f', mid: '#38352a', dim: '#575346', faint: '#827d6c',
  btn: '#17160f', onBtn: '#fdfbf3', link: '#8a4f04', danger: '#b83a0a', onDanger: '#ffffff', scrim: 'rgba(20,16,4,0.45)',
  onColor: '#0e0d0a', paper: '#fdfbf3', ink: '#1c1a16', ink2: '#5f5a4c', rule: 'rgba(28,26,22,0.4)',
};
export type Theme = typeof dark;
export const THEMES: { dark: Theme; light: Theme } = { dark, light };

/** The same theme, but every surface and text colour is the paper's. Cached so `useStyles` stays memoised. */
const paperCache = new WeakMap<Theme, Theme>();
export function onPaper(t: Theme): Theme {
  let p = paperCache.get(t);
  if (!p) {
    const d = t.isDark;
    p = {
      ...t,
      bg: t.paper, card: t.paper, sheet: t.paper, text: t.ink, mid: d ? '#cfc8b4' : '#3b372e', dim: t.ink2, faint: d ? '#85806f' : '#8d887a',
      fill: d ? 'rgba(239,232,214,0.07)' : 'rgba(28,26,22,0.055)', fill2: d ? 'rgba(239,232,214,0.13)' : 'rgba(28,26,22,0.1)',
      line: d ? 'rgba(239,232,214,0.13)' : 'rgba(28,26,22,0.12)', line2: d ? 'rgba(239,232,214,0.3)' : 'rgba(28,26,22,0.3)',
      btn: t.ink, onBtn: t.paper,
    };
    paperCache.set(t, p);
  }
  return p;
}

const Ctx = createContext<Theme>(THEMES.dark);
export const useTheme = () => useContext(Ctx);

/** Everything inside reads paper colours. */
export function PaperTheme({ children }: { children: React.ReactNode }) {
  const t = useTheme();
  return <Ctx.Provider value={onPaper(t)}>{children}</Ctx.Provider>;
}

/** Memoised StyleSheet per theme: `const mk = (t: Theme) => StyleSheet.create({...})`, then `const s = useStyles(mk)`. */
export function useStyles<T>(mk: (t: Theme) => T): T {
  const t = useTheme();
  return useMemo(() => mk(t), [t]);
}

export function ThemeProvider({ pref, children }: { pref: ThemePref; children: React.ReactNode }) {
  const system = useColorScheme();
  // Telling Android makes native pieces (keyboard, dialogs, switches) follow the choice too.
  useEffect(() => { Appearance.setColorScheme(pref === 'auto' ? 'unspecified' : pref); }, [pref]);
  const mode: 'dark' | 'light' = pref === 'auto' ? (system === 'light' ? 'light' : 'dark') : pref;
  const t = THEMES[mode];
  useEffect(() => { SystemUI.setBackgroundColorAsync(t.bg).catch(() => {}); }, [t.bg]);
  return <Ctx.Provider value={t}>{children}</Ctx.Provider>;
}
