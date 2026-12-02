import { Button, IconButton, Spinner, Text, toast } from '@/components/base';
import { StatusBadge } from '@/components/base/StatusBadge';
import { SafeAreaView } from '@/components/base/SafeAreaView';
import { EmptyState } from '@/components/common';
import { useRefreshControl } from '@/hooks/use-refresh-control';
import { useTheme } from '@/hooks/use-theme';
import { isAdmin } from '@/libs/roles';
import { cn } from '@/libs/utils';
import { useAuth } from '@/provider/AuthProvider';
import { formatPhone } from '@/screens/profile/staff/staff-format';
import { FIELD_LABEL_KEYS, regionLabel } from '@/screens/register/register-constants';
import {
  useAdminApplication,
  type AdminApplicationDecision,
  type AdminApplicationDetails,
} from '@/services/admin-store-application';
import { isAxiosError } from 'axios';
import type { TFunction } from 'i18next';
import { router } from 'expo-router';
import { ChevronLeft, CircleAlert, Info, Phone, ShieldX, WifiOff } from 'lucide-react-native';
import { useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Linking, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { applicantNoticeMessage, applicationBadge, applicationDateTime, applicationNo } from './application-format';
import { RejectApplicationSheet } from './RejectApplicationSheet';

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <View className="bg-card rounded-[24px] px-3.5 py-4 gap-3">
      <Text className="font-onest-semibold text-[15px] text-ink" accessibilityRole="header">{title}</Text>
      {children}
    </View>
  );
}

function Row({ label, value, tone }: { label: string; value: string; tone?: 'err' }) {
  return (
    <View className="flex-row items-start justify-between gap-3">
      <Text className="font-onest text-[13px] text-muted">{label}</Text>
      <Text
        className={cn('flex-1 min-w-0 text-right font-onest-medium text-sm', tone === 'err' ? 'text-err-fg' : 'text-ink')}
        selectable
      >
        {value}
      </Text>
    </View>
  );
}

/** What approving does to the account found by the phone, or why it is not possible (pre-flight from the backend) */
function accountNote(application: AdminApplicationDetails, t: TFunction) {
  const { account } = application;
  const params = {
    orders: account.customerOrders ?? 0,
    store: account.store?.name ?? '',
    role: account.store ? t(`staff.role.${account.store.role}`) : '',
  };

  switch (account.state) {
    case 'NEW':
      return { tone: 'info' as const, text: t('adminApplications.account.NEW') };
    case 'CUSTOMER':
      return {
        tone: application.phoneVerified ? ('info' as const) : ('warn' as const),
        text: application.phoneVerified
          ? t('adminApplications.account.CUSTOMER', params)
          : t('adminApplications.account.CUSTOMER_UNVERIFIED', params),
      };
    default:
      return { tone: 'err' as const, text: t(`adminApplications.account.${account.state}`, params) };
  }
}

/**
 * Card of a store application (ADMIN): the store and owner data, the Telegram state, what
 * approving does to the phone's account, and «Одобрить» (→ «Новый магазин» filled from the
 * application) / «Отклонить». Every rule (can it be approved, why not) comes from the backend.
 */
