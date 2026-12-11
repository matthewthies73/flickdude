// src/features/shell/SideMenu.tsx
// The left menu. Collapsed it is a slim rail of icons; when any item has focus it opens
// over the content to show labels (like Starz). Selecting an item switches section.
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Image, Pressable, StyleSheet, Text, View, type ImageSourcePropType } from 'react-native';
import { TVFocusGuideView } from '@amazon-devices/react-native-kepler';
import { px, SAFE_Y } from '../../theme/layout';
import { colors } from '../../theme/colors';
import { initialOf, useProfile } from '../../stores/profile';
import { BAR_WIDTH, ICON_COLUMN, OPEN_WIDTH, RAIL_WIDTH, ROW_MARGIN } from './metrics';
import { MENU_BOTTOM, MENU_MAIN, type MenuEntry, type SectionId } from './sections';

export { RAIL_WIDTH };

const ICON = px(36);
const ROW_HEIGHT = px(68);
const AVATAR = px(40);
// How long "nothing in the menu has focus" must last before it closes. Moving between
// items blurs one and focuses the next within a moment; this keeps it from flickering.
const CLOSE_DELAY_MS = 30;

const ICONS: Record<MenuEntry['id'], ImageSourcePropType> = {
  search: require('../../../assets/image/menu/search.png'),
  home: require('../../../assets/image/menu/home.png'),
  mylist: require('../../../assets/image/menu/list.png'),
  settings: require('../../../assets/image/menu/settings.png'),
};

/** What the screen can ask of the menu (used by the Back key). */
export type MenuControl = {
  /** Put focus on the item for the current section. */
  focusActive: () => void;
  /** Does any menu item have focus right now? */
  hasFocus: () => boolean;
};

type Props = {
  section: SectionId;
  onSelect: (section: SectionId) => void;
  controlRef?: { current: MenuControl | null };
};

export function SideMenu({ section, onSelect, controlRef }: Props) {
  const [open, setOpen] = useState(false);
  const rowRefs = useRef(new Map<SectionId, View>());
  const hasFocusRef = useRef(false);
  // The row for the current section: where focus is sent when you move into the menu.
  const [activeNode, setActiveNode] = useState<View | null>(null);
  const sectionRef = useRef(section);
  sectionRef.current = section;
  const setRowRef = useCallback(
    (id: SectionId) => (node: View | null) => {
      if (node) rowRefs.current.set(id, node);
      else rowRefs.current.delete(id);
    },
    [],
  );
  useEffect(() => {
    setActiveNode(rowRefs.current.get(section) ?? null);
  }, [section]);
  useEffect(() => {
    if (!controlRef) return;
    controlRef.current = {
      focusActive: () => rowRefs.current.get(sectionRef.current)?.focus(),
      hasFocus: () => hasFocusRef.current,
    };
    return () => {
      controlRef.current = null;
    };
  }, [controlRef]);
  const closeTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => {
    if (closeTimer.current) clearTimeout(closeTimer.current);
  }, []);

  const handleFocus = useCallback(() => {
    hasFocusRef.current = true;
    if (closeTimer.current) clearTimeout(closeTimer.current);
    setOpen(true);
  }, []);
  const handleBlur = useCallback(() => {
    hasFocusRef.current = false;
    if (closeTimer.current) clearTimeout(closeTimer.current);
    closeTimer.current = setTimeout(() => setOpen(false), CLOSE_DELAY_MS);
  }, []);

  // Choosing a section closes the menu right away. (Sections with nothing focusable, such
  // as an empty My List or the Search placeholder, never pull focus out of the menu, so
  // waiting for a blur would leave it open.)
  const handleSelect = useCallback(
    (id: SectionId) => {
      if (closeTimer.current) clearTimeout(closeTimer.current);
      setOpen(false);
      onSelect(id);
    },
    [onSelect],
  );

  const profileName = useProfile(s => s.name);
  const profileColor = useProfile(s => s.color);

  return (
    // destinations: moving in from the content always lands on the current section's item,
    // not on whichever item is geometrically nearest (Settings for the lower lanes) or the
    // first one (Profile, on a fresh launch when nothing in the menu has had focus yet).
    // The outer View owns the size and position (a plain View always honors them); the
    // focus guide just fills it.
    <View style={[styles.menu, { width: open ? OPEN_WIDTH : RAIL_WIDTH }]} testID="side-menu">
      <TVFocusGuideView autoFocus trapFocusUp trapFocusDown destinations={activeNode ? [activeNode] : []} style={styles.guide}>
        <MenuRow
          rowRef={setRowRef('profile')}
          label={profileName}
          open={open}
          active={section === 'profile'}
          testID="menu-profile"
          onFocus={handleFocus}
          onBlur={handleBlur}
          onPress={() => handleSelect('profile')}
          leading={
            <View style={[styles.avatar, { backgroundColor: profileColor }]}>
              <Text style={styles.avatarText}>{initialOf(profileName)}</Text>
            </View>
          }
        />

        <View style={styles.spacer} />
        {MENU_MAIN.map(entry => (
          <EntryRow key={entry.id} entry={entry} rowRef={setRowRef(entry.id)} open={open} section={section} onSelect={handleSelect} onFocus={handleFocus} onBlur={handleBlur} />
        ))}

        <View style={styles.fill} />
        {MENU_BOTTOM.map(entry => (
          <EntryRow key={entry.id} entry={entry} rowRef={setRowRef(entry.id)} open={open} section={section} onSelect={handleSelect} onFocus={handleFocus} onBlur={handleBlur} />
        ))}
      </TVFocusGuideView>
    </View>
  );
}

