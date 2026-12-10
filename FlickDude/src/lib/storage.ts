// src/lib/storage.ts
// The one place that knows how data is saved on the device. Stores use `kvStorage`
// and nothing else, so swapping MMKV for AsyncStorage later touches only this file.
//
// MMKV is synchronous, so a store has its saved data the moment it is created (no
// "loading" state). If the native module isn't there (e.g. the app wasn't rebuilt
// after adding it), we fall back to memory: nothing is saved, but nothing crashes.
import { MMKV } from '@amazon-devices/react-native-mmkv';
import type { StateStorage } from 'zustand/middleware';

type KeyValue = {
  getString(key: string): string | undefined;
  set(key: string, value: string): void;
  delete(key: string): void;
};

function createMemoryStore(): KeyValue {
  const map = new Map<string, string>();
  return {
    getString: key => map.get(key),
    set: (key, value) => void map.set(key, value),
    delete: key => void map.delete(key),
  };
}

function open(): KeyValue {
  try {
    return new MMKV();
  } catch (e) {
    console.warn('[storage] MMKV unavailable, nothing will be saved this run:', e);
    return createMemoryStore();
  }
}

const store = open();

// The shape Zustand's persist middleware wants.
export const kvStorage: StateStorage = {
  getItem: name => store.getString(name) ?? null,
  setItem: (name, value) => store.set(name, value),
  removeItem: name => store.delete(name),
};
