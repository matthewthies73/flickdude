// src/components/OnScreenKeyboard.tsx
// A letter grid you move around with the D-pad. (Vega's own text field can't be relied on,
// and a TV has no keyboard, so every text entry in the app uses this.)
import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { px } from '../theme/layout';
import { colors } from '../theme/colors';

const KEYS = 'abcdefghijklmnopqrstuvwxyz0123456789'.split('');
const COLUMNS = 6;
const KEY = px(84);
const GAP = px(10);
/** Width of the keyboard, so screens can lay out around it. */
export const KEYBOARD_WIDTH = COLUMNS * KEY + (COLUMNS - 1) * GAP;

type Props = {
  onChar: (char: string) => void;
  onSpace: () => void;
  onBackspace: () => void;
  onClear: () => void;
  /** An extra wide button under the keys (Search uses it for "Ask Flick Dude"). */
  extra?: { label: string; onPress: () => void } | undefined;
  /** First key takes focus when the keyboard appears. */
  preferFocus?: boolean;
};

export function OnScreenKeyboard({ onChar, onSpace, onBackspace, onClear, extra, preferFocus }: Props) {
  const rows: string[][] = [];
  for (let i = 0; i < KEYS.length; i += COLUMNS) rows.push(KEYS.slice(i, i + COLUMNS));
  const wide = (KEYBOARD_WIDTH - 2 * GAP) / 3;

  return (
    <View style={styles.wrap} testID="keyboard">
      {rows.map((row, r) => (
        <View key={r} style={styles.row}>
          {row.map((k, c) => (
            <Key key={k} label={k} onPress={() => onChar(k)} width={KEY} preferFocus={preferFocus && r === 0 && c === 0} testID={`key-${k}`} />
          ))}
        </View>
      ))}
      <View style={styles.row}>
        <Key label="SPACE" onPress={onSpace} width={wide} testID="key-space" />
        <Key label="DELETE" onPress={onBackspace} width={wide} testID="key-delete" />
        <Key label="CLEAR" onPress={onClear} width={wide} testID="key-clear" />
      </View>
      {extra && (
        <View style={styles.row}>
          <Key label={extra.label} onPress={extra.onPress} width={KEYBOARD_WIDTH} accent testID="key-extra" />
        </View>
      )}
    </View>
  );
}

function Key({ label, onPress, width, accent, preferFocus, testID }: {
  label: string;
  onPress: () => void;
  width: number;
  accent?: boolean;
  preferFocus?: boolean | undefined;
  testID: string;
}) {
  const [focused, setFocused] = useState(false);
  return (
    <Pressable
      testID={testID}
      role="button"
      aria-label={label}
      hasTVPreferredFocus={preferFocus ?? false}
      onPress={onPress}
      onFocus={() => setFocused(true)}
      onBlur={() => setFocused(false)}
      style={[styles.key, { width }, accent && styles.keyAccent, focused && styles.keyFocused]}
    >
      <Text style={[styles.label, accent && styles.labelAccent, focused && styles.labelFocused]} numberOfLines={1}>
        {label}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  wrap: { width: KEYBOARD_WIDTH },
  row: { flexDirection: 'row', marginBottom: GAP, gap: GAP },
  key: {
    height: KEY,
    borderRadius: px(10),
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255,255,255,0.12)',
    borderWidth: px(3),
    borderColor: 'transparent',
  },
  keyAccent: { backgroundColor: colors.accent },
  keyFocused: { backgroundColor: colors.text, borderColor: colors.text },
  label: { color: colors.text, fontSize: px(30), fontWeight: '700' },
  labelAccent: { color: colors.onAccent },
  labelFocused: { color: colors.onAccent },
});