type EntryRowProps = {
  entry: MenuEntry;
  rowRef: (node: View | null) => void;
  open: boolean;
  section: SectionId;
  onSelect: (section: SectionId) => void;
  onFocus: () => void;
  onBlur: () => void;
};

function EntryRow({ entry, rowRef, open, section, onSelect, onFocus, onBlur }: EntryRowProps) {
  const active = section === entry.id;
  return (
    <MenuRow
      rowRef={rowRef}
      label={entry.label}
      open={open}
      active={active}
      testID={`menu-${entry.id}`}
      onFocus={onFocus}
      onBlur={onBlur}
      onPress={() => onSelect(entry.id)}
      leading={<MenuIcon source={ICONS[entry.id]} active={active} />}
    />
  );
}

// The icon is a white PNG; tintColor recolors it. (Active = accent, focused = white.)
function MenuIcon({ source, active }: { source: ImageSourcePropType; active: boolean }) {
  return <Image aria-label="TODO" source={source} style={[styles.icon, { tintColor: active ? colors.accent : colors.textDim }]} />;
}

type RowProps = {
  rowRef: (node: View | null) => void;
  label: string;
  open: boolean;
  active: boolean;
  testID: string;
  leading: React.ReactNode;
  onFocus: () => void;
  onBlur: () => void;
  onPress: () => void;
};

function MenuRow({ rowRef, label, open, active, testID, leading, onFocus, onBlur, onPress }: RowProps) {
  const [focused, setFocused] = useState(false);
  return (
    <Pressable accessibilityHint="TODO"
      ref={rowRef}
      testID={testID}
      role="button"
      aria-label={label}
      onPress={onPress}
      onFocus={() => {
        setFocused(true);
        onFocus();
      }}
      onBlur={() => {
        setFocused(false);
        onBlur();
      }}
      style={[styles.row, focused && styles.rowFocused]}
    >
      <View style={[styles.activeBar, active && styles.activeBarOn]} />
      <View style={styles.leading}>{leading}</View>
      {open && (
        <Text style={[styles.label, (focused || active) && styles.labelOn]} numberOfLines={1}>
          {label}
        </Text>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  // Floats over the content so opening it doesn't reflow the lanes.
  menu: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    left: 0,
    // Opaque, so the posters under the open menu don't ghost through.
    backgroundColor: colors.background,
  },
  guide: { flex: 1, paddingTop: SAFE_Y, paddingBottom: SAFE_Y },
  spacer: { height: px(72) },
  fill: { flex: 1 },
  row: {
    height: ROW_HEIGHT,
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: px(8),
    marginRight: ROW_MARGIN,
  },
  rowFocused: { backgroundColor: 'rgba(255,255,255,0.14)' },
  activeBar: { width: BAR_WIDTH, height: px(32), borderRadius: px(2), backgroundColor: 'transparent', flexShrink: 0 },
  activeBarOn: { backgroundColor: colors.accent },
  // The icon column is centered in the collapsed rail.
  leading: {
    width: ICON_COLUMN,
    flexShrink: 0, // never squeezed by a long label
    alignItems: 'center',
    justifyContent: 'center',
  },
  icon: { width: ICON, height: ICON },
  avatar: {
    width: AVATAR,
    height: AVATAR,
    borderRadius: AVATAR / 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: { color: colors.onAccent, fontSize: px(22), fontWeight: '700' },
  label: { color: colors.textDim, fontSize: px(30), fontWeight: '600', flex: 1, marginLeft: px(8) },
  labelOn: { color: colors.text },
});
