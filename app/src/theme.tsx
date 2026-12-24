import React, { createContext, useContext, useEffect, useMemo } from 'react';
import { Appearance, useColorScheme } from 'react-native';
import * as SystemUI from 'expo-system-ui';

export type ThemePref = 'dark' | 'light' | 'auto';

const base = {
  accent: '#34d399', accent2: '#2dd4bf', onAccent: '#04140d', pink: '#f472b6', violet: '#a78bfa', amber: '#fbbf24',
};
const dark = {
  ...base, isDark: true,
  bg: '#0b0b0f', card: '#141419', sheet: '#18181d', fill: 'rgba(255,255,255,0.07)', fill2: 'rgba(255,255,255,0.13)',
  line: 'rgba(255,255,255,0.08)', line2: 'rgba(255,255,255,0.2)', text: '#ffffff', mid: '#d4d4dc', dim: '#8b8b95', faint: '#5f5f68',
  btn: '#ffffff', onBtn: '#000000', link: '#82b1ff', danger: '#f87171', scrim: 'rgba(0,0,0,0.55)',
  hero: ['#1d1d27', '#121217'] as [string, string], glow: 0.55,
};
const light: typeof dark = {
  ...base, isDark: false, accent: '#10b981', accent2: '#0d9488',
  bg: '#f2f2f7', card: '#ffffff', sheet: '#ffffff', fill: 'rgba(0,0,0,0.05)', fill2: 'rgba(0,0,0,0.09)',
  line: 'rgba(0,0,0,0.07)', line2: 'rgba(0,0,0,0.18)', text: '#0f0f14', mid: '#3a3a44', dim: '#6b6b76', faint: '#9a9aa5',
  btn: '#0f0f14', onBtn: '#ffffff', link: '#2563eb', danger: '#dc2626', scrim: 'rgba(0,0,0,0.35)',
  hero: ['#ffffff', '#eceef6'] as [string, string], glow: 0.25,
};
export type Theme = typeof dark & { elev: object };
const withElev = (t: typeof dark): Theme => ({
  ...t, elev: t.isDark ? {} : { shadowColor: '#1a1a2e', shadowOpacity: 0.07, shadowRadius: 14, shadowOffset: { width: 0, height: 5 }, elevation: 2 },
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
