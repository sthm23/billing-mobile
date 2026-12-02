import { Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as SecureStore from 'expo-secure-store';
import { useSyncExternalStore } from 'react';

/**
 * The store application sent from this device: its id and the secret status token (the token is
 * the only proof of ownership, so it lives like the access token — Keychain / Keystore on iOS and
 * Android, AsyncStorage on Expo web, which has no SecureStore). Dropped when the applicant signs
 * in or when the backend no longer knows it.
 */
const KEY = 'sthm23_store_application';
const isWeb = Platform.OS === 'web';

export interface SavedApplication {
  id: string;
  token: string;
}

async function read(): Promise<SavedApplication | null> {
  try {
    const raw = isWeb ? await AsyncStorage.getItem(KEY) : await SecureStore.getItemAsync(KEY);
    if (!raw) return null;
    const value = JSON.parse(raw) as Partial<SavedApplication>;
    return typeof value.id === 'string' && typeof value.token === 'string'
      ? { id: value.id, token: value.token }
      : null;
  } catch {
    // Storage blocked / corrupted: act as if nothing was saved
    return null;
  }
}

async function write(value: SavedApplication | null): Promise<void> {
  try {
    if (isWeb) {
      if (value) await AsyncStorage.setItem(KEY, JSON.stringify(value));
      else await AsyncStorage.removeItem(KEY);
      return;
    }
    if (value) await SecureStore.setItemAsync(KEY, JSON.stringify(value));
    else await SecureStore.deleteItemAsync(KEY);
  } catch {
    // The application is already sent; only «remember it on this device» failed
  }
}

/** `undefined` until the storage was read, then the saved application or `null` */
let current: SavedApplication | null | undefined;
let loading: Promise<void> | null = null;
const listeners = new Set<() => void>();

const emit = () => listeners.forEach((listener) => listener());

export const applicationStore = {
  /** Reads the storage once (safe to call from any screen) */
  load: (): Promise<void> => {
    loading ??= read().then((value) => {
      if (current === undefined) current = value;
      emit();
    });
    return loading;
  },

  save: async (value: SavedApplication): Promise<void> => {
    current = value;
    emit();
    await write(value);
  },

  clear: async (): Promise<void> => {
    current = null;
    emit();
    await write(null);
  },

  subscribe: (listener: () => void): (() => void) => {
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  },

  getSnapshot: (): SavedApplication | null | undefined => current,
};

/**
 * The application saved on this device: `{ saved, ready }`. `ready` is false until the storage
 * was read — a screen must not decide «nothing saved» before that.
 */
export function useSavedApplication(): { saved: SavedApplication | null; ready: boolean } {
  const value = useSyncExternalStore(applicationStore.subscribe, applicationStore.getSnapshot, () => undefined);
  if (value === undefined) void applicationStore.load();
  return { saved: value ?? null, ready: value !== undefined };
}
