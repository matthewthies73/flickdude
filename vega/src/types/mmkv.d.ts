// src/types/mmkv.d.ts
// @amazon-devices/react-native-mmkv ships no TypeScript types, so this declares the
// few calls the app uses (src/lib/storage.ts). If the package ever ships types,
// delete this file.
declare module '@amazon-devices/react-native-mmkv' {
  export class MMKV {
    constructor();
    getString(key: string): string | undefined;
    set(key: string, value: string | number | boolean): void;
    delete(key: string): void;
  }
}
