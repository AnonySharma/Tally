import React, { useEffect, useState } from 'react';
import { Keyboard, Modal, Platform, Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { PaperTheme, useStyles, type Theme } from '../theme';
import { Edge } from '../ui';

/** A bill that slides up from the bottom edge: paper, torn top edge, ink colours inside. `tall` fills most of the screen; a number is the fraction of the screen height to use (e.g. 0.76), which keeps the top of the sheet within thumb reach. */
export function Sheet({ visible, onClose, onBack, children, tall }: { visible: boolean; onClose: () => void; /** Hardware Back: step back inside the sheet. Defaults to closing it. */ onBack?: () => void; children: React.ReactNode; tall?: boolean | number }) {
  const s = useStyles(mk);
  const insets = useSafeAreaInsets();
  const { height: screenH } = useWindowDimensions();
  // A Modal doesn't resize for the keyboard, so lift the sheet above it (and shorten it if it would no longer fit).
  const [kb, setKb] = useState(0);
  useEffect(() => {
    if (!visible) { setKb(0); return; }
    const show = Keyboard.addListener(Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow', e => setKb(e.endCoordinates.height));
    const hide = Keyboard.addListener(Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide', () => setKb(0));
    return () => { show.remove(); hide.remove(); };
  }, [visible]);
  const room = screenH - kb - insets.top - 8;
  const cap = (h: number) => (kb ? Math.min(h, room) : h);
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onBack ?? onClose} statusBarTranslucent navigationBarTranslucent>
      <Pressable style={s.backdrop} onPress={onClose} accessibilityRole="button" accessibilityLabel="Close" />
      <PaperTheme>
        <View style={[s.wrap, { marginBottom: kb }, tall ? { height: cap(screenH * Math.min(0.92, typeof tall === 'number' ? tall : 0.92)) } : { maxHeight: cap(screenH * 0.92) }]}>
          <Edge top />
          <View style={[s.sheet, tall ? { flex: 1 } : { flexShrink: 1 }, { paddingBottom: kb ? 12 : 12 + insets.bottom }]}>{children}</View>
        </View>
      </PaperTheme>
    </Modal>
  );
}

const mk = (t: Theme) => StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: t.scrim },
  wrap: { width: '100%' },
  sheet: { backgroundColor: t.paper, paddingHorizontal: 18, paddingTop: 10 },
});
