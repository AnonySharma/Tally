import React, { forwardRef, useMemo, useState } from 'react';
import {
  Pressable, StyleSheet, Text as RNText, TextInput as RNTextInput, View,
  type StyleProp, type TextInputProps, type TextProps, type TextStyle, type ViewStyle,
} from 'react-native';
import Svg, { Path, Rect } from 'react-native-svg';
import { ChevronLeft, type LucideIcon } from 'lucide-react-native';
import { mono, PaperTheme, useStyles, useTheme, type Theme } from './theme';

/* ───────────────────────── type ─────────────────────────
 * Two bundled families: IBM Plex Mono for figures and labels, IBM Plex Sans for words. Android cannot synthesise weights
 * for a custom family, so each weight is its own file and these wrappers pick it from `fontWeight`.
 * Always import Text and TextInput from here, never from react-native. */
const WEIGHTS: Record<string, string> = { '100': 'Regular', '200': 'Regular', '300': 'Regular', '400': 'Regular', '500': 'Medium', '600': 'SemiBold', '700': 'Bold', '800': 'Bold', '900': 'Bold', normal: 'Regular', bold: 'Bold' };
export function face(style: StyleProp<TextStyle>): TextStyle {
  const f = (StyleSheet.flatten(style) ?? {}) as TextStyle;
  const fam = f.fontFamily === mono ? 'PlexMono' : 'PlexSans';
  const { fontWeight, fontStyle, ...rest } = f;
  return { ...rest, fontFamily: `${fam}-${WEIGHTS[String(fontWeight ?? '400')] ?? 'Regular'}` };
}
export function Text(p: TextProps) { return <RNText {...p} style={face(p.style)} />; }
export const TextInput = forwardRef<React.ComponentRef<typeof RNTextInput>, TextInputProps>((p, ref) => <RNTextInput ref={ref} {...p} style={face(p.style)} />);

/* ───────────────────────── paper ─────────────────────────
 * A Slip is a bill lying on the desk: paper colour, a torn bottom edge, and every child reads ink-on-paper colours. */
// Whole teeth only: the width is split into n equal teeth, so both ends land on a valley and no tooth is cut off.
const zig = (w: number, h = 8, step0 = 11) => {
  let d = `M0 0 L${w} 0 L${w} 1`;
  const n = Math.max(1, Math.round(w / step0)), step = w / n;
  for (let i = n; i > 0; i--) d += ` L${Math.max(0, (i - 0.5) * step)} ${h} L${Math.max(0, (i - 1) * step)} 1`;
  return d + ' Z';
};
const zigTop = (w: number, h = 8, step0 = 11) => {
  let d = `M0 ${h} L${w} ${h} L${w} ${h - 1}`;
  const n = Math.max(1, Math.round(w / step0)), step = w / n;
  for (let i = n; i > 0; i--) d += ` L${Math.max(0, (i - 0.5) * step)} 0 L${Math.max(0, (i - 1) * step)} ${h - 1}`;
  return d + ' Z';
};

export function Edge({ top, color }: { top?: boolean; color?: string }) {
  const t = useTheme();
  const [w, setW] = useState(0);
  return (
    <View onLayout={(e) => setW(e.nativeEvent.layout.width)} style={{ height: 8, width: '100%' }} pointerEvents="none">
      {w > 0 && <Svg width={w} height={8}><Path d={top ? zigTop(w) : zig(w)} fill={color ?? t.paper} /></Svg>}
    </View>
  );
}

export function Slip({ children, style, torn = true, pad = 18 }: { children: React.ReactNode; style?: StyleProp<ViewStyle>; torn?: boolean; pad?: number }) {
  const t = useTheme();
  return (
    <PaperTheme>
      <View style={style}>
        <View style={{ backgroundColor: t.paper, paddingHorizontal: pad, paddingTop: pad, paddingBottom: torn ? pad - 4 : pad, borderTopLeftRadius: 3, borderTopRightRadius: 3 }}>{children}</View>
        {torn && <Edge />}
      </View>
    </PaperTheme>
  );
}

