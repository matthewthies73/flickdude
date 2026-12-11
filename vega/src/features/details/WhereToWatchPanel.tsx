// src/features/details/WhereToWatchPanel.tsx
// Where a non-free title can be watched, grouped: with a subscription, free, rent, buy.
// Informational only: Vega can't open other streaming apps for us, so these tiles
// aren't focusable.
import React from 'react';
import { Image, StyleSheet, Text, View } from 'react-native';
import type { Provider, Providers } from '../../types/tmdb';
import { logoUrlForProvider } from '../../utils/imageUrl';
import { px } from '../../theme/layout';
import { colors } from '../../theme/colors';

const TILE = px(96);

function Tile({ provider }: { provider: Provider }) {
  const uri = logoUrlForProvider(provider.logoPath);
  return (
    <View style={styles.item} testID={`provider-${provider.id}`}>
      {uri ? (
        <Image aria-label={provider.name} source={{ uri }} style={styles.logo} resizeMode="cover" />
      ) : (
        <View style={[styles.logo, styles.logoFallback]}>
          <Text style={styles.logoFallbackText} numberOfLines={2}>
            {provider.name}
          </Text>
        </View>
      )}
      <Text style={styles.name} numberOfLines={2}>
        {provider.name}
      </Text>
    </View>
  );
}

function Group({ heading, providers }: { heading: string; providers: Provider[] }) {
  if (providers.length === 0) return null;
  return (
    <View style={styles.group}>
      <Text style={styles.heading}>{heading}</Text>
      <View style={styles.row}>
        {providers.map(p => (
          <Tile key={p.id} provider={p} />
        ))}
      </View>
    </View>
  );
}

export function WhereToWatchPanel({ providers }: { providers: Providers }) {
  const any =
    providers.stream.length + providers.free.length + providers.rent.length + providers.buy.length > 0;

  return (
    <View style={styles.panel} testID="details-where-to-watch">
      {any ? (
        <>
          <Group heading="Stream" providers={providers.stream} />
          <Group heading="Free" providers={providers.free} />
          <Group heading="Rent" providers={providers.rent} />
          <Group heading="Buy" providers={providers.buy} />
        </>
      ) : (
        <Text style={styles.empty}>We couldn't find this title on a US streaming service right now.</Text>
      )}
      {/* TMDB's terms require crediting JustWatch for this data. */}
      <Text style={styles.credit}>Streaming availability by JustWatch</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  panel: {
    gap: px(28),
  },
  group: {
    gap: px(12),
  },
  heading: {
    color: colors.textDim,
    fontSize: px(22),
    fontWeight: '600',
  },
  row: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: px(24),
  },
  item: {
    width: px(140),
    alignItems: 'center',
    gap: px(8),
  },
  logo: {
    width: TILE,
    height: TILE,
    borderRadius: px(16),
    backgroundColor: '#1a1a22',
  },
  logoFallback: {
    alignItems: 'center',
    justifyContent: 'center',
    padding: px(8),
  },
  logoFallbackText: {
    color: colors.text,
    fontSize: px(16),
    textAlign: 'center',
  },
  name: {
    color: colors.text,
    fontSize: px(20),
    textAlign: 'center',
  },
  empty: {
    color: colors.textDim,
    fontSize: px(26),
  },
  credit: {
    color: colors.textDim,
    fontSize: px(18),
  },
});
