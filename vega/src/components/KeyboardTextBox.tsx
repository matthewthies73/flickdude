// src/components/KeyboardTextBox.tsx
// The box that shows what the on-screen keyboard has typed, with a blinking cursor so you
// can see where you are. (The text is drawn by us, not by a native text field.)
import React, { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { px } from '../theme/layout';
import { colors } from '../theme/colors';

const BLINK_MS = 530;

type Props = {
  value: string;
  placeholder: string;
  testID?: string;
};

export function KeyboardTextBox({ value, placeholder, testID }: Props) {
  const [on, setOn] = useState(true);
  useEffect(() => {
    const timer = setInterval(() => setOn(v => !v), BLINK_MS);
    return () => clearInterval(timer);
  }, []);
  // Typing should show the cursor at once, not wait for the next blink.
  useEffect(() => setOn(true), [value]);

  const empty = value === '';
  return (
    <View style={styles.box} testID={testID}>
      {/* Two sibling Texts around the cursor (nested <Text> is unreliable on Vega). */}
      {!empty && (
        <Text style={styles.text} numberOfLines={1}>
          {value}
        </Text>
      )}
      <View style={[styles.cursor, { opacity: on ? 1 : 0 }]} />
      {empty && (
        <Text style={[styles.text, styles.placeholder]} numberOfLines={1}>
          {placeholder}
        </Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  box: {
    height: px(80),
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: px(24),
    marginBottom: px(16),
    borderRadius: px(10),
    borderWidth: px(3),
    borderColor: 'rgba(255,255,255,0.3)',
  },
  text: { color: colors.text, fontSize: px(36), fontWeight: '600', flexShrink: 1 },
  placeholder: { color: '#777777', marginLeft: px(8) },
  cursor: { width: px(4), height: px(44), borderRadius: px(2), backgroundColor: colors.accent, marginLeft: px(2) },
});
