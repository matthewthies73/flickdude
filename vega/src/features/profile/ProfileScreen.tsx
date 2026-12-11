// src/features/profile/ProfileScreen.tsx
// A deliberately small profile: a name (typed on the on-screen keyboard) and an avatar color.
import React, { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { KeyboardTextBox } from '../../components/KeyboardTextBox';
import { KEYBOARD_WIDTH, OnScreenKeyboard } from '../../components/OnScreenKeyboard';
import { px, SAFE_X, SAFE_Y } from '../../theme/layout';
import { colors } from '../../theme/colors';
import { CONTENT_LEFT } from '../shell/metrics';
import { useDebounced } from '../../hooks/useDebounced';
import { AVATAR_COLORS, initialOf, MAX_NAME_LENGTH, useProfile } from '../../stores/profile';

const SWATCH = px(72);
const SAVE_AFTER_MS = 500;

// The keyboard types lowercase; names read better capitalized. Each word's first letter
// goes up, so "tom cat" is saved as "Tom Cat".
const titleCase = (s: string) => s.replace(/(^|\s)([a-z])/g, (_m, space: string, ch: string) => space + ch.toUpperCase());

export function ProfileScreen() {
  const savedName = useProfile(s => s.name);
  const color = useProfile(s => s.color);
  const setName = useProfile(s => s.setName);
  const setColor = useProfile(s => s.setColor);

  // Edit a local draft; it is saved a moment after you stop typing, and the store trims
  // it (and falls back to the default name if it is empty).
  const [draft, setDraft] = useState(savedName);
  const settled = useDebounced(draft, SAVE_AFTER_MS);
  useEffect(() => {
    if (settled !== savedName) setName(settled);
    // Only react to the draft settling, not to the store changing underneath.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [settled]);

  const shown = titleCase(draft);
  const edit = (fn: (s: string) => string) => setDraft(prev => titleCase(fn(prev)).slice(0, MAX_NAME_LENGTH));

  return (
    <View style={styles.screen} testID="profile-screen">
      <View style={styles.left}>
        <Text style={styles.label}>Name</Text>
        <KeyboardTextBox value={shown} placeholder="Profile name" testID="profile-name" />
        <OnScreenKeyboard
          preferFocus
          onChar={c => edit(s => s + c)}
          onSpace={() => edit(s => (s.endsWith(' ') || s === '' ? s : s + ' '))}
          onBackspace={() => edit(s => s.slice(0, -1))}
          onClear={() => edit(() => '')}
        />
      </View>

      <View style={styles.right}>
        <View style={[styles.avatar, { backgroundColor: color }]}>
          <Text style={styles.avatarText}>{initialOf(shown || savedName)}</Text>
        </View>
        <Text style={[styles.label, styles.colorsLabel]}>Color</Text>
        <View style={styles.swatches}>
          {AVATAR_COLORS.map(c => (
            <Swatch key={c} color={c} selected={c === color} onPress={() => setColor(c)} />
          ))}
        </View>
      </View>
    </View>
  );
}

function Swatch({ color, selected, onPress }: { color: string; selected: boolean; onPress: () => void }) {
  const [focused, setFocused] = useState(false);
  return (
    <Pressable
      testID={`profile-color-${color}`}
      role="button"
      aria-label={`Avatar color ${color}`}
      onPress={onPress}
      onFocus={() => setFocused(true)}
      onBlur={() => setFocused(false)}
      style={[styles.swatchWrap, focused && styles.swatchFocused]}
    >
      <View style={[styles.swatch, { backgroundColor: color }]}>{selected && <View style={styles.check} />}</View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, flexDirection: 'row', paddingTop: SAFE_Y, paddingLeft: CONTENT_LEFT, paddingRight: SAFE_X },
  left: { width: KEYBOARD_WIDTH, marginRight: px(96) },
  label: { color: colors.textDim, fontSize: px(26), marginBottom: px(10) },
  right: { flex: 1, alignItems: 'flex-start', paddingTop: px(40) },
  avatar: {
    width: px(200),
    height: px(200),
    borderRadius: px(100),
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: { color: colors.onAccent, fontSize: px(96), fontWeight: '700' },
  colorsLabel: { marginTop: px(48) },
  swatches: { flexDirection: 'row' },
  swatchWrap: { padding: px(8), borderRadius: px(16), borderWidth: px(3), borderColor: 'transparent', marginRight: px(12) },
  swatchFocused: { borderColor: colors.text },
  swatch: { width: SWATCH, height: SWATCH, borderRadius: SWATCH / 2, alignItems: 'center', justifyContent: 'center' },
  check: { width: px(24), height: px(24), borderRadius: px(12), backgroundColor: colors.onAccent },
});
