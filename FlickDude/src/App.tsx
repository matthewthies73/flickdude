// src/App.tsx
import React from 'react';
import { QueryClientProvider } from '@tanstack/react-query';
import {
  NavigationContainer,
  DarkTheme,
  type Theme,
} from '@amazon-devices/react-navigation__native';
import { enableFreeze, enableScreens } from '@amazon-devices/react-native-screens';
import { queryClient } from './lib/queryClient';
import { RootNavigator } from './navigation/RootNavigator';

// Module level: runs once, before the first render.
enableScreens();      // screens you've navigated away from use native screen containers
enableFreeze(true);   // Browse stops re-rendering while Details is on top (keeps its state)

// Start from the built-in dark theme so fonts and other fields stay valid,
// and override only what you need.
const navTheme: Theme = {
  ...DarkTheme,
  colors: {
    ...DarkTheme.colors,
    background: '#0b0b0f',
  },
};

// Final shape: QueryClientProvider > Bootstrap (splash) > NavigationContainer > screens
export const App = () => {
  return (
    <QueryClientProvider client={queryClient}>
      <NavigationContainer theme={navTheme}>
        <RootNavigator />
      </NavigationContainer>
    </QueryClientProvider>
  );
};