// src/features/shell/ExitDialog.tsx
// "Are you sure?" shown when Back is pressed with the menu already open. Drawn in the
// normal view tree (not a native Modal) and traps focus, so the D-pad can't wander behind it.
import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { TVFocusGuideView } from '@amazon-devices/react-native-kepler';
import { FocusableButton } from '../../components/FocusableButton';
import { px } from '../../theme/layout';
import { colors } from '../../theme/colors';

type Props = { onExit: () => void; onStay: () => void };

export function ExitDialog({ onExit, onStay }: Props) {
  return (
    <View style={styles.backdrop} testID="exit-dialog">
      <TVFocusGuideView autoFocus trapFocusUp trapFocusDown trapFocusLeft trapFocusRight style={styles.box}>
        <Text style={styles.title}>Exit Flick Dude?</Text>
        <Text style={styles.message}>Are you sure you want to stop streaming?</Text>
        <View style={styles.buttons}>
          {/* "Stay" has focus first, so a quick double Back-and-select can't exit by accident. */}
          <FocusableButton label="Stay" variant="primary" testID="exit-stay" hasTVPreferredFocus onPress={onStay} />
          <View style={styles.gap} />
          <FocusableButton label="Exit" testID="exit-confirm" onPress={onExit} />
        </View>
      </TVFocusGuideView>
    </View>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(0,0,0,0.75)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  box: {
    width: px(900),
    padding: px(56),
    borderRadius: px(16),
    backgroundColor: '#15171c',
    alignItems: 'center',
  },
  title: { color: colors.text, fontSize: px(48), fontWeight: '700', marginBottom: px(16) },
  message: { color: colors.textDim, fontSize: px(30), marginBottom: px(48) },
  buttons: { flexDirection: 'row', alignItems: 'center' },
  gap: { width: px(32) },
});
