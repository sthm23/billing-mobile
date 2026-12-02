import { api } from '@/api/axios-instance';
import { isAxiosError } from 'axios';
import type {
  AdminApplicationCounts,
  AdminApplicationDecision,
  AdminApplicationDetails,
  AdminApplicationListParams,
  AdminApplicationListResponse,
  ApprovalBlock,
  ApprovalErrorInfo,
  ApproveApplicationPayload,
  RejectApplicationPayload,
} from './admin-store-application.types';

const BASE_URL = '/admin/store-applications';

/** Review of store applications — platform ADMIN only (backend `AdminGuard`). */
export const adminStoreApplicationService = {
  /** GET /admin/store-applications — status filter, search, pages, counts */
  getApplications: async (params: AdminApplicationListParams): Promise<AdminApplicationListResponse> => {
    const response = await api.get<AdminApplicationListResponse>(BASE_URL, { params });
    return response.data;
  },

  /** GET /admin/store-applications/counts — for the badge of the tab */
  getCounts: async (): Promise<AdminApplicationCounts> => {
    const response = await api.get<AdminApplicationCounts>(`${BASE_URL}/counts`);
    return response.data;
  },

  /** GET /admin/store-applications/:id — the card with the pre-flight state of the applicant's account */
  getApplication: async (id: string): Promise<AdminApplicationDetails> => {
    const response = await api.get<AdminApplicationDetails>(`${BASE_URL}/${id}`);
    return response.data;
  },

  /** POST /admin/store-applications/:id/approve — creates the store + owner in one transaction */
  approve: async (id: string, payload: ApproveApplicationPayload): Promise<AdminApplicationDecision> => {
    const response = await api.post<AdminApplicationDecision>(`${BASE_URL}/${id}/approve`, payload);
    return response.data;
  },

  /** POST /admin/store-applications/:id/reject */
  reject: async (id: string, payload: RejectApplicationPayload): Promise<AdminApplicationDecision> => {
    const response = await api.post<AdminApplicationDecision>(`${BASE_URL}/${id}/reject`, payload);
    return response.data;
  },
};

/** Business `code` (and `reason`) of a 409 answer of approve / reject */
export function approvalErrorInfo(error: unknown): ApprovalErrorInfo {
  if (!isAxiosError<{ code?: unknown; reason?: unknown }>(error) || error.response?.status !== 409) {
    return { code: null, reason: null };
  }
  const { code, reason } = error.response.data ?? {};

  return {
    code: typeof code === 'string' ? code : null,
    reason: typeof reason === 'string' ? (reason as ApprovalBlock) : null,
  };
}
