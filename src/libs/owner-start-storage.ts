import AsyncStorage from '@react-native-async-storage/async-storage';

/**
 * «Позже» on the owner's first-login checklist: the checklist is then no longer opened by itself
 * on this device (the Profile card stays until every step is done). Per user, a convenience only.
 */
const keyOf = (userId: string) => `sthm23-owner-start-later:${userId}`;

export async function isOwnerStartLater(userId: string): Promise<boolean> {
  try {
    return (await AsyncStorage.getItem(keyOf(userId))) === '1';
  } catch {
    return false;
  }
}

export async function setOwnerStartLater(userId: string): Promise<void> {
  try {
    await AsyncStorage.setItem(keyOf(userId), '1');
  } catch {
    // not saving it only means the checklist opens once more
  }
}
