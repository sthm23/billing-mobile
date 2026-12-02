import AsyncStorage from '@react-native-async-storage/async-storage';
import { useEffect, useSyncExternalStore } from 'react';

/**
 * Device-side choices on the owner's first-login checklist (per user, conveniences only):
 * - «Позже»: the checklist is no longer opened by itself (the Profile card stays until done);
 * - skipped steps: a step the store does not need, counted as handled.
 */
const laterKey = (userId: string) => `sthm23-owner-start-later:${userId}`;
const skipKey = (userId: string) => `sthm23-owner-start-skipped:${userId}`;

export async function isOwnerStartLater(userId: string): Promise<boolean> {
  try {
    return (await AsyncStorage.getItem(laterKey(userId))) === '1';
  } catch {
    return false;
  }
}

export async function setOwnerStartLater(userId: string): Promise<void> {
  try {
    await AsyncStorage.setItem(laterKey(userId), '1');
  } catch {
    // not saving it only means the checklist opens once more
  }
}

interface SkipState {
  userId: string | null;
  loaded: boolean;
  steps: string[];
}

let state: SkipState = { userId: null, loaded: false, steps: [] };
const listeners = new Set<() => void>();

function set(next: SkipState) {
  state = next;
  listeners.forEach((listener) => listener());
}

async function load(userId: string) {
  let steps: string[] = [];
  try {
    const raw = await AsyncStorage.getItem(skipKey(userId));
    const parsed: unknown = raw ? JSON.parse(raw) : [];
    steps = Array.isArray(parsed) ? parsed.filter((s): s is string => typeof s === 'string') : [];
  } catch {
    steps = [];
  }
  // The user may have changed while loading
  if (state.userId === userId) set({ userId, loaded: true, steps });
}

/** Skipped steps of the signed-in owner, shared by every screen that shows the checklist */
export function useOwnerStartSkips(userId: string | undefined) {
  const snapshot = useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    () => state,
  );

  useEffect(() => {
    if (!userId || state.userId === userId) return;
    set({ userId, loaded: false, steps: [] });
    void load(userId);
  }, [userId]);

  const mine = !!userId && snapshot.userId === userId;

  const toggle = (step: string, skipped: boolean) => {
    if (!userId || !mine) return;
    const steps = skipped
      ? [...new Set([...state.steps, step])]
      : state.steps.filter((s) => s !== step);
    set({ userId, loaded: true, steps });
    void AsyncStorage.setItem(skipKey(userId), JSON.stringify(steps)).catch(() => undefined);
  };

  return {
    loaded: mine && snapshot.loaded,
    skipped: mine ? snapshot.steps : [],
    skip: (step: string) => toggle(step, true),
    unskip: (step: string) => toggle(step, false),
  };
}
