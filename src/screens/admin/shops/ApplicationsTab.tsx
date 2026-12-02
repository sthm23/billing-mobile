import { Button, Chip, Pressable, SearchField, Spinner, Text } from '@/components/base';
import { StatusBadge } from '@/components/base/StatusBadge';
import { SafeAreaView } from '@/components/base/SafeAreaView';
import { EmptyState } from '@/components/common';
import { useDebounce } from '@/hooks/use-debounce';
import { useRefreshControl } from '@/hooks/use-refresh-control';
import { useTheme } from '@/hooks/use-theme';
import { isAdmin } from '@/libs/roles';
import { useAuth } from '@/provider/AuthProvider';
import { regionLabel } from '@/screens/register/register-constants';
import { formatPhone } from '@/screens/profile/staff/staff-format';
import {
  useAdminApplicationsInfinite,
  type AdminApplicationCounts,
  type AdminApplicationListItem,
} from '@/services/admin-store-application';
import type { ApplicationStatus } from '@/services/store-application';
import { DEBOUNCE_TIME_MS } from '@/services/product/product.queries';
import { router } from 'expo-router';
import { ClipboardList, Search, ShieldX, WifiOff } from 'lucide-react-native';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { FlatList, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { applicationBadge, applicationDateTime, applicationNo } from './application-format';
import { ShopsTopBar, type ShopsTab } from './ShopsTopBar';

const STATUS_FILTERS: (ApplicationStatus | undefined)[] = ['PENDING', 'APPROVED', 'REJECTED', undefined];
const SKELETONS = [1, 2, 3, 4];

function countOf(counts: AdminApplicationCounts | undefined, status: ApplicationStatus | undefined): string {
  if (!counts) return '·';
  if (!status) return String(counts.total);

  return String({ PENDING: counts.pending, APPROVED: counts.approved, REJECTED: counts.rejected }[status]);
}

/** Row of the list: number + store + status, owner and phone, kind · city, date, phone / bot marks */
function ApplicationRow({ application, onPress }: { application: AdminApplicationListItem; onPress: () => void }) {
  const { t, i18n } = useTranslation();
  const badge = applicationBadge(application.status, t);

  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${applicationNo(application.number)} ${application.storeName}`}
      className="bg-card rounded-[20px] px-3.5 py-3 gap-1.5 active:opacity-80"
    >
      <View className="flex-row items-center gap-2">
        <Text className="font-onest-semibold text-xs text-muted">{applicationNo(application.number)}</Text>
        <Text className="flex-1 min-w-0 font-onest-bold text-base text-ink" numberOfLines={1}>
          {application.storeName}
        </Text>
        <StatusBadge label={badge.label} tone={badge.tone} />
      </View>
      <Text className="font-onest text-xs leading-4 text-soft" numberOfLines={1}>
        {`${application.ownerFullName} · ${formatPhone(application.ownerPhone)}`}
      </Text>
      <Text className="font-onest text-xs leading-4 text-muted" numberOfLines={1}>
        {`${t(`register.kinds.${application.businessKind}`)} · ${regionLabel(application.city, i18n.language)}`}
      </Text>
      <View className="flex-row items-center gap-1.5 flex-wrap">
        {application.status === 'PENDING' ? (
          application.phoneVerified ? (
            <StatusBadge label={t('adminApplications.phoneVerified')} tone="ok" />
          ) : (
            <StatusBadge
              label={application.botLinked ? t('adminApplications.phoneWaiting') : t('adminApplications.botNotLinked')}
              tone="warn"
            />
          )
        ) : null}
        <View className="flex-1" />
        <Text className="font-onest text-[11px] text-muted">{applicationDateTime(application.createdAt)}</Text>
      </View>
    </Pressable>
  );
}

function ApplicationSkeleton() {
  return (
    <View className="bg-card rounded-[20px] px-3.5 py-3 gap-2">
      <View className="flex-row justify-between">
        <View className="w-[50%] h-3.5 rounded-pill bg-sunken" />
        <View className="w-16 h-[18px] rounded-pill bg-sunken" />
      </View>
      <View className="w-[75%] h-2.5 rounded-pill bg-sunken" />
      <View className="w-[40%] h-2.5 rounded-pill bg-sunken" />
    </View>
  );
}

/**
 * Tab «Заявки» of the admin stores screen: applications of new stores (self-registration,
 * docs/store-registration/PLAN.md). The queue («На проверке») is the default view, oldest first;
 * search by store, owner, phone or the number («A-1042»); pages of 10.
 */
export function ApplicationsTab({ onTab }: { onTab: (tab: ShopsTab) => void }) {
  const { t } = useTranslation();
  const colors = useTheme();
  const insets = useSafeAreaInsets();
  const { user } = useAuth();
  const admin = isAdmin(user);

  const [search, setSearch] = useState('');
  const [status, setStatus] = useState<ApplicationStatus | undefined>('PENDING');
  const debouncedSearch = useDebounce(search, DEBOUNCE_TIME_MS).trim();

  const query = useAdminApplicationsInfinite({ search: debouncedSearch || undefined, status }, admin);
  const refreshControl = useRefreshControl(query.refetch);
  const pages = query.data?.pages;
  const applications = useMemo(() => pages?.flatMap((p) => p.data) ?? [], [pages]);
  const first = pages?.[0];
  const counts = first?.counts;
  const rest = Math.max((first?.total ?? 0) - applications.length, 0);

  const isLoading = query.isLoading;
  const isError = query.isError && !first;
  const noApplications = !!counts && counts.total === 0;
  const filtered = !!debouncedSearch || status !== 'PENDING';

  const topBar = <ShopsTopBar tab="requests" onTab={onTab} admin={admin} />;

  if (!admin) {
    return (
      <SafeAreaView edges={['top']} className="flex-1 bg-bg">
        <View className="px-4 pt-2 pb-3">{topBar}</View>
        <EmptyState icon={ShieldX} message={t('adminShops.noAccess')} />
      </SafeAreaView>
    );
  }

  const header = (
    <View className="gap-3 pb-1">
      {topBar}
      <View className="gap-0.5">
        <Text className="type-title text-ink" accessibilityRole="header">{t('adminApplications.title')}</Text>
        <Text className="font-onest text-[13px] text-muted">
          {isLoading
            ? t('adminShops.loading')
            : isError
              ? t('adminShops.offline')
              : t('adminApplications.subtitle', { count: counts?.pending ?? 0 })}
        </Text>
      </View>
      <SearchField value={search} onChangeText={setSearch} placeholder={t('adminApplications.search')} />
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }}>
        {STATUS_FILTERS.map((s) => (
          <Chip
            key={s ?? 'all'}
            label={`${t(`adminApplications.filter.${s ?? 'all'}`)} · ${countOf(counts, s)}`}
            selected={status === s}
            onPress={() => setStatus(s)}
          />
        ))}
      </ScrollView>
    </View>
  );

  const resetFilters = () => {
    setSearch('');
    setStatus('PENDING');
  };

  const message = isError
    ? {
        icon: WifiOff,
        title: t('adminShops.errorTitle'),
        text: t('adminShops.errorText'),
        action: <Button onPress={() => void query.refetch()}>{t('adminShops.retry')}</Button>,
      }
    : noApplications
      ? { icon: ClipboardList, title: t('adminApplications.emptyTitle'), text: t('adminApplications.emptyText'), action: null }
      : status === 'PENDING' && !debouncedSearch
        ? { icon: ClipboardList, title: t('adminApplications.queueEmptyTitle'), text: t('adminApplications.queueEmptyText'), action: null }
        : {
            icon: Search,
            title: t('adminShops.notFoundTitle'),
            text: debouncedSearch
              ? t('adminShops.notFoundText', { query: debouncedSearch })
              : t('adminShops.notFoundFilters'),
            action: filtered ? <Button onPress={resetFilters}>{t('adminShops.resetSearch')}</Button> : null,
          };

  return (
    <SafeAreaView edges={['top']} className="flex-1 bg-bg">
      <FlatList
        data={isLoading || isError ? [] : applications}
        keyExtractor={(application) => application.id}
        renderItem={({ item }) => (
          <ApplicationRow
            application={item}
            onPress={() => router.push({ pathname: '/(tabs)/(profile)/shops/application/[id]', params: { id: item.id } })}
          />
        )}
        ListHeaderComponent={header}
        ListEmptyComponent={
          isLoading ? (
            <View className="gap-2" accessibilityLabel={t('adminShops.loading')}>
              {SKELETONS.map((i) => <ApplicationSkeleton key={i} />)}
            </View>
          ) : (
            <EmptyState card icon={message.icon} message={message.title} description={message.text}>
              {message.action}
            </EmptyState>
          )
        }
        ListFooterComponent={
          query.isFetchingNextPage ? (
            <View className="flex-row items-center justify-center gap-2.5 p-3">
              <Spinner size="sm" color={colors.ink} />
              <Text className="font-onest text-[13px] text-muted">
                {t('adminShops.loadingMore', { count: Math.min(rest, 10), total: rest })}
              </Text>
            </View>
          ) : null
        }
        onEndReached={() => {
          if (query.hasNextPage && !query.isFetchingNextPage) void query.fetchNextPage();
        }}
        onEndReachedThreshold={0.4}
        refreshControl={refreshControl}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ flexGrow: 1, paddingHorizontal: 16, paddingTop: 8, paddingBottom: insets.bottom + 24, gap: 8 }}
      />
    </SafeAreaView>
  );
}
