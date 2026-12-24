import React, { useState } from 'react';
import { View } from 'react-native';
import Svg, { Path } from 'react-native-svg';

/** The paper that receipts are printed on. Fixed colours on purpose: it is an object, not a surface. */
export const PAPER = '#efe9da', INK = '#1c1a16', INK2 = '#6b665a';

const zig = (w: number, h: number, step: number) => {
  let d = `M0 0 L${w} 0`;
  const n = Math.ceil(w / step), sw = w / n;
  for (let i = n; i > 0; i--) d += ` L${(i - 0.5) * sw} ${h} L${(i - 1) * sw} 0`;
  return d + ' Z';
};

/** Children on paper with a torn bottom edge. */
export function Torn({ children, style }: { children: React.ReactNode; style?: object }) {
  const [w, setW] = useState(0);
  return (
    <View style={{ alignSelf: 'stretch' }} onLayout={e => setW(e.nativeEvent.layout.width)}>
      <View style={[{ backgroundColor: PAPER, borderTopLeftRadius: 4, borderTopRightRadius: 4 }, style]}>{children}</View>
      {w > 0 && <Svg width={w} height={9} style={{ marginTop: -1 }}><Path d={zig(w, 9, 12)} fill={PAPER} /></Svg>}
    </View>
  );
}
