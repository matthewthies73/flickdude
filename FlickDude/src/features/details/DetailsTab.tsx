// src/features/details/DetailsTab.tsx
// One tab label in the row under the hero: "CAST & CREW", "OTHERS ALSO WATCHED".
// White underline = the active tab. Accent color = the focused tab.
import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, type View } from 'react-native';
import { px } from '../../theme/layout';
import { colors } from '../../theme/colors';

type Props = {
  label: string;
  active: boolean;
  onFocus: () => void;
  testID?: string;
  /** So the screen can move focus here (e.g. from the "Where to watch" button). */
  tabRef?: React.Ref<View> | undefined;
};

export function DetailsTab({ label, active, onFocus, testID, tabRef }: Props) {
  const [focused, setFocused] = useState(false);
  return (
    <Pressable
      ref={tabRef}
      testID={testID}
      accessibilityRole="tab"
      aria-label={label}
      onFocus={() => {
        setFocused(true);
        onFocus(); // focusing a tab also selects it, like Starz
      }}
      onBlur={() => setFocused(false)}
      onPress={onFocus}
      style={[styles.tab, active && styles.tabActive]}
    >
      <Text style={[styles.label, focused && styles.labelFocused]}>{label}</Text>
    </Pressable>
  );
}

export const TAB_HEIGHT = px(64);

const styles = StyleSheet.create({
  tab: {
    height: TAB_HEIGHT,
    justifyContent: 'center',
    marginRight: px(56),
    borderBottomWidth: px(4),
    borderBottomColor: 'transparent',
  },
  tabActive: {
    borderBottomColor: colors.text,
  },
  label: {
    color: colors.text,
    fontSize: px(26),
    fontWeight: '700',
    letterSpacing: px(1.5),
  },
  labelFocused: {
    color: colors.accent,
  },
});
