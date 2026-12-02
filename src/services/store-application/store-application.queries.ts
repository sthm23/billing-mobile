import { applicationStore, type SavedApplication } from '@/libs/application-storage';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { isAxiosError } from 'axios';
import { storeApplicationService } from './store-application.service';
import type { CreateApplicationPayload, UpdateApplicationPayload } from './store-application.types';

/** The status screen asks again every 30 s while the answer is awaited (the backend allows 60 / min) */
export const APPLICATION_POLL_MS = 30_000;

export const storeApplicationQueryKeys = {
  all: () => ['storeApplication'] as const,
  status: (id: string) => [...storeApplicationQueryKeys.all(), 'status', id] as const,
};

/**
 * Status of the application saved on this device. A 404 means the saved token no longer works
 * (the application is gone): the saved copy is dropped. Not retried on 4xx.
 */
export const useStoreApplicationStatus = (saved: SavedApplication | null, options: { poll?: boolean } = {}) =>
  useQuery({
    queryKey: storeApplicationQueryKeys.status(saved?.id ?? ''),
    enabled: !!saved,
    queryFn: async () => {
      if (!saved) throw new Error('No saved application');
      try {
        return await storeApplicationService.getStatus(saved.id, saved.token);
      } catch (error) {
        if (isAxiosError(error) && error.response?.status === 404) await applicationStore.clear();
        throw error;
      }
    },
    // Approved is final; the rest is waited for
    refetchInterval: (query) =>
      options.poll && query.state.data?.status !== 'APPROVED' ? APPLICATION_POLL_MS : false,
    refetchOnWindowFocus: !!options.poll,
    retry: (count, error) => !(isAxiosError(error) && !!error.response && error.response.status < 500) && count < 2,
  });

/** Sends the application and keeps its id + token on this device */
export const useCreateStoreApplication = () =>
  useMutation({
    mutationFn: async (payload: CreateApplicationPayload) => {
      const created = await storeApplicationService.create(payload);
      await applicationStore.save({ id: created.id, token: created.statusToken });
      return created;
    },
  });

/** «Fix the application» (rejected → PENDING) */
export const useUpdateStoreApplication = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, token, payload }: { id: string; token: string; payload: UpdateApplicationPayload }) =>
      storeApplicationService.update(id, token, payload),
    onSuccess: (view) => {
      queryClient.setQueryData(storeApplicationQueryKeys.status(view.id), view);
    },
  });
};
