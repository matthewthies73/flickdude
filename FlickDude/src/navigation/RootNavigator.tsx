// src/navigation/RootNavigator.tsx
import React from 'react';
import { createStackNavigator } from '@amazon-devices/react-navigation__stack';
import type { RootStackParamList } from './types';
import { BrowseScreen } from '../features/browse/BrowseScreen';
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
      <Stack.Screen name="Browse" component={BrowseScreen} />
      <Stack.Screen name="Details" component={DetailsScreen} />
      <Stack.Screen name="Player" component={PlayerScreen} />
    </Stack.Navigator>
  );
}