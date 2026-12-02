import { api } from '@/api/axios-instance';
import { isAxiosError } from 'axios';
import type {
  ApplicationErrorInfo,
  ApplicationStatusView,
  CreateApplicationPayload,
  CreatedApplication,
  UpdateApplicationPayload,
} from './store-application.types';

const BASE_URL = '/public/store-applications';
const STATUS_TOKEN_HEADER = 'X-Status-Token';

/** Public API (no account yet): the status of an application is read and edited with its token. */
export const storeApplicationService = {
  /** POST — 201 {id, number, statusToken, botLink}; 409 APPLICATION_PENDING / LOGIN_TAKEN */
  create: async (payload: CreateApplicationPayload): Promise<CreatedApplication> => {
    const response = await api.post<CreatedApplication>(BASE_URL, payload);
    return response.data;
  },

  /** GET — 404 for an unknown id or a wrong token */
  getStatus: async (id: string, statusToken: string): Promise<ApplicationStatusView> => {
    const response = await api.get<ApplicationStatusView>(`${BASE_URL}/${id}`, {
      headers: { [STATUS_TOKEN_HEADER]: statusToken },
    });
    return response.data;
  },

  /** PATCH — fix a rejected application; it goes back to PENDING (the number stays) */
  update: async (
    id: string,
    statusToken: string,
    payload: UpdateApplicationPayload,
  ): Promise<ApplicationStatusView> => {
    const response = await api.patch<ApplicationStatusView>(`${BASE_URL}/${id}`, payload, {
      headers: { [STATUS_TOKEN_HEADER]: statusToken },
    });
    return response.data;
  },
};

/** `code` and login suggestions of a 409 answer; `code` is null for any other error */
export function applicationErrorInfo(error: unknown): ApplicationErrorInfo {
  if (!isAxiosError<{ code?: string; suggestions?: string[] }>(error) || error.response?.status !== 409) {
    return { code: null, suggestions: [] };
  }
  const data = error.response.data;
  return {
    code: typeof data?.code === 'string' ? data.code : null,
    suggestions: Array.isArray(data?.suggestions) ? data.suggestions.filter((s) => typeof s === 'string') : [],
  };
}
