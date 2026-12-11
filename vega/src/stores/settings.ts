// src/stores/settings.ts
// App settings, saved on the device.
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import { kvStorage } from '../lib/storage';

type SettingsState = {
  /**
   * Show titles that can't be played in the app (they only say where to watch)?
   * Off = a "free titles only" catalog.
   */
  showNonFree: boolean;
  setShowNonFree: (value: boolean) => void;
};

export const useSettings = create<SettingsState>()(
  persist(
    set => ({
      showNonFree: true,
      setShowNonFree: value => set({ showNonFree: value }),
    }),
    {
      name: 'flickdude.settings',
      version: 1,
      storage: createJSONStorage(() => kvStorage),
      partialize: state => ({ showNonFree: state.showNonFree }),
    },
  ),
);