/** Mono caps caption: "TODAY", "PAID FROM". */
export function Cap({ children, style, color, size = 11.5 }: { children: React.ReactNode; style?: StyleProp<TextStyle>; color?: string; size?: number }) {
  const t = useTheme();
  return <Text style={[{ fontFamily: mono, fontWeight: '600', fontSize: size, letterSpacing: 1.8, color: color ?? t.dim, textTransform: 'uppercase' }, style]}>{children}</Text>;
}

/** Dotted rule, drawn as clipped text because dotted borders render as solid on Android. */
export function Rule({ double, style, color }: { double?: boolean; style?: StyleProp<ViewStyle>; color?: string }) {
  const t = useTheme();
  const c = color ?? t.rule;
  const row = (ch: string) => <Text numberOfLines={1} ellipsizeMode="clip" style={{ fontFamily: mono, fontSize: 11, lineHeight: 13, color: c }}>{ch.repeat(80)}</Text>;
  return <View style={[{ overflow: 'hidden' }, style]} importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>{row('- ')}{double && row('- ')}</View>;
}

/** name ········ amount. The dots are text so they clip cleanly at any width. */
export function Leader({ left, right, style, leftStyle, rightStyle, dots = true, size = 14.5, leftFlex = 0 }: {
  left: React.ReactNode; right: React.ReactNode; style?: StyleProp<ViewStyle>; leftStyle?: StyleProp<TextStyle>; rightStyle?: StyleProp<TextStyle>; dots?: boolean; size?: number; leftFlex?: number;
}) {
  const t = useTheme();
  return (
    <View style={[{ flexDirection: 'row', alignItems: 'baseline' }, style]}>
      <Text numberOfLines={1} style={[{ fontSize: size, color: t.text, flexShrink: 1, maxWidth: leftFlex ? `${leftFlex}%` : '62%' }, leftStyle]}>{left}</Text>
      <View style={{ flex: 1, overflow: 'hidden', marginHorizontal: 6, height: 15 }}>
        {dots && <Text numberOfLines={1} ellipsizeMode="clip" style={{ fontFamily: mono, fontSize: 11, color: t.faint }}>{'· '.repeat(60)}</Text>}
      </View>
      <Text style={[{ fontFamily: mono, fontWeight: '600', fontSize: size, color: t.text }, rightStyle]}>{right}</Text>
    </View>
  );
}

/** Deterministic barcode from a string: pure decoration, the receipt's serial number. */
export function Barcode({ seed, height = 30, color }: { seed: string; height?: number; color?: string }) {
  const t = useTheme();
  const [w, setW] = useState(0);
  const bars = useMemo(() => {
    let h = 2166136261;
    for (let i = 0; i < seed.length; i++) h = Math.imul(h ^ seed.charCodeAt(i), 16777619);
    const out: { x: number; w: number }[] = [];
    let x = 0;
    while (x < 360) {
      h = Math.imul(h ^ (h >>> 13), 1274126177) >>> 0;
      const bw = 1 + (h % 3);
      if (((h >>> 5) & 3) !== 0) out.push({ x, w: bw });
      x += bw + 1 + ((h >>> 9) % 2);
    }
    return out;
  }, [seed]);
  return (
    <View onLayout={(e) => setW(e.nativeEvent.layout.width)} style={{ height, overflow: 'hidden' }} importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
      {w > 0 && <Svg width={w} height={height}>{bars.filter((b) => b.x + b.w <= w).map((b, i) => <Rect key={i} x={b.x} y={0} width={b.w} height={height} fill={color ?? t.text} />)}</Svg>}
    </View>
  );
}