export function AdminApplicationScreen({ id }: { id: string | undefined }) {
  const { t, i18n } = useTranslation();
  const colors = useTheme();
  const insets = useSafeAreaInsets();
  const { user } = useAuth();
  const admin = isAdmin(user);

  const query = useAdminApplication(id, admin);
  const refreshControl = useRefreshControl(query.refetch);
  const application = query.data;
  const [rejectOpen, setRejectOpen] = useState(false);

  const header = (
    <View className="flex-row items-center gap-2.5 px-4 pt-2 pb-3">
      <IconButton icon={ChevronLeft} accessibilityLabel={t('common.back')} onPress={() => router.back()} />
      <View className="flex-1 min-w-0">
        <Text className="type-heading text-ink" accessibilityRole="header">
          {application ? t('adminApplications.card.title', { number: applicationNo(application.number) }) : t('adminApplications.title')}
        </Text>
        {application ? (
          <Text className="font-onest text-[13px] text-muted" numberOfLines={1}>
            {applicationDateTime(application.createdAt)}
          </Text>
        ) : null}
      </View>
      {application ? (
        <StatusBadge {...applicationBadge(application.status, t)} />
      ) : null}
    </View>
  );

  if (!admin) {
    return (
      <SafeAreaView edges={['top']} className="flex-1 bg-bg">
        {header}
        <EmptyState icon={ShieldX} message={t('adminShops.noAccess')} />
      </SafeAreaView>
    );
  }

  if (query.isLoading) {
    return (
      <SafeAreaView edges={['top']} className="flex-1 bg-bg">
        {header}
        <View className="flex-1 items-center justify-center" accessibilityLabel={t('adminShops.loading')}>
          <Spinner color={colors.ink} />
        </View>
      </SafeAreaView>
    );
  }

  if (!application) {
    const notFound = isAxiosError(query.error) && query.error.response?.status === 404;

    return (
      <SafeAreaView edges={['top']} className="flex-1 bg-bg">
        {header}
        <EmptyState
          icon={WifiOff}
          message={notFound ? t('adminApplications.card.notFound') : t('adminShops.errorTitle')}
          description={notFound ? undefined : t('adminShops.errorText')}
        >
          {notFound ? null : <Button onPress={() => void query.refetch()}>{t('adminShops.retry')}</Button>}
        </EmptyState>
      </SafeAreaView>
    );
  }

  const pending = application.status === 'PENDING';
  const note = accountNote(application, t);
  const noteStyle = {
    info: { box: 'bg-info-bg', ink: 'text-info-fg', color: colors.infoFg },
    warn: { box: 'bg-warn-bg', ink: 'text-warn-fg', color: colors.warnFg },
    err: { box: 'bg-err-bg', ink: 'text-err-fg', color: colors.errFg },
  }[note.tone];

  const approve = () =>
    router.push({ pathname: '/(tabs)/(profile)/shops/new', params: { applicationId: application.id } });

  const onRejected = (decision: AdminApplicationDecision) => {
    toast.show(applicantNoticeMessage(decision.applicantNotice, t) ?? t('adminApplications.reject.done'), 'success');
  };

  return (
    <SafeAreaView edges={['top']} className="flex-1 bg-bg">
      {header}
      <ScrollView
        refreshControl={refreshControl}
        contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: insets.bottom + 24, gap: 12 }}
      >
        <Section title={t('adminApplications.card.store')}>
          <Row label={t('register.fields.storeName')} value={application.storeName} />
          <Row label={t('register.fields.businessKind')} value={t(`register.kinds.${application.businessKind}`)} />
          <Row label={t('register.fields.city')} value={regionLabel(application.city, i18n.language)} />
          <Row label={t('register.fields.address')} value={application.address} />
          {application.inn ? <Row label={t('register.fields.inn')} value={application.inn} /> : null}
          {application.comment ? <Row label={t('register.fields.comment')} value={application.comment} /> : null}
        </Section>

        <Section title={t('adminApplications.card.owner')}>
          <Row label={t('register.fields.ownerFullName')} value={application.ownerFullName} />
          <View className="flex-row items-center gap-2.5">
            <View className="flex-1 min-w-0">
              <Row label={t('register.fields.phone')} value={formatPhone(application.ownerPhone)} />
            </View>
            <IconButton
              icon={Phone}
              variant="sunken"
              accessibilityLabel={t('adminShop.callOwner')}
              onPress={() => void Linking.openURL(`tel:${application.ownerPhone.replace(/[^\d+]/g, '')}`)}
            />
          </View>
          <Row label={t('register.fields.login')} value={application.login} tone={application.loginTaken && pending ? 'err' : undefined} />
          {application.loginTaken && pending ? (
            <Text className="font-onest text-xs leading-4 text-err-fg">{t('adminApplications.card.loginTaken')}</Text>
          ) : null}
          <View className="flex-row items-center gap-1.5 flex-wrap pt-0.5">
            <StatusBadge
              label={application.phoneVerified ? t('adminApplications.phoneVerified') : t('adminApplications.phoneNotVerified')}
              tone={application.phoneVerified ? 'ok' : 'warn'}
            />
            <StatusBadge
              label={application.botLinked ? t('adminApplications.botLinked') : t('adminApplications.botNotLinked')}
              tone={application.botLinked ? 'ok' : 'neutral'}
            />
          </View>
        </Section>

        {pending ? (
          <View className={cn('flex-row items-start gap-2.5 rounded-2xl px-3.5 py-3', noteStyle.box)} accessibilityRole="alert">
            {note.tone === 'err' ? (
              <CircleAlert size={18} color={noteStyle.color} strokeWidth={2} />
            ) : (
              <Info size={18} color={noteStyle.color} strokeWidth={2} />
            )}
            <Text className={cn('flex-1 font-onest-medium text-[13px] leading-[18px]', noteStyle.ink)}>{note.text}</Text>
          </View>
        ) : null}

        {application.status === 'REJECTED' && application.rejection ? (
          <Section title={t('adminApplications.card.rejection')}>
            {application.rejection.reason ? (
              <Text className="font-onest text-sm leading-5 text-ink" selectable>{application.rejection.reason}</Text>
            ) : null}
            {application.rejection.fields.length ? (
              <Row
                label={t('adminApplications.card.fixFields')}
                value={application.rejection.fields.map((f) => t(FIELD_LABEL_KEYS[f])).join(', ')}
              />
            ) : null}
            {application.reviewedAt ? (
              <Text className="font-onest text-xs text-muted">{applicationDateTime(application.reviewedAt)}</Text>
            ) : null}
            <Text className="font-onest text-xs text-muted">{t('adminApplications.card.rejectedHint')}</Text>
          </Section>
        ) : null}

        {application.status === 'APPROVED' ? (
          <Section title={t('adminApplications.card.approved')}>
            {application.reviewedAt ? (
              <Row label={t('adminApplications.card.decidedAt')} value={applicationDateTime(application.reviewedAt)} />
            ) : null}
            {application.userOutcome ? (
              <Text className="font-onest text-[13px] leading-[18px] text-soft">
                {t(`adminApplications.card.outcome.${application.userOutcome}`)}
              </Text>
            ) : null}
            {application.storeId ? (
              <Button
                variant="secondary"
                full
                onPress={() =>
                  router.push({ pathname: '/(tabs)/(profile)/shops/[id]', params: { id: application.storeId as string } })
                }
              >
                {t('adminApplications.card.openStore')}
              </Button>
            ) : null}
          </Section>
        ) : null}

        {pending ? (
          <View className="gap-2.5">
            {!application.canApprove && application.blockReason && application.blockReason !== 'NOT_PENDING' ? (
              <Text className="font-onest text-xs text-muted text-center">
                {t(`adminApplications.block.${application.blockReason}`)}
              </Text>
            ) : null}
            <Button variant="accent" size="lg" full disabled={!application.canApprove} onPress={approve}>
              {t('adminApplications.card.approve')}
            </Button>
            <Button variant="danger" size="lg" full onPress={() => setRejectOpen(true)}>
              {t('adminApplications.card.reject')}
            </Button>
          </View>
        ) : null}
      </ScrollView>

      <RejectApplicationSheet
        application={application}
        isOpen={rejectOpen}
        onClose={() => setRejectOpen(false)}
        onRejected={onRejected}
      />
    </SafeAreaView>
  );
}
