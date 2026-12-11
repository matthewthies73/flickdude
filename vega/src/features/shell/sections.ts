// src/features/shell/sections.ts
// The places the side menu can take you.
export type SectionId = 'profile' | 'search' | 'home' | 'mylist' | 'settings';

export type MenuEntry = { id: Exclude<SectionId, 'profile'>; label: string };

// Top to bottom. (The profile avatar sits above these; Settings is pinned to the bottom.)
export const MENU_MAIN: MenuEntry[] = [
  { id: 'home', label: 'Home' },
  { id: 'search', label: 'Search' },
  { id: 'mylist', label: 'My List' },
];
export const MENU_BOTTOM: MenuEntry[] = [{ id: 'settings', label: 'Settings' }];