/** A rubber stamp. */
export function Stamp({ label, color, tilt = -6, style }: { label: string; color?: string; tilt?: number; style?: StyleProp<ViewStyle> }) {
  const t = useTheme();
  const c = color ?? t.danger;
  return (
    <View style={[{ alignSelf: 'flex-start', borderWidth: 2, borderColor: c, borderRadius: 4, paddingHorizontal: 8, paddingVertical: 3, transform: [{ rotate: `${tilt}deg` }], opacity: 0.88 }, style]} importantForAccessibility="no-hide-descendants">
      <Text style={{ fontFamily: mono, fontWeight: '700', fontSize: 12, letterSpacing: 2.2, color: c }}>{label}</Text>
    </View>
  );
}

/** Tally marks: four strokes and the one that crosses them. */
export function Mark({ size = 22, color }: { size?: number; color?: string }) {
  const t = useTheme();
  const c = color ?? t.text;
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Path d="M5 4 L5 20 M10 4 L10 20 M15 4 L15 20 M20 4 L20 20" stroke={c} strokeWidth={2.2} strokeLinecap="round" fill="none" />
      <Path d="M1.5 17.5 L22.5 6.5" stroke={t.accent} strokeWidth={2.2} strokeLinecap="round" fill="none" />
    </Svg>
  );
}

/* ───────────────────────── controls ───────────────────────── */
type BtnKind = 'primary' | 'accent' | 'ghost' | 'danger';
export function Btn({ label, onPress, kind = 'primary', disabled, icon: I, a11y, style, hint, size = 'lg' }: {
  label: string; onPress: () => void; kind?: BtnKind; disabled?: boolean; icon?: LucideIcon; a11y?: string; hint?: string; style?: StyleProp<ViewStyle>; size?: 'lg' | 'md';
}) {
  const s = useStyles(mk);
  const t = useTheme();
  const fg = kind === 'primary' ? t.onBtn : kind === 'accent' ? t.onAccent : kind === 'danger' ? t.danger : t.text;
  return (
    <Pressable onPress={onPress} disabled={disabled} accessibilityRole="button" accessibilityLabel={a11y ?? label} accessibilityHint={hint} accessibilityState={{ disabled: !!disabled }}
      style={({ pressed }) => [s.btn, size === 'md' && s.btnMd, kind === 'primary' && s.btnPrimary, kind === 'accent' && s.btnAccent, kind === 'ghost' && s.btnGhost, kind === 'danger' && s.btnDanger, disabled && s.btnOff, pressed && !disabled && { opacity: 0.82 }, style]}>
      {I && <I size={18} color={fg} strokeWidth={2.2} />}
      <Text style={[s.btnText, { color: fg }]} numberOfLines={1}>{label}</Text>
    </Pressable>
  );
}

export function Chip({ label, on, onPress, icon: I, color, a11y, style, dashed, mono: m }: {
  label: string; on?: boolean; onPress: () => void; icon?: LucideIcon; color?: string; a11y?: string; style?: StyleProp<ViewStyle>; dashed?: boolean; mono?: boolean;
}) {
  const s = useStyles(mk);
  const t = useTheme();
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={a11y ?? label} accessibilityState={{ selected: !!on }}
      style={({ pressed }) => [s.chip, on && s.chipOn, dashed && !on && { borderStyle: 'dashed' }, pressed && { opacity: 0.8 }, style]}>
      {color ? <View style={[s.chipDot, { backgroundColor: color }]} /> : null}
      {I && <I size={16} color={on ? t.onBtn : t.text} strokeWidth={2} />}
      <Text style={[s.chipText, on && { color: t.onBtn }, m && { fontFamily: mono }]} numberOfLines={1}>{label}</Text>
    </Pressable>
  );
}

