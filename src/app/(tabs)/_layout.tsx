import { BottomNav } from '@/components/navigation/BottomNav';
import { isOwnerStartLater } from '@/libs/owner-start-storage';
import { isAdmin } from '@/libs/roles';
import { useAuth } from '@/provider/AuthProvider';
import { useOwnerStart } from '@/screens/owner-start/use-owner-start';
import { router, Tabs } from 'expo-router';
import { useEffect, useRef } from 'react';

/**
 * Opens the owner's first-login checklist once per app start while a step is still undone, unless
 * the owner chose «Позже» on this device (the Profile card stays until everything is done).
 */
function useOwnerStartAutoOpen() {
  const { user } = useAuth();
  const start = useOwnerStart();
  const handled = useRef(false);

  useEffect(() => {
    if (handled.current || !user || !start.ready) return;
    handled.current = true;
    if (start.complete) return;
    void isOwnerStartLater(user.id).then((later) => {
      if (!later) router.push('/(tabs)/(profile)/start');
    });
  }, [user, start.ready, start.complete]);
}

/**
 * Main tabs with the floating STHM BottomNav:
 * Products · Orders · [Scan → new order] · Cashbox · Profile; in rental mode
 * Orders is replaced by Rentals and the center button starts a booking.
 * A platform admin has no store: only Profile (→ «Магазины»), no BottomNav.
 */
const TabsLayout = () => {
  const { user } = useAuth();
  const admin = isAdmin(user);
  useOwnerStartAutoOpen();

  return (
    <Tabs tabBar={(props) => <BottomNav {...props} />} screenOptions={{ headerShown: false }}>
      <Tabs.Protected guard={!admin}>
        <Tabs.Screen name="(products)" />
        <Tabs.Screen name="(orders)" />
        <Tabs.Screen name="(rentals)" />
        <Tabs.Screen name="(cashbox)" />
      </Tabs.Protected>
      <Tabs.Screen name="(profile)" />
      <Tabs.Screen name="index" options={{ href: null }} />
    </Tabs>
  );
};

export default TabsLayout;
