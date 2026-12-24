import React from 'react';
import { View } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';
import { mono, useTheme } from '../theme';
import { Text } from '../ui';

export type Slice = { value: number; color: string; label: string };

const pt = (cx: number, cy: number, r: number, a: number) => `${(cx + r * Math.cos(a)).toFixed(2)} ${(cy + r * Math.sin(a)).toFixed(2)}`;

/** A filled pie, first slice starting at 12 o'clock and running clockwise. Slices are separated by a hairline in the surface colour. */
export function Pie({ slices, size = 164, label }: { slices: Slice[]; size?: number; label?: string }) {
  const t = useTheme();
  const live = slices.filter(x => x.value > 0);
  const total = live.reduce((n, x) => n + x.value, 0);
  const c = size / 2, r = c - 2;
  let a = -Math.PI / 2;
  return (
    <View style={{ width: size, height: size }} accessible accessibilityRole="image" accessibilityLabel={label ?? 'Pie chart'}>
      <Svg width={size} height={size}>
        {total <= 0 ? <Circle cx={c} cy={c} r={r} fill={t.fill2} /> : live.length === 1 ? (
          <Circle cx={c} cy={c} r={r} fill={live[0].color} />
        ) : live.map((x, i) => {
          const sweep = (x.value / total) * Math.PI * 2;
          const a2 = a + sweep;
          const d = `M${c} ${c} L${pt(c, c, r, a)} A${r} ${r} 0 ${sweep > Math.PI ? 1 : 0} 1 ${pt(c, c, r, a2)} Z`;
          a = a2;
          return <Path key={i} d={d} fill={x.color} stroke={t.card} strokeWidth={2} strokeLinejoin="round" />;
        })}
      </Svg>
    </View>
  );
}

export function Legend({ slices, total }: { slices: Slice[]; total: number }) {
  const t = useTheme();
  return (
    <View style={{ flex: 1, gap: 4 }}>
      {slices.map((x, i) => (
        <View key={i} style={{ flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 26 }}>
          <View style={{ width: 11, height: 11, borderRadius: 2, backgroundColor: x.color }} />
          <Text style={{ color: t.text, fontSize: 13, fontWeight: '500', flex: 1 }} numberOfLines={1}>{x.label}</Text>
          <Text style={{ color: t.dim, fontFamily: mono, fontSize: 12.5, fontWeight: '600' }}>{Math.round((x.value / (total || 1)) * 100)}%</Text>
        </View>
      ))}
    </View>
  );
}