export function Seg<T extends string>({ options, value, onChange, style }: { options: { id: T; label: string }[]; value: T; onChange: (v: T) => void; style?: StyleProp<ViewStyle> }) {
  const s = useStyles(mk);
  return (
    <View style={[s.seg, style]} accessibilityRole="tablist">
      {options.map((o) => {
        const on = o.id === value;
        return (
          <Pressable key={o.id} onPress={() => onChange(o.id)} accessibilityRole="tab" accessibilityLabel={o.label} accessibilityState={{ selected: on }} style={[s.segItem, on && s.segOn]}>
            <Text style={[s.segText, on && s.segTextOn]} numberOfLines={1}>{o.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

export function IconBtn({ icon: I, label, onPress, badge, size = 46, color, filled }: { icon: LucideIcon; label: string; onPress: () => void; badge?: number; size?: number; color?: string; filled?: boolean }) {
  const s = useStyles(mk);
  const t = useTheme();
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={label} style={({ pressed }) => [s.iconBtn, { width: size, height: size }, filled && { backgroundColor: t.btn, borderColor: t.btn }, pressed && { opacity: 0.75 }]}>
      <I size={20} color={color ?? (filled ? t.onBtn : t.text)} strokeWidth={2} />
      {!!badge && <View style={s.badge}><Text style={s.badgeText}>{badge > 9 ? '9+' : badge}</Text></View>}
    </Pressable>
  );
}

/** Sub-screen header: square back button, mono caps title, optional right side. */
export function Header({ title, onBack, right }: { title: string; onBack: () => void; right?: React.ReactNode }) {
  const s = useStyles(mk);
  return (
    <View style={s.header}>
      <IconBtn icon={ChevronLeft} label="Back" onPress={onBack} />
      <Text style={s.headerTitle} accessibilityRole="header" numberOfLines={1}>{title}</Text>
      {right ?? <View style={{ width: 46 }} />}
    </View>
  );
}

const mk = (t: Theme) => StyleSheet.create({
  btn: { minHeight: 56, borderRadius: 6, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10, paddingHorizontal: 18, borderWidth: 1.5, borderColor: 'transparent' },
  btnMd: { minHeight: 48 },
  btnPrimary: { backgroundColor: t.btn, borderColor: t.btn },
  btnAccent: { backgroundColor: t.accent, borderColor: t.accent },
  btnGhost: { borderColor: t.line2 },
  btnDanger: { borderColor: t.danger },
  btnOff: { opacity: 0.38 },
  btnText: { fontFamily: mono, fontWeight: '700', fontSize: 14.5, letterSpacing: 1.6, textTransform: 'uppercase' },
  chip: { minHeight: 48, borderRadius: 6, paddingHorizontal: 14, flexDirection: 'row', alignItems: 'center', gap: 8, borderWidth: 1.5, borderColor: t.line2 },
  chipOn: { backgroundColor: t.btn, borderColor: t.btn },
  chipDot: { width: 10, height: 10, borderRadius: 5 },
  chipText: { fontSize: 14.5, fontWeight: '600', color: t.text, flexShrink: 1 },
  seg: { flexDirection: 'row', borderWidth: 1.5, borderColor: t.line2, borderRadius: 6, padding: 3, gap: 3 },
  segItem: { flex: 1, minHeight: 42, borderRadius: 4, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 6 },
  segOn: { backgroundColor: t.btn },
  segText: { fontFamily: mono, fontWeight: '600', fontSize: 12.5, letterSpacing: 1.1, color: t.dim, textTransform: 'uppercase' },
  segTextOn: { color: t.onBtn },
  iconBtn: { borderRadius: 6, borderWidth: 1.5, borderColor: t.line2, alignItems: 'center', justifyContent: 'center' },
  badge: { position: 'absolute', top: -6, right: -6, minWidth: 20, height: 20, borderRadius: 4, backgroundColor: t.danger, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 4 },
  badgeText: { fontFamily: mono, fontSize: 11, fontWeight: '700', color: t.onDanger },
  header: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, paddingTop: 8, paddingBottom: 12 },
  headerTitle: { flex: 1, fontFamily: mono, fontWeight: '700', fontSize: 15, letterSpacing: 2.4, color: t.text, textTransform: 'uppercase' },
});
