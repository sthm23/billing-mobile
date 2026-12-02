import { Button, Pressable, Text } from '@/components/base';
import { SafeAreaView } from '@/components/base/SafeAreaView';
import { EmptyState } from '@/components/common';
import { useRefreshControl } from '@/hooks/use-refresh-control';
import { useStoreMode } from '@/hooks/use-store-mode';
import { useTheme } from '@/hooks/use-theme';
import { setOwnerStartLater } from '@/libs/owner-start-storage';
import { cn } from '@/libs/utils';
import { useAuth } from '@/provider/AuthProvider';
import { shopInitials } from '@/screens/admin/shops/shop-format';
import { router, type Href } from 'expo-router';
import {
  ArrowRight,
  Check,
  ChevronRight,
  Package,
  ShieldX,
  UsersRound,
  Wallet,
  Warehouse,
  WifiOff,
} from 'lucide-react-native';
import type { LucideIcon } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { OWNER_START_STEPS, useOwnerStart, type OwnerStartStepId } from './use-owner-start';

/** Minutes the owner is told to expect per step left (design) */
const MINUTES_PER_STEP = 2;

const STEP_ICON: Record<OwnerStartStepId, LucideIcon> = {
  warehouse: Warehouse,
  cashbox: Wallet,
  staff: UsersRound,
  products: Package,
};

const STEP_HREF: Record<OwnerStartStepId, Href> = {
  // The working warehouse is picked on the Profile card
  warehouse: '/(tabs)/(profile)',
  cashbox: '/(tabs)/(cashbox)',
  staff: '/(tabs)/(profile)/staff/create',
  products: '/(tabs)/(products)/create',
};

/**
 * «Первый вход владельца» (design page «Вход», artboard OwnerStart): four steps — working
 * warehouse, cashbox, staff, products. The first undone step is the highlighted one with a button.
 * Progress is read from the backend; «Позже» closes it, the Profile card stays until all is done.
 */
