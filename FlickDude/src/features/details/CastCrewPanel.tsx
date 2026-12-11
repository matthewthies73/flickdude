// src/features/details/CastCrewPanel.tsx
// "Directed By" (or "Created By" for TV), "Written By", then the cast in three columns.
import React, { useContext, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import type { TitleDetails } from '../../types/tmdb';
import { px } from '../../theme/layout';
import { colors } from '../../theme/colors';
import { PanelFocusContext } from './panelFocus';

// A name that can take focus. Nothing happens on press yet (people pages come later).
function NameItem({ name, testID, width }: { name: string; testID: string; width?: number }) {
  const [focused, setFocused] = useState(false);
  const focusable = useContext(PanelFocusContext);
  return (
    <Pressable
      focusable={focusable}
      testID={testID}
      accessibilityRole="button"
      aria-label={name}
      onFocus={() => setFocused(true)}
      onBlur={() => setFocused(false)}
      onPress={() => console.log('Person pressed:', name)}
      style={[styles.item, width !== undefined && { width }]}
    >
      <Text style={[styles.name, focused && styles.nameFocused]} numberOfLines={1}>
        {name}
      </Text>
    </Pressable>
  );
}

function CrewColumn({ heading, names, prefix }: { heading: string; names: string[]; prefix: string }) {
  if (names.length === 0) return null;
  return (
    <View style={styles.crewColumn}>
      <Text style={styles.heading}>{heading}</Text>
      {names.map(n => (
        <NameItem key={n} name={n} testID={`${prefix}-${n}`} />
      ))}
    </View>
  );
}

export function CastCrewPanel({ details }: { details: TitleDetails }) {
  const isTv = details.mediaType === 'tv';
  return (
    <View style={styles.panel} testID="details-cast-crew">
      <View style={styles.crewRow}>
        <CrewColumn
          heading={isTv ? 'Created By' : 'Directed By'}
          names={isTv ? details.creators : details.directors}
          prefix="crew"
        />
        <CrewColumn heading="Written By" names={details.writers} prefix="writer" />
      </View>

      {details.cast.length > 0 && (
        <View>
          <Text style={styles.heading}>Cast</Text>
          <View style={styles.castGrid}>
            {details.cast.map((c, i) => (
              <NameItem key={`${c.name}-${i}`} name={c.name} testID={`cast-${i}`} width={CAST_COLUMN_WIDTH} />
            ))}
          </View>
        </View>
      )}
    </View>
  );
}

const CAST_COLUMN_WIDTH = px(520);

const styles = StyleSheet.create({
  panel: {
    gap: px(36),
  },
  crewRow: {
    flexDirection: 'row',
    gap: px(120),
  },
  crewColumn: {
    minWidth: px(360),
  },
  heading: {
    color: colors.textDim,
    fontSize: px(22),
    fontWeight: '600',
    marginBottom: px(10),
  },
  castGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  item: {
    paddingVertical: px(8),
  },
  name: {
    color: colors.text,
    fontSize: px(28),
  },
  nameFocused: {
    color: colors.accent,
    fontWeight: '700',
  },
});
