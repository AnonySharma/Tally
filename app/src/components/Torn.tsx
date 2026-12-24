import React, { useState } from 'react';
import { View } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { useTheme } from '../theme';

/** Receipt paper. Warm cream in light mode; in dark mode it is a lifted charcoal slip so it never glares. */
export const receipt = (t: { isDark: boolean }) => (t.isDark
  ? { paper: '#1f1d18', ink: '#ece5d2', ink2: '#8f8977', rule: 'rgba(236,229,210,0.35)' }
  : { paper: '#efe9da', ink: '#1c1a16', ink2: '#6b665a', rule: 'rgba(28,26,22,0.4)' });

const zig = (w: number, h: number, step: number) => {
  let d = `M0 0 L${w} 0`;
  const n = Math.ceil(w / step), sw = w / n;
  for (let i = n; i > 0; i--) d += ` L${(i - 0.5) * sw} ${h} L${(i - 1) * sw} 0`;
  return d + ' Z';
};

/** Children on paper with a torn bottom edge. */
export function Torn({ children, style }: { children: React.ReactNode; style?: object }) {
  const [w, setW] = useState(0);
  const P = receipt(useTheme()).paper;
  return (
    <View style={{ alignSelf: 'stretch' }} onLayout={e => setW(e.nativeEvent.layout.width)}>
      <View style={[{ backgroundColor: P, borderTopLeftRadius: 4, borderTopRightRadius: 4 }, style]}>{children}</View>
      {w > 0 && <Svg width={w} height={9} style={{ marginTop: -1 }}><Path d={zig(w, 9, 12)} fill={P} /></Svg>}
    </View>
  );
}
