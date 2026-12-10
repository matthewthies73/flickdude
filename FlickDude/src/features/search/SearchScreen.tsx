// src/features/search/SearchScreen.tsx
// Placeholder: the menu entry exists; search itself is the next piece of work.
import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { px, SAFE_X, SAFE_Y } from '../../theme/layout';
import { CONTENT_LEFT } from '../shell/metrics';
import { colors } from '../../theme/colors';

export function SearchScreen() {
  return (
    <View style={styles.screen} testID="search-screen">
      <Text style={styles.heading}>Search</Text>
      <Text style={styles.note}>Search is coming soon.</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, paddingTop: SAFE_Y, paddingLeft: CONTENT_LEFT, paddingRight: SAFE_X },
  heading: { color: colors.text, fontSize: px(48), fontWeight: '700', marginBottom: px(24) },
  note: { color: colors.textDim, fontSize: px(30) },
});
