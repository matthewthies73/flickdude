// src/features/details/DetailsScreen.tsx
import React from 'react';
import { Text, View } from 'react-native';
import type { DetailsScreenProps } from '../../navigation/types';

export function DetailsScreen({ route }: DetailsScreenProps) {
  return (
    <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center' }}>
      <Text style={{ color: '#fff', fontSize: 40 }}>{route.params.title}</Text>
    </View>
  );
}