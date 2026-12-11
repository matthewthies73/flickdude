// src/features/shell/MainScreen.tsx
// The app's home base: the side menu on the left and one section's content beside it.
// Details and Player open on top of this screen, so the section you were in (and the
// card you had focused) is waiting when you come back.
import React, { useCallback, useRef, useState } from 'react';
import { BackHandler, StyleSheet, View } from 'react-native';
import { TVFocusGuideView } from '@amazon-devices/react-native-kepler';
import { useFocusEffect } from '@amazon-devices/react-navigation__native';
import type { BrowseScreenProps } from '../../navigation/types';
import { colors } from '../../theme/colors';
import { BrowseScreen } from '../browse/BrowseScreen';
import { MyListScreen } from '../mylist/MyListScreen';
import { ProfileScreen } from '../profile/ProfileScreen';
import { SearchScreen } from '../search/SearchScreen';
import { SettingsScreen } from '../settings/SettingsScreen';
import type { SectionId } from './sections';
import { ExitDialog } from './ExitDialog';
import { RAIL_WIDTH, SideMenu, type MenuControl } from './SideMenu';

export function MainScreen(props: BrowseScreenProps) {
  const [section, setSection] = useState<SectionId>('home');

  // Back key: from the content it opens the menu (focus goes to the current section's
  // item); with the menu already open it asks whether to exit; Back on that question
  // dismisses it.
  const menuRef = useRef<MenuControl | null>(null);
  const [confirmExit, setConfirmExit] = useState(false);
  const confirmRef = useRef(false);
  const showConfirm = useCallback((value: boolean) => {
    confirmRef.current = value;
    setConfirmExit(value);
  }, []);

  useFocusEffect(
    useCallback(() => {
      const sub = BackHandler.addEventListener('hardwareBackPress', () => {
        if (confirmRef.current) {
          showConfirm(false);
          menuRef.current?.focusActive();
        } else if (menuRef.current?.hasFocus()) {
          showConfirm(true);
        } else {
          menuRef.current?.focusActive();
        }
        return true;
      });
      return () => sub.remove();
    }, [showConfirm]),
  );

  return (
    <View style={styles.screen} testID="main-screen">
      {/* key: switching sections starts the new one fresh, so its first item takes focus. */}
      {/* trapFocusUp/Down: Up from the top item (or Down from the bottom one) must not
          jump into the menu; Left is the only way there. */}
      <TVFocusGuideView trapFocusUp trapFocusDown style={styles.content} key={section}>
        {section === 'home' && <BrowseScreen {...props} />}
        {section === 'mylist' && <MyListScreen navigation={props.navigation} />}
        {section === 'search' && <SearchScreen navigation={props.navigation} />}
        {section === 'settings' && <SettingsScreen />}
        {section === 'profile' && <ProfileScreen />}
      </TVFocusGuideView>
      <SideMenu section={section} onSelect={setSection} controlRef={menuRef} />
      {confirmExit && (
        <ExitDialog
          onExit={() => BackHandler.exitApp()}
          onStay={() => {
            showConfirm(false);
            menuRef.current?.focusActive();
          }}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  content: { flex: 1, marginLeft: RAIL_WIDTH },
});
