// src/App.tsx
import React from 'react';
import { StyleSheet, View } from 'react-native';
import { QueryClientProvider } from '@tanstack/react-query';
import { queryClient } from './lib/queryClient';
import { BrowseScreen } from './features/browse/BrowseScreen';

// The final shape will be:
//   QueryClientProvider > Bootstrap (splash) > NavigationContainer > screens
// For now BrowseScreen is the only screen, rendered directly.
export const App = () => {
  return (
    <QueryClientProvider client={queryClient}>
      <View style={styles.root}>
        <BrowseScreen />
      </View>
    </QueryClientProvider>
  );
};

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: '#0b0b0f',
  },
});
