import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, G } from 'react-native-svg';
import { mono, useTheme } from '../theme';

export type Slice = { value: number; color: string; label: string };

// A flat ring. Slices are stroked arcs on one circle; gaps are drawn by trimming each arc slightly.
export function Donut({ slices, size = 150, stroke = 20, centre, caption }: { slices: Slice[]; size?: number; stroke?: number; centre: string; caption: string }) {
  const t = useTheme();
  const total = slices.reduce((n, x) => n + x.value, 0) || 1;
  const r = (size - stroke) / 2;
  const C = 2 * Math.PI * r;
  const gap = slices.length > 1 ? 2 : 0;
  let off = 0;
  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      <Svg width={size} height={size}>
        <G rotation={-90} origin={`${size / 2}, ${size / 2}`}>
          <Circle cx={size / 2} cy={size / 2} r={r} stroke={t.fill} strokeWidth={stroke} fill="none" />
          {slices.map((x, i) => {
            const len = (x.value / total) * C;
            const el = (
              <Circle key={i} cx={size / 2} cy={size / 2} r={r} stroke={x.color} strokeWidth={stroke} fill="none"
                strokeDasharray={`${Math.max(0, len - gap)} ${C}`} strokeDashoffset={-off} />
            );
            off += len;
            return el;
          })}
        </G>
      </Svg>
      <View style={[StyleSheet.absoluteFill, { alignItems: 'center', justifyContent: 'center' }]} pointerEvents="none">
        <Text style={{ color: t.text, fontFamily: mono, fontSize: 17, fontWeight: '700' }}>{centre}</Text>
        <Text style={{ color: t.dim, fontSize: 10.5, fontWeight: '800', letterSpacing: 1.5, marginTop: 2 }}>{caption}</Text>
      </View>
    </View>
  );
}

export function Legend({ slices, total }: { slices: Slice[]; total: number }) {
  const t = useTheme();
  return (
    <View style={{ flex: 1, gap: 7 }}>
      {slices.map((x, i) => (
        <View key={i} style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <View style={{ width: 10, height: 10, borderRadius: 2, backgroundColor: x.color }} />
          <Text style={{ color: t.text, fontSize: 13, fontWeight: '600', flex: 1 }} numberOfLines={1}>{x.label}</Text>
          <Text style={{ color: t.dim, fontFamily: mono, fontSize: 12 }}>{Math.round((x.value / (total || 1)) * 100)}%</Text>
        </View>
      ))}
    </View>
  );
}
