import React, { ReactNode, useEffect, useState } from 'react';
import {
  useHideSplashScreenCallback,
  usePreventHideSplashScreen,
} from '@amazon-devices/react-native-kepler';
import { prepareApp } from './prepareApp';

type BootstrapProps = {
  children: ReactNode;
  /** Startup work to finish before the splash screen is hidden. */
  prepare?: () => Promise<void>;
};

/**
 * Owns app startup: keeps the native splash screen up while `prepare` runs,
 * then renders `children` and hides the splash.
 */
export default function Bootstrap({ children, prepare = prepareApp }: BootstrapProps) {
  // Must run on the first render of the root, before the splash auto-hides.
  usePreventHideSplashScreen();
  const hideSplashScreen = useHideSplashScreenCallback();
  const [isReady, setIsReady] = useState(false);

  useEffect(() => {
    let cancelled = false;
    prepare()
      .catch((error) => {
        // Never leave the user stuck on the splash: log and continue.
        console.error('Bootstrap: startup preparation failed', error);
      })
      .finally(() => {
        if (!cancelled) {
          setIsReady(true);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [prepare]);

  useEffect(() => {
    // Runs after the children have committed, so there's content behind the splash.
    if (isReady) {
      hideSplashScreen();
    }
  }, [isReady, hideSplashScreen]);

  // The splash covers the screen until we're ready, so render nothing.
  return isReady ? <>{children}</> : null;
}
