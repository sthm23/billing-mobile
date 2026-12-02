import { IconButton, Pressable, Text } from '@/components/base';
import { cn } from '@/libs/utils';
import { useAdminApplicationCounts } from '@/services/admin-store-application';
import { router } from 'expo-router';
import { ChevronLeft } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

export type ShopsTab = 'shops' | 'requests';

const TABS: ShopsTab[] = ['shops', 'requests'];

/**
 * Back button + segment «Магазины | Заявки · N» of the admin stores screen; N is the number
 * of applications waiting for a decision (`GET /admin/store-applications/counts`).
 */
export function ShopsTopBar({ tab, onTab, admin }: { tab: ShopsTab; onTab: (tab: ShopsTab) => void; admin: boolean }) {
  const { t } = useTranslation();
  const counts = useAdminApplicationCounts(admin);
  const pending = counts.data?.pending ?? 0;

  return (
    <View className="flex-row items-center gap-2.5">
      <IconButton icon={ChevronLeft} accessibilityLabel={t('common.back')} onPress={() => router.back()} />
      <View className="flex-1 flex-row gap-0.5 p-[3px] bg-card rounded-pill" accessibilityRole="tablist">
        {TABS.map((key) => {
          const selected = tab === key;
          return (
            <Pressable
              key={key}
              onPress={() => onTab(key)}
              accessibilityRole="tab"
              accessibilityState={{ selected }}
              className={cn(
                'flex-1 h-[38px] rounded-pill flex-row items-center justify-center gap-1.5',
                selected && 'bg-primary',
              )}
            >
              <Text className={cn('text-sm', selected ? 'font-onest-bold text-on-primary' : 'font-onest-semibold text-muted')}>
                {key === 'shops' ? t('adminShops.tabShops') : t('adminShops.tabRequests')}
              </Text>
              {key === 'requests' && pending > 0 ? (
                <View className="min-w-[20px] h-5 px-1.5 rounded-pill bg-accent items-center justify-center">
                  <Text className="font-onest-bold text-[11px] text-on-accent" accessibilityLabel={t('adminApplications.pendingBadge', { count: pending })}>
                    {pending}
                  </Text>
                </View>
              ) : null}
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}
