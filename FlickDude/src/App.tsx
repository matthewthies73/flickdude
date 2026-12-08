import React, {useEffect, useState} from 'react';
import {StyleSheet, Text, ImageBackground, View, Image} from 'react-native';
import {TVFocusGuideView, useHideSplashScreenCallback, usePreventHideSplashScreen} from '@amazon-devices/react-native-kepler';

export default function App() {
  usePreventHideSplashScreen();

  // if (__DEV__) {
  //   require("../ReactotronConfig");
  // }

  const [isAppReady, setIsAppReady] = useState(false);

  // Begin loading application content (network requests, etc.)
  // Using a 4 second timeout as a stand-in for loading content
  useEffect(() => {
    const timer = setTimeout(() => setIsAppReady(true), 2000);
    return () => clearTimeout(timer);
  }, []);
  const hideSplashScreenCallback = useHideSplashScreenCallback();

  useEffect(() => {
    if (isAppReady) {
      // Hide the splash screen and render content
      hideSplashScreenCallback();
    }
  }, [isAppReady, hideSplashScreenCallback]);

  if(!isAppReady) return (<View style={{
            flex: 1,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: 'grey'
  }}/>

  );

  return (
    <View
      style={{
        flex: 1,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: 'blue'
      }}
    >
      <Text style={ {
        color: 'white'
      }}> SplashScreen Demo! </Text>
    </View>
  );
}