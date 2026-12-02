import { Button, IconButton, Text } from '@/components/base';
import { SafeAreaView } from '@/components/base/SafeAreaView';
import { StatusBadge, type StatusTone } from '@/components/base/StatusBadge';
import { EmptyState, LoadingState } from '@/components/common';
import { useRefreshControl } from '@/hooks/use-refresh-control';
import { useTheme } from '@/hooks/use-theme';
import { applicationStore, useSavedApplication } from '@/libs/application-storage';
import { type ApplicationStatusView, useStoreApplicationStatus } from '@/services/store-application';
import { router, useLocalSearchParams } from 'expo-router';
import { Check, CircleAlert, Hourglass, MessageSquare, Pencil, Send, Store, User, X } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { Linking, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { BOT_USERNAME, FIELD_LABEL_KEYS, SUPPORT_URL } from './register-constants';

type StepState = 'done' | 'active' | 'failed' | 'todo';

const BADGE_TONE: Record<ApplicationStatusView['status'], StatusTone> = {
  PENDING: 'warn',
  APPROVED: 'ok',
  REJECTED: 'err',
};

const openLink = (url: string) => void Linking.openURL(url).catch(() => undefined);

const goToLogin = () => router.replace('/login');

function formatMoment(iso: string, language: string): string {
  return new Date(iso).toLocaleString(language, { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' });
}

/** Round icon plate of the screen */
function Hero({ status }: { status: ApplicationStatusView['status'] | 'DUPLICATE' }) {
  const colors = useTheme();
  const rejected = status === 'REJECTED';
  const Icon = status === 'APPROVED' ? Check : rejected ? CircleAlert : Hourglass;
  return (
    <View
      className={`w-[88px] h-[88px] rounded-full items-center justify-center ${rejected ? 'bg-err-bg' : 'bg-accent'}`}
    >
      <Icon size={40} color={rejected ? colors.errFg : colors.onAccent} strokeWidth={1.8} />
    </View>
  );
}

/** The 4 steps of the design: sent → review → answer in Telegram → store setup */
function Timeline({ view }: { view: ApplicationStatusView }) {
  const { t, i18n } = useTranslation();
  const colors = useTheme();
  const bot = `@${BOT_USERNAME}`;
  const decided = view.status !== 'PENDING';
  const when = view.reviewedAt ? formatMoment(view.reviewedAt, i18n.language) : '';

  const states: StepState[] =
    view.status === 'APPROVED'
      ? ['done', 'done', 'done', 'active']
      : view.status === 'REJECTED'
        ? ['done', 'failed', 'done', 'todo']
        : ['done', 'active', 'todo', 'todo'];

  const answerSub = decided
    ? view.botLinked
      ? t('register.status.steps.answerSent', { bot })
      : t('register.status.steps.answerHere')
    : !view.botLinked
      ? t('register.status.steps.openBot', { bot })
      : view.phoneVerified
        ? t('register.status.steps.answerWillCome', { bot })
        : t('register.status.steps.shareNumber', { bot });

  const steps = [
    { title: t('register.status.steps.sent'), sub: formatMoment(view.createdAt, i18n.language) },
    {
      title: t('register.status.steps.review'),
      sub:
        view.status === 'APPROVED'
          ? t('register.status.steps.approvedAt', { when })
          : view.status === 'REJECTED'
            ? t('register.status.steps.rejectedAt', { when })
            : t('register.status.steps.usually'),
    },
    { title: t('register.status.steps.answer'), sub: answerSub },
    {
      title: t('register.status.steps.setup'),
      sub: view.status === 'REJECTED' ? t('register.status.steps.afterRecheck') : t('register.status.steps.setupSub'),
    },
  ];

  return (
    <View className="bg-card rounded-[24px] px-4 pt-4">
      {steps.map((step, i) => {
        const state = states[i];
        const last = i === steps.length - 1;
        const filled = state === 'done';
        return (
          <View key={step.title} className="flex-row gap-3">
            <View className="items-center w-7">
              <View
                className={`w-7 h-7 rounded-full items-center justify-center ${
                  filled ? 'bg-primary' : state === 'active' ? 'bg-accent' : state === 'failed' ? 'bg-err-bg' : 'border border-muted'
                }`}
              >
                {state === 'done' ? (
                  <Check size={15} color={colors.onPrimary} strokeWidth={3} />
                ) : state === 'failed' ? (
                  <X size={15} color={colors.errFg} strokeWidth={3} />
                ) : (
                  <Text className={`font-onest-bold text-xs ${state === 'active' ? 'text-on-accent' : 'text-muted'}`}>
                    {i + 1}
                  </Text>
                )}
              </View>
              {!last ? <View className={`flex-1 w-0.5 my-1 min-h-[18px] ${filled ? 'bg-primary' : 'bg-sunken'}`} /> : null}
            </View>
            <View className="flex-1 gap-0.5 pt-[3px] pb-4">
              <Text className={`font-onest-semibold text-[15px] ${state === 'todo' ? 'text-muted' : 'text-ink'}`}>
                {step.title}
              </Text>
              <Text className={`font-onest text-xs ${state === 'failed' ? 'text-err-fg' : 'text-muted'}`}>{step.sub}</Text>
            </View>
          </View>
        );
      })}
    </View>
  );
}

/**
 * Status of the store application sent from this device (design page «Вход»: `RegisterSent`,
 * `RegisterApproved`, `RegisterRejected`). It asks the backend with the saved id + token every
 * 30 s. `?duplicate=1`: the phone already has an application under review (no token exists on this
 * device for it).
 */
export function RegisterStatusScreen() {
  const { t, i18n } = useTranslation();
  const colors = useTheme();
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{ duplicate?: string }>();
  const duplicate = params.duplicate === '1';

  const { saved, ready } = useSavedApplication();
  const query = useStoreApplicationStatus(duplicate ? null : saved, { poll: true });
  const refreshControl = useRefreshControl(() => query.refetch());
  const view = query.data;
  const bot = `@${BOT_USERNAME}`;

  const closeButton = (
    <IconButton icon={X} accessibilityLabel={t('register.status.close')} onPress={goToLogin} />
  );
  const logo = <Text className="font-onest-bold text-xl text-ink">STHM</Text>;
  const topBar = (
    <View className="flex-row items-center justify-between px-4 pt-2 pb-2">
      {logo}
      {closeButton}
    </View>
  );

  if (duplicate) {
    return (
      <SafeAreaView edges={['top']} className="flex-1 bg-bg">
        {topBar}
        <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: insets.bottom + 24, gap: 16 }}>
          <View className="items-center gap-3 pt-1">
            <Hero status="DUPLICATE" />
            <Text className="font-onest-bold text-2xl text-ink text-center">{t('register.status.duplicateTitle')}</Text>
            <Text className="font-onest text-sm leading-5 text-muted text-center max-w-[320px]">
              {t('register.status.duplicateText')}
            </Text>
          </View>
          <Button variant="primary" size="lg" full onPress={goToLogin}>
            {t('register.status.backToLogin')}
          </Button>
          <Button variant="ghost" full onPress={() => openLink(SUPPORT_URL)}>
            {t('register.status.support')}
          </Button>
        </ScrollView>
      </SafeAreaView>
    );
  }

  if (!ready || (saved && query.isLoading)) {
    return (
      <SafeAreaView edges={['top']} className="flex-1 bg-bg">
        {topBar}
        <LoadingState />
      </SafeAreaView>
    );
  }

  // Nothing saved here, or the backend no longer knows the saved application
  if (!saved) {
    return (
      <SafeAreaView edges={['top']} className="flex-1 bg-bg">
        {topBar}
        <EmptyState icon={Hourglass} message={t('register.status.notFound')} description={t('register.status.notFoundHint')}>
          <Button variant="accent" onPress={() => router.replace('/register')}>
            {t('register.status.apply')}
          </Button>
          <Button variant="ghost" onPress={goToLogin}>
            {t('register.status.backToLogin')}
          </Button>
        </EmptyState>
      </SafeAreaView>
    );
  }

  if (!view) {
    return (
      <SafeAreaView edges={['top']} className="flex-1 bg-bg">
        {topBar}
        <EmptyState icon={CircleAlert} message={t('register.status.loadFailed')}>
          <Button variant="secondary" onPress={() => void query.refetch()}>
            {t('register.status.retry')}
          </Button>
          <Button variant="ghost" onPress={goToLogin}>
            {t('register.status.backToLogin')}
          </Button>
        </EmptyState>
      </SafeAreaView>
    );
  }

  const approved = view.status === 'APPROVED';
  const rejected = view.status === 'REJECTED';

  const signIn = () => {
    // Done with the application: the login screen no longer needs to remind about it
    void applicationStore.clear();
    router.replace({ pathname: '/login', params: view.login ? { login: view.login } : {} });
  };

  return (
    <SafeAreaView edges={['top']} className="flex-1 bg-bg">
      {topBar}
      <ScrollView
        refreshControl={refreshControl}
        contentContainerStyle={{ padding: 16, paddingBottom: insets.bottom + 24, gap: 16 }}
      >
        <View className="items-center gap-3 pt-1">
          <Hero status={view.status} />
          <Text className="font-onest-bold text-2xl text-ink text-center" accessibilityRole="header">
            {t(`register.status.title.${view.status}`)}
          </Text>
          <Text className="font-onest text-sm leading-5 text-muted text-center max-w-[320px]">
            {t(`register.status.text.${view.status}`)}
          </Text>
        </View>

        <View className="bg-card rounded-[24px] p-4 gap-3">
          <View className="flex-row items-center justify-between">
            <Text className="font-onest text-[13px] text-muted">{t('register.status.number', { number: `A-${view.number}` })}</Text>
            <StatusBadge label={t(`register.status.badge.${view.status}`)} tone={BADGE_TONE[view.status]} />
          </View>
          <View className="flex-row items-center gap-3">
            <View className="w-11 h-11 rounded-[14px] bg-sunken items-center justify-center">
              <Store size={22} color={colors.ink} strokeWidth={2} />
            </View>
            <Text className="flex-1 font-onest-bold text-base text-ink">{t('register.status.shop', { name: view.storeName })}</Text>
          </View>
          <View className="h-px bg-sunken" />
          <View className="flex-row items-center justify-between gap-3">
            <View className="flex-row items-center gap-2">
              <User size={16} color={colors.muted} strokeWidth={2} />
              <Text className="font-onest text-[13px] text-muted">{t('register.status.owner')}</Text>
            </View>
            <Text className="flex-1 font-onest-semibold text-[13px] text-ink text-right">{view.ownerFullName}</Text>
          </View>
          <View className="flex-row items-center justify-between gap-3">
            <View className="flex-row items-center gap-2">
              <Send size={16} color={colors.muted} strokeWidth={2} />
              <Text className="font-onest text-[13px] text-muted">{t('register.status.answerTo')}</Text>
            </View>
            <Text className="font-onest-semibold text-[13px] text-ink">{`Telegram · ${bot}`}</Text>
          </View>
        </View>

        {rejected && view.rejection ? (
          <View className="bg-card rounded-[24px] p-4 gap-2.5" accessibilityRole="alert">
            <View className="flex-row items-center gap-2">
              <MessageSquare size={18} color={colors.errFg} strokeWidth={2} />
              <Text className="font-onest-bold text-sm text-err-fg">{t('register.status.reasonTitle')}</Text>
            </View>
            {view.rejection.reason ? (
              <Text className="font-onest text-sm leading-5 text-ink">{view.rejection.reason}</Text>
            ) : null}
            {view.rejection.fields.length ? (
              <View className="flex-row flex-wrap gap-1.5">
                {view.rejection.fields.map((field) => (
                  <View key={field} className="px-2.5 py-[5px] rounded-pill bg-err-bg">
                    <Text className="font-onest-semibold text-xs text-err-fg">{t(FIELD_LABEL_KEYS[field])}</Text>
                  </View>
                ))}
              </View>
            ) : null}
            {view.reviewedAt ? (
              <Text className="font-onest text-xs text-muted">
                {t('register.status.reviewedBy', { when: formatMoment(view.reviewedAt, i18n.language) })}
              </Text>
            ) : null}
          </View>
        ) : null}

        <Timeline view={view} />

        {/* Phone check in the bot — pending and rejected applications still need it */}
        {!approved && !view.phoneVerified && view.botLink ? (
          <View className="bg-card rounded-[24px] p-4 gap-3">
            <Text className="font-onest-bold text-sm text-ink">{t('register.status.confirmTitle')}</Text>
            <Text className="font-onest text-[13px] leading-[18px] text-muted">
              {view.botLinked ? t('register.status.confirmShare') : t('register.status.confirmOpen', { bot })}
            </Text>
            <Button variant="primary" size="lg" full icon={Send} onPress={() => openLink(view.botLink as string)}>
              {t('register.status.openBot', { bot })}
            </Button>
          </View>
        ) : null}

        {approved ? (
          <Button variant="accent" size="lg" full onPress={signIn}>
            {t('register.status.signIn')}
          </Button>
        ) : null}
        {rejected ? (
          <>
            <Button
              variant="accent"
              size="lg"
              full
              icon={Pencil}
              onPress={() => router.push({ pathname: '/register', params: { edit: '1' } })}
            >
              {t('register.status.fix')}
            </Button>
            <Button variant="ghost" full onPress={() => openLink(SUPPORT_URL)}>
              {t('register.status.support')}
            </Button>
          </>
        ) : null}
        {view.status === 'PENDING' ? (
          <Button variant="ghost" full onPress={goToLogin}>
            {t('register.status.backToLogin')}
          </Button>
        ) : null}
      </ScrollView>
    </SafeAreaView>
  );
}
