// src/features/settings/SettingsScreen.tsx
import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { px, SAFE_X, SAFE_Y } from '../../theme/layout';
import { CONTENT_LEFT } from '../shell/metrics';
import { colors } from '../../theme/colors';
import { useSettings } from '../../stores/settings';
import { APP_BUILD, APP_VERSION } from '../../version';

export function SettingsScreen() {
  const showNonFree = useSettings(s => s.showNonFree);
  const setShowNonFree = useSettings(s => s.setShowNonFree);
  const [focused, setFocused] = useState(false);

  return (
    <View style={styles.screen} testID="settings-screen">
      <Text style={styles.heading}>Settings</Text>

      <Pressable
        testID="setting-show-non-free"
        role="switch"
        aria-label="Show titles that aren't free"
        aria-checked={showNonFree}
        hasTVPreferredFocus
        onPress={() => setShowNonFree(!showNonFree)}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        style={[styles.row, focused && styles.rowFocused]}
      >
        <View style={styles.rowText}>
          <Text style={styles.rowTitle}>Show titles that aren't free</Text>
          <Text style={styles.rowHelp}>
            {showNonFree
              ? "Titles you can only watch on other services are shown, with where to watch them."
              : 'Only titles you can play right here are shown.'}
          </Text>
        </View>
        <View style={[styles.pill, showNonFree && styles.pillOn]}>
          <Text style={[styles.pillText, showNonFree && styles.pillTextOn]}>{showNonFree ? 'ON' : 'OFF'}</Text>
        </View>
      </Pressable>

      {/* Hugs the bottom margin. */}
      <Text style={styles.version} testID="app-version">
        Flick Dude  v{APP_VERSION} (build {APP_BUILD})
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, paddingTop: SAFE_Y, paddingLeft: CONTENT_LEFT, paddingRight: SAFE_X },
  version: { position: 'absolute', left: CONTENT_LEFT, bottom: SAFE_Y, color: colors.textDim, fontSize: px(24) },
  heading: { color: colors.text, fontSize: px(48), fontWeight: '700', marginBottom: px(40) },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    maxWidth: px(1100),
    padding: px(28),
    borderRadius: px(12),
    borderWidth: px(3),
    borderColor: 'rgba(255,255,255,0.18)',
  },
  rowFocused: { borderColor: colors.text, backgroundColor: 'rgba(255,255,255,0.1)' },
  rowText: { flex: 1, paddingRight: px(32) },
  rowTitle: { color: colors.text, fontSize: px(32), fontWeight: '600', marginBottom: px(6) },
  rowHelp: { color: colors.textDim, fontSize: px(24) },
  pill: {
    minWidth: px(110),
    paddingVertical: px(10),
    borderRadius: px(30),
    alignItems: 'center',
    backgroundColor: 'rgba(255,255,255,0.18)',
  },
  pillOn: { backgroundColor: colors.accent },
  pillText: { color: colors.text, fontSize: px(26), fontWeight: '700' },
  pillTextOn: { color: colors.onAccent },
});
