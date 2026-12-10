// src/features/search/SearchScreen.tsx
// Placeholder: the menu entry exists; search itself is the next piece of work.
import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { px, SAFE_X, SAFE_Y } from '../../theme/layout';
import { CONTENT_LEFT } from '../shell/metrics';
import { colors } from '../../theme/colors';
import { FocusableButton } from '../../components/FocusableButton';

export function SearchScreen() {
  return (
    <View style={styles.screen} testID="search-screen">
      <Text style={styles.heading}>Search</Text>
      <Text style={styles.note}>Search is coming soon.</Text>
      {/* TEMPORARY: gives this screen something focusable, so focus leaves the menu (which
          then closes) and Back behaves. Replace with the search box and results. */}
      <View style={styles.temp}>
        <FocusableButton label="Search is on its way" testID="search-temp" hasTVPreferredFocus onPress={() => {}} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, paddingTop: SAFE_Y, paddingLeft: CONTENT_LEFT, paddingRight: SAFE_X },
  heading: { color: colors.text, fontSize: px(48), fontWeight: '700', marginBottom: px(24) },
  temp: { marginTop: px(40), alignSelf: 'flex-start' },
  note: { color: colors.textDim, fontSize: px(30) },
});
