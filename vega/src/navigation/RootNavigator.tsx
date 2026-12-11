// src/navigation/RootNavigator.tsx
import React from 'react';
import { createStackNavigator } from '@amazon-devices/react-navigation__stack';
import type { RootStackParamList } from './types';
import { MainScreen } from '../features/shell/MainScreen';
import { DetailsScreen } from '../features/details/DetailsScreen';
import { PlayerScreen } from '../features/player/PlayerScreen';

// Created once at module level, typed with the param list from step 2.
const Stack = createStackNavigator<RootStackParamList>();

export function RootNavigator() {
  return (
    <Stack.Navigator
      initialRouteName="Browse"
      screenOptions={{
        headerShown: false, // TV apps draw their own headers
        cardStyle: { backgroundColor: '#0b0b0f' }, // no white flash between screens
      }}
    >
      <Stack.Screen name="Browse" component={MainScreen} />
      <Stack.Screen
        name="Details"
        component={DetailsScreen}
        // Details -> Details (Others also watched, and Back from it): swap instantly. The
        // default cross-fade lets the page you are leaving show through, so its cards flash.
        options={({ route, navigation }) => {
          const { routes } = navigation.getState();
          const i = routes.findIndex(r => r.key === route.key);
          return i > 0 && routes[i - 1]?.name === 'Details' ? { animation: 'none' } : {};
        }}
      />
      <Stack.Screen name="Player" component={PlayerScreen} />
    </Stack.Navigator>
  );
}