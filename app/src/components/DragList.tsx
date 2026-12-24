import React, { useEffect, useRef, useState } from 'react';
import { PanResponder, ScrollView, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { GripVertical } from 'lucide-react-native';
import * as Haptics from 'expo-haptics';
import { useTheme } from '../theme';

type Props<T> = {
  items: T[];
  keyOf: (item: T) => string;
  rowHeight: number;
  onReorder: (next: T[]) => void;
  /** `grip` is the drag handle: place it anywhere in the row. */
  renderItem: (item: T, grip: React.ReactNode, dragging: boolean) => React.ReactNode;
  header?: React.ReactNode;
  footer?: React.ReactNode;
};

const EDGE = 80;

/** Fixed-height, long-press-free drag-to-reorder list (grab the handle). Auto-scrolls near the edges. */
export function DragList<T>({ items, keyOf, rowHeight: H, onReorder, renderItem, header, footer }: Props<T>) {
  const scroll = useRef<any>(null);
  const [active, setActive] = useState<string | null>(null);
  const [hover, setHover] = useState(0);
  const dy = useSharedValue(0);
  const st = useRef({ from: 0, hover: 0, y0: 0, off0: 0, off: 0, finger: 0, top: 0, h: 0, content: 0, items, timer: null as any });
  st.current.items = items;

  const stop = () => { if (st.current.timer) clearInterval(st.current.timer); st.current.timer = null; };
  useEffect(() => stop, []);

  const update = () => {
    const c = st.current;
    const d = c.finger - c.y0 + (c.off - c.off0);
    dy.value = d;
    const h = Math.max(0, Math.min(c.items.length - 1, Math.round((c.from * H + d) / H)));
    if (h !== c.hover) { c.hover = h; setHover(h); Haptics.selectionAsync().catch(() => {}); }
  };

  const measure = () => scroll.current?.measureInWindow?.((_x: number, y: number, _w: number, h: number) => { st.current.top = y; st.current.h = h; });

  const begin = (id: string, y: number) => {
    const c = st.current;
    c.from = c.items.findIndex(i => keyOf(i) === id);
    c.hover = c.from; c.y0 = y; c.finger = y; c.off0 = c.off;
    dy.value = 0;
    setHover(c.from); setActive(id);
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    measure();
    c.timer = setInterval(() => {
      const el = st.current;
      let step = 0;
      if (el.finger < el.top + EDGE) step = -Math.ceil((el.top + EDGE - el.finger) / 6);
      else if (el.finger > el.top + el.h - EDGE) step = Math.ceil((el.finger - (el.top + el.h - EDGE)) / 6);
      if (step) { el.off = Math.min(Math.max(0, el.content - el.h), Math.max(0, el.off + step)); scroll.current?.scrollTo({ y: el.off, animated: false }); update(); }
    }, 16);
  };
  const end = () => {
    const c = st.current;
    stop();
    if (c.hover !== c.from) { const next = [...c.items]; const [m] = next.splice(c.from, 1); next.splice(c.hover, 0, m); onReorder(next); }
    dy.value = 0; setActive(null);
  };

  return (
    <ScrollView ref={scroll} onLayout={measure} scrollEnabled={active === null} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled" scrollEventThrottle={16}
      onScroll={e => { st.current.off = e.nativeEvent.contentOffset.y; }} onContentSizeChange={(_w, h) => { st.current.content = h; }} style={{ flex: 1 }} contentContainerStyle={{ paddingBottom: 24 }}>
      {header}
      <View style={{ height: items.length * H }}>
        {items.map((it, i) => {
          const id = keyOf(it);
          let shown = i;
          if (active !== null) {
            const from = st.current.from;
            if (id === active) shown = from;
            else if (i > from && i <= hover) shown = i - 1;
            else if (i < from && i >= hover) shown = i + 1;
          }
          return <Row key={id} id={id} shown={shown} H={H} isActive={id === active} dy={dy} begin={begin} end={end}
            move={(y: number) => { st.current.finger = y; update(); }}>
            {(grip: React.ReactNode) => renderItem(it, grip, id === active)}
          </Row>;
        })}
      </View>
      {footer}
    </ScrollView>
  );
}

function Row({ id, shown, H, isActive, dy, begin, end, move, children }: any) {
  const t = useTheme();
  const base = useSharedValue(shown * H);
  useEffect(() => { base.value = withTiming(shown * H, { duration: 160 }); }, [shown, H]);
  const lift = useSharedValue(0);
  useEffect(() => { lift.value = withTiming(isActive ? 1 : 0, { duration: 120 }); }, [isActive]);
  const style = useAnimatedStyle(() => ({
    position: 'absolute', left: 0, right: 0, height: H, zIndex: lift.value > 0.01 ? 10 : 0,
    transform: [{ translateY: isActive ? base.value + dy.value : base.value }, { scale: 1 + lift.value * 0.025 }],
    shadowOpacity: lift.value * 0.35, shadowRadius: 12, shadowColor: '#000', elevation: lift.value * 8,
  }));
  const cb = useRef({ begin, end, move }); cb.current = { begin, end, move };
  const pan = useRef(PanResponder.create({
    onStartShouldSetPanResponder: () => true,
    onMoveShouldSetPanResponder: () => true,
    onPanResponderTerminationRequest: () => false,
    onShouldBlockNativeResponder: () => true,
    onPanResponderGrant: e => cb.current.begin(id, e.nativeEvent.pageY),
    onPanResponderMove: e => cb.current.move(e.nativeEvent.pageY),
    onPanResponderRelease: () => cb.current.end(),
    onPanResponderTerminate: () => cb.current.end(),
  })).current;
  const grip = (
    <View {...pan.panHandlers} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }} style={{ width: 40, height: 44, alignItems: 'center', justifyContent: 'center' }} accessibilityLabel="Drag to reorder">
      <GripVertical size={20} color={isActive ? t.accent : t.dim} />
    </View>
  );
  return <Animated.View style={style}>{children(grip)}</Animated.View>;
}
