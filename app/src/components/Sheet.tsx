import React from 'react';
import { Modal, Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { PaperTheme, useStyles, type Theme } from '../theme';
import { Edge } from '../ui';

/** A bill that slides up from the bottom edge: paper, torn top edge, ink colours inside. `tall` fills most of the screen; a number is the fraction of the screen height to use (e.g. 0.76), which keeps the top of the sheet within thumb reach. */
export function Sheet({ visible, onClose, children, tall }: { visible: boolean; onClose: () => void; children: React.ReactNode; tall?: boolean | number }) {
  const s = useStyles(mk);
  const insets = useSafeAreaInsets();
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose} statusBarTranslucent navigationBarTranslucent>
      <Pressable style={s.backdrop} onPress={onClose} accessibilityRole="button" accessibilityLabel="Close" />
      <PaperTheme>
        <View style={[s.wrap, tall ? { height: `${Math.round(Math.min(0.92, typeof tall === 'number' ? tall : 0.92) * 100)}%` } : { maxHeight: '92%' }]}>
          <Edge top />
          <View style={[s.sheet, tall ? { flex: 1 } : { flexShrink: 1 }, { paddingBottom: 12 + insets.bottom }]}>{children}</View>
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