export function OwnerStartScreen() {
  const { t } = useTranslation();
  const colors = useTheme();
  const insets = useSafeAreaInsets();
  const { user } = useAuth();
  const start = useOwnerStart();
  const storeMode = useStoreMode();
  const refreshControl = useRefreshControl(start.refetch);

  const fullName = user?.fullName?.trim() ?? '';
  // Names are stored «Фамилия Имя»: greet by the given name
  const firstName = fullName.split(/\s+/)[1] ?? fullName;
  const storeName = user?.staff?.store?.name ?? '';

  const later = () => {
    if (user) void setOwnerStartLater(user.id);
    router.back();
  };

  const header = (
    <View className="flex-row items-center gap-3">
      <View className="w-12 h-12 rounded-full bg-accent items-center justify-center">
        <Text className="font-onest-bold text-[17px] text-on-accent">{shopInitials(fullName) || '·'}</Text>
      </View>
      <View className="flex-1 min-w-0 gap-0.5">
        <Text className="font-onest-bold text-xl text-ink" numberOfLines={1} accessibilityRole="header">
          {t('ownerStart.welcome', { name: firstName })}
        </Text>
        <Text className="font-onest text-[13px] text-muted" numberOfLines={1}>
          {t('ownerStart.storeLine', { store: storeName })}
        </Text>
      </View>
      <Pressable
        onPress={later}
        accessibilityRole="button"
        className="h-9 px-3.5 rounded-pill bg-card items-center justify-center active:opacity-80"
      >
        <Text className="font-onest-semibold text-[13px] text-ink">{t('ownerStart.later')}</Text>
      </Pressable>
    </View>
  );

  if (!start.enabled) {
    return (
      <SafeAreaView edges={['top']} className="flex-1 bg-bg">
        <View className="px-4 pt-2 pb-3">{header}</View>
        <EmptyState icon={ShieldX} message={t('ownerStart.noAccess')} />
      </SafeAreaView>
    );
  }

  if (!start.ready) {
    return (
      <SafeAreaView edges={['top']} className="flex-1 bg-bg">
        <View className="px-4 pt-2 pb-3">{header}</View>
        {start.isError ? (
          <EmptyState icon={WifiOff} message={t('adminShops.errorTitle')} description={t('adminShops.errorText')}>
            <Button onPress={() => void start.refetch()}>{t('adminShops.retry')}</Button>
          </EmptyState>
        ) : (
          <View className="px-4 gap-2" accessibilityLabel={t('adminShops.loading')}>
            <View className="h-36 rounded-[28px] bg-card" />
            {[1, 2, 3, 4].map((i) => (
              <View key={i} className="h-[72px] rounded-[22px] bg-card" />
            ))}
          </View>
        )}
      </SafeAreaView>
    );
  }

  const { steps, doneCount, complete } = start;
  const nextIndex = steps.findIndex((s) => !s.handled);

  // Close the checklist first, so that «Назад» from the step (and the Profile tab) shows the
  // Profile, not the checklist again
  const openStep = (id: OwnerStartStepId) => {
    router.dismissTo('/(tabs)/(profile)');
    if (id !== 'warehouse') router.push(STEP_HREF[id]);
  };

  const startSelling = () =>
    router.replace(storeMode.navMode === 'rent' ? '/(tabs)/(rentals)' : '/(tabs)/(orders)');

  return (
    <SafeAreaView edges={['top']} className="flex-1 bg-bg">
      <ScrollView
        refreshControl={refreshControl}
        contentContainerStyle={{ paddingHorizontal: 16, paddingTop: 8, paddingBottom: insets.bottom + 24, gap: 16, flexGrow: 1 }}
      >
        {header}

        <View className="bg-hero rounded-[28px] p-5 gap-3.5">
          <View className="flex-row items-start justify-between gap-2">
            <View className="gap-1">
              <Text className="font-onest text-[13px] text-hero-muted">
                {complete ? t('ownerStart.heroDone') : t('ownerStart.heroLabel')}
              </Text>
              <Text className="font-onest-bold text-[32px] text-hero-ink">
                {doneCount}
                <Text className="font-onest-semibold text-lg text-hero-muted">{` ${t('ownerStart.ofSteps', { total: OWNER_START_STEPS })}`}</Text>
              </Text>
            </View>
            <View className="px-2.5 py-1 rounded-pill bg-hero-sub">
              <Text className="font-onest-semibold text-xs text-hero-ink">
                {complete
                  ? t('ownerStart.etaDone')
                  : t('ownerStart.eta', { minutes: (OWNER_START_STEPS - doneCount) * MINUTES_PER_STEP })}
              </Text>
            </View>
          </View>
          <View className="flex-row gap-1.5">
            {steps.map((step) => (
              <View key={step.id} className={cn('flex-1 h-1.5 rounded-pill', step.done ? 'bg-accent' : 'bg-hero-sub')} />
            ))}
          </View>
          <Text className="font-onest text-[13px] leading-[18px] text-hero-muted">
            {complete ? t('ownerStart.heroTextDone') : t('ownerStart.heroText')}
          </Text>
        </View>

        <View className="gap-2">
          {steps.map((step, index) => {
            const Icon = STEP_ICON[step.id];
            const next = index === nextIndex;
            return (
              <Pressable
                key={step.id}
                onPress={() => openStep(step.id)}
                accessibilityRole="button"
                accessibilityLabel={t(`ownerStart.steps.${step.id}.title`)}
                className={cn('bg-card rounded-[22px] p-3.5 gap-3 active:opacity-80', next && 'border-2 border-accent')}
              >
                <View className="flex-row items-center gap-3">
                  <View
                    className={cn(
                      'w-11 h-11 rounded-[14px] items-center justify-center',
                      next ? 'bg-accent' : 'bg-sunken',
                    )}
                  >
                    {step.handled ? (
                      <Check size={20} color={colors.muted} strokeWidth={2.5} />
                    ) : (
                      <Icon size={22} color={next ? colors.onAccent : colors.ink} strokeWidth={2} />
                    )}
                  </View>
                  <View className="flex-1 min-w-0 gap-0.5">
                    <Text className={cn('font-onest-bold text-[15px]', step.handled ? 'text-muted' : 'text-ink')}>
                      {t(`ownerStart.steps.${step.id}.title`)}
                    </Text>
                    <Text className="font-onest text-xs leading-4 text-muted">
                      {step.done
                        ? t(`ownerStart.steps.${step.id}.done`, { count: step.count })
                        : step.skipped
                          ? t('ownerStart.skipped')
                          : t(`ownerStart.steps.${step.id}.todo`)}
                    </Text>
                  </View>
                  {step.done ? (
                    <ChevronRight size={18} color={colors.muted} strokeWidth={2} />
                  ) : (
                    // The store does not need this step: skipped counts as handled (and can be undone)
                    <Pressable
                      onPress={() => (step.skipped ? start.unskip(step.id) : start.skip(step.id))}
                      accessibilityRole="button"
                      accessibilityLabel={`${step.skipped ? t('ownerStart.unskip') : t('ownerStart.skip')}: ${t(`ownerStart.steps.${step.id}.title`)}`}
                      className="h-8 px-3 rounded-pill bg-sunken items-center justify-center active:opacity-80"
                    >
                      <Text className="font-onest-semibold text-xs text-soft">
                        {step.skipped ? t('ownerStart.unskip') : t('ownerStart.skip')}
                      </Text>
                    </Pressable>
                  )}
                </View>
                {next && !step.handled ? (
                  <View className="h-12 rounded-pill bg-accent flex-row items-center justify-center gap-2">
                    <Text className="font-onest-bold text-[15px] text-on-accent">
                      {t(`ownerStart.steps.${step.id}.cta`)}
                    </Text>
                    <ArrowRight size={18} color={colors.onAccent} strokeWidth={2.2} />
                  </View>
                ) : null}
              </Pressable>
            );
          })}
        </View>

        <View className="flex-1" />

        {complete ? (
          <Button variant="accent" size="lg" full onPress={startSelling}>
            {t('ownerStart.startSelling')}
          </Button>
        ) : (
          <Text className="font-onest text-[13px] leading-[18px] text-muted text-center px-4">
            {t('ownerStart.footer')}
          </Text>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}
