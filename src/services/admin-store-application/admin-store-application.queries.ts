import {
  keepPreviousData,
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
  type UseQueryResult,
} from '@tanstack/react-query';
import { adminStoreQueryKeys } from '@/services/admin-store';
import { adminStoreApplicationService } from './admin-store-application.service';
import type {
  AdminApplicationCounts,
  AdminApplicationDecision,
  AdminApplicationDetails,
  AdminApplicationListParams,
  AdminApplicationListResponse,
  ApproveApplicationPayload,
  RejectApplicationPayload,
} from './admin-store-application.types';

/** Page size of the applications list */
export const ADMIN_APPLICATIONS_PAGE_SIZE = 10;

export const adminApplicationQueryKeys = {
  all: () => ['adminStoreApplications'] as const,
  lists: () => [...adminApplicationQueryKeys.all(), 'list'] as const,
  list: (params: Omit<AdminApplicationListParams, 'currentPage'>) =>
    [...adminApplicationQueryKeys.lists(), params] as const,
  counts: () => [...adminApplicationQueryKeys.all(), 'counts'] as const,
  byId: (id: string) => [...adminApplicationQueryKeys.all(), 'byId', id] as const,
};

/** Application list pages (status filter / search from the backend). */
export const useAdminApplicationsInfinite = (
  params: Omit<AdminApplicationListParams, 'currentPage' | 'pageSize'>,
  enabled = true,
) =>
  useInfiniteQuery({
    enabled,
    queryKey: adminApplicationQueryKeys.list(params),
    queryFn: ({ pageParam }) =>
      adminStoreApplicationService.getApplications({
        ...params,
        pageSize: ADMIN_APPLICATIONS_PAGE_SIZE,
        currentPage: pageParam,
      }),
    initialPageParam: 1,
    getNextPageParam: (last: AdminApplicationListResponse) =>
      last.currentPage * last.pageSize < last.total ? Number(last.currentPage) + 1 : undefined,
    placeholderData: keepPreviousData,
    refetchOnWindowFocus: false,
  });

/** Counts only: the badge of the «Заявки» tab and the status chips */
export const useAdminApplicationCounts = (enabled: boolean): UseQueryResult<AdminApplicationCounts> =>
  useQuery({
    enabled,
    queryKey: adminApplicationQueryKeys.counts(),
    queryFn: adminStoreApplicationService.getCounts,
    refetchOnWindowFocus: false,
  });

export const useAdminApplication = (
  id: string | undefined,
  enabled = true,
): UseQueryResult<AdminApplicationDetails> =>
  useQuery({
    enabled: enabled && Boolean(id),
    queryKey: adminApplicationQueryKeys.byId(id ?? ''),
    queryFn: () => adminStoreApplicationService.getApplication(id as string),
    refetchOnWindowFocus: false,
  });

/** Keeps the decided card and refreshes the lists and counts. */
function useDecisionMutation<TVars extends { id: string }>(
  mutationFn: (vars: TVars) => Promise<AdminApplicationDecision>,
  alsoStores: boolean,
) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn,
    onSuccess: ({ applicantNotice: _notice, ...application }) => {
      queryClient.setQueryData(adminApplicationQueryKeys.byId(application.id), application);
      void queryClient.invalidateQueries({ queryKey: adminApplicationQueryKeys.lists() });
      void queryClient.invalidateQueries({ queryKey: adminApplicationQueryKeys.counts() });
      if (alsoStores) {
        // A store (and maybe new brands / attributes) was created
        void queryClient.invalidateQueries({ queryKey: adminStoreQueryKeys.lists() });
        void queryClient.invalidateQueries({ queryKey: [...adminStoreQueryKeys.all(), 'catalog'] });
      }
    },
  });
}

export const useApproveApplication = () =>
  useDecisionMutation(
    ({ id, ...payload }: ApproveApplicationPayload & { id: string }) =>
      adminStoreApplicationService.approve(id, payload),
    true,
  );

export const useRejectApplication = () =>
  useDecisionMutation(
    ({ id, ...payload }: RejectApplicationPayload & { id: string }) =>
      adminStoreApplicationService.reject(id, payload),
    false,
  );
