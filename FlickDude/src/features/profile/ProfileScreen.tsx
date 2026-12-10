// src/features/profile/ProfileScreen.tsx
// A deliberately small profile: a name and an avatar color.
import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { px, SAFE_X, SAFE_Y } from '../../theme/layout';
import { CONTENT_LEFT } from '../shell/metrics';
import { colors } from '../../theme/colors';
import { AVATAR_COLORS, initialOf, MAX_NAME_LENGTH, useProfile } from '../../stores/profile';

const SWATCH = px(72);

export function ProfileScreen() {
  const name = useProfile(s => s.name);
  const color = useProfile(s => s.color);
  const setName = useProfile(s => s.setName);
  const setColor = useProfile(s => s.setColor);

  // Edit locally; save when you finish typing (Enter) or leave the field.
  const [draft, setDraft] = useState(name);
  const [inputFocused, setInputFocused] = useState(false);
  const commit = () => {
    setName(draft);
    setDraft(useProfile.getState().name); // show what was actually saved (trimmed, or the default)
  };

  return (
    <View style={styles.screen} testID="profile-screen">
      <Text style={styles.heading}>Profile</Text>

      <View style={styles.top}>
        <View style={[styles.avatar, { backgroundColor: color }]}>
          <Text style={styles.avatarText}>{initialOf(draft || name)}</Text>
        </View>

        <View style={styles.fields}>
          <Text style={styles.label}>Name</Text>
          <TextInput
            testID="profile-name"
            value={draft}
            onChangeText={setDraft}
            onSubmitEditing={commit}
            onEndEditing={commit}
            maxLength={MAX_NAME_LENGTH}
            hasTVPreferredFocus
            onFocus={() => setInputFocused(true)}
            onBlur={() => {
              setInputFocused(false);
              commit();
            }}
            placeholder="Profile name"
            placeholderTextColor="#777777"
            style={[styles.input, inputFocused && styles.inputFocused]}
          />

          <Text style={[styles.label, styles.colorsLabel]}>Color</Text>
          <View style={styles.swatches}>
            {AVATAR_COLORS.map(c => (
              <Swatch key={c} color={c} selected={c === color} onPress={() => setColor(c)} />
            ))}
          </View>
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
  screen: { flex: 1, paddingTop: SAFE_Y, paddingLeft: CONTENT_LEFT, paddingRight: SAFE_X },
  heading: { color: colors.text, fontSize: px(48), fontWeight: '700', marginBottom: px(40) },
  top: { flexDirection: 'row', alignItems: 'flex-start' },
  avatar: {
    width: px(200),
    height: px(200),
    borderRadius: px(100),
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: px(64),
  },
  avatarText: { color: colors.onAccent, fontSize: px(96), fontWeight: '700' },
  fields: { flex: 1, maxWidth: px(800) },
  label: { color: colors.textDim, fontSize: px(26), marginBottom: px(10) },
  colorsLabel: { marginTop: px(40) },
  input: {
    color: colors.text,
    fontSize: px(36),
    paddingHorizontal: px(24),
    paddingVertical: px(16),
    borderRadius: px(10),
    borderWidth: px(3),
    borderColor: 'rgba(255,255,255,0.25)',
  },
  inputFocused: { borderColor: colors.text, backgroundColor: 'rgba(255,255,255,0.1)' },
  swatches: { flexDirection: 'row' },
  swatchWrap: { padding: px(8), borderRadius: px(16), borderWidth: px(3), borderColor: 'transparent', marginRight: px(12) },
  swatchFocused: { borderColor: colors.text },
  swatch: { width: SWATCH, height: SWATCH, borderRadius: SWATCH / 2, alignItems: 'center', justifyContent: 'center' },
  check: { width: px(24), height: px(24), borderRadius: px(12), backgroundColor: colors.onAccent },
});
