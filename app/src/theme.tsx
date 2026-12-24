import React, { createContext, useContext, useEffect, useMemo } from 'react';
import { Appearance, useColorScheme } from 'react-native';
import * as SystemUI from 'expo-system-ui';

/** Figures are set in a monospaced face so columns of money line up like a ledger. */
export const mono = 'monospace';

export type ThemePref = 'dark' | 'light' | 'auto';

const base = {
  accent: '#e5b94e', accent2: '#e5b94e', onAccent: '#1a1305', pink: '#e58fa8', violet: '#a99be0', amber: '#e5b94e', ok: '#7bc59a',
};
const dark = {
  ...base, isDark: true,
  bg: '#0d0d0b', card: '#161614', sheet: '#1b1b18', fill: 'rgba(255,246,222,0.06)', fill2: 'rgba(255,246,222,0.11)',
  line: 'rgba(255,246,222,0.09)', line2: 'rgba(255,246,222,0.2)', text: '#f3f0e6', mid: '#d2cebf', dim: '#8e8a7c', faint: '#5f5c52',
  btn: '#f3f0e6', onBtn: '#0d0d0b', link: '#e5b94e', danger: '#ef6b5b', scrim: 'rgba(0,0,0,0.6)',
  hero: ['#161614', '#161614'] as [string, string], glow: 0,
};
const light: typeof dark = {
  ...base, isDark: false, accent: '#a16207', accent2: '#a16207', onAccent: '#ffffff', ok: '#2f7d4f', amber: '#a16207',
  bg: '#f3f0e7', card: '#fbfaf5', sheet: '#fbfaf5', fill: 'rgba(40,30,0,0.05)', fill2: 'rgba(40,30,0,0.09)',
  line: 'rgba(40,30,0,0.1)', line2: 'rgba(40,30,0,0.22)', text: '#1a1913', mid: '#3c3a30', dim: '#6f6b5d', faint: '#9d9988',
  btn: '#1a1913', onBtn: '#fbfaf5', link: '#a16207', danger: '#c2410c', scrim: 'rgba(0,0,0,0.35)',
  hero: ['#fbfaf5', '#fbfaf5'] as [string, string], glow: 0,
};
export type Theme = typeof dark & { elev: object };
const withElev = (t: typeof dark): Theme => ({
  ...t, elev: {},
});
export const THEMES = { dark: withElev(dark), light: withElev(light) };

const Ctx = createContext<Theme>(THEMES.dark);
export const useTheme = () => useContext(Ctx);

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
