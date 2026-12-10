// src/stores/profile.ts
// One simple profile per device: a name and an avatar color. (Watch progress and My List
// are already per device, so this is just who the app greets.)
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import { kvStorage } from '../lib/storage';

export const AVATAR_COLORS = ['#ffa726', '#e50914', '#29b6f6', '#66bb6a', '#ab47bc', '#ec407a'] as const;

export const MAX_NAME_LENGTH = 16;
export const DEFAULT_NAME = 'Profile 1';

type ProfileState = {
  name: string;
  color: string;
  setName: (name: string) => void;
  setColor: (color: string) => void;
};

export const useProfile = create<ProfileState>()(
  persist(
    set => ({
      name: DEFAULT_NAME,
      color: AVATAR_COLORS[0],
      // Trimmed and capped; an empty name falls back to the default.
      setName: name => set({ name: name.trim().slice(0, MAX_NAME_LENGTH) || DEFAULT_NAME }),
      setColor: color => set({ color }),
    }),
    {
      name: 'flickdude.profile',
      version: 1,
      storage: createJSONStorage(() => kvStorage),
      partialize: state => ({ name: state.name, color: state.color }),
    },
  ),
);

export const initialOf = (name: string): string => (name.trim()[0] ?? '?').toUpperCase();
