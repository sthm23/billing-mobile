import type { StaffRole } from '@/models/user.model';
import type { NewStoreAttribute } from '@/services/admin-store';
import type { ApplicationField, ApplicationStatus, BusinessKind } from '@/services/store-application';

/** Admin review of store applications (backend `/admin/store-applications`, docs/store-registration/PLAN.md). */

export interface AdminApplicationListParams {
  pageSize?: number;
  currentPage?: number;
  search?: string;
  status?: ApplicationStatus;
}

/** GET /admin/store-applications row; dates are ISO strings */
export interface AdminApplicationListItem {
  id: string;
  number: number;
  status: ApplicationStatus;
  storeName: string;
  businessKind: BusinessKind;
  /** Region code, see `screens/register/register-constants.ts` */
  city: string;
  ownerFullName: string;
  ownerPhone: string;
  createdAt: string;
  reviewedAt: string | null;
  /** The phone was confirmed in the platform bot */
  phoneVerified: boolean;
  /** The applicant opened the bot (an answer can reach them) */
  botLinked: boolean;
}

export interface AdminApplicationCounts {
  total: number;
  pending: number;
  approved: number;
  rejected: number;
}

export interface AdminApplicationListResponse {
  currentPage: number;
  pageSize: number;
  total: number;
  data: AdminApplicationListItem[];
  /** Over all applications, before the status filter / search */
  counts: AdminApplicationCounts;
}

/** What the account found by the applicant's phone is */
export type ApplicationAccountState = 'NEW' | 'CUSTOMER' | 'CUSTOMER_WITH_LOGIN' | 'STAFF' | 'ADMIN';

/** Why «Одобрить» is off; null = it can be approved */
export type ApprovalBlock = 'NOT_PENDING' | 'ADMIN' | 'STAFF' | 'HAS_LOGIN' | 'PHONE_NOT_VERIFIED';

export type ApplicationUserOutcome = 'CREATED' | 'UPGRADED_CUSTOMER';

/** GET /admin/store-applications/:id */
export interface AdminApplicationDetails extends AdminApplicationListItem {
  address: string;
  inn: string | null;
  comment: string | null;
  /** The login asked for by the applicant */
  login: string;
  /** The login already belongs to another account: pick another on approval */
  loginTaken: boolean;
  rejection: { reason: string | null; fields: ApplicationField[] } | null;
  storeId: string | null;
  userOutcome: ApplicationUserOutcome | null;
  account: {
    state: ApplicationAccountState;
    /** The store of the employee found by the phone */
    store: { id: string; name: string; role: StaffRole } | null;
    /** Orders of the customer found by the phone */
    customerOrders: number | null;
  };
  canApprove: boolean;
  blockReason: ApprovalBlock | null;
}

/** How the answer reached the applicant (backend `ApplicantNotice`) */
export type ApplicantNotice = 'SENT' | 'NO_CHAT' | 'FAILED';

/** The decision (approve / reject) plus how the applicant was told */
export interface AdminApplicationDecision extends AdminApplicationDetails {
  applicantNotice: ApplicantNotice;
}

/** POST /admin/store-applications/:id/approve — the «New store» form without an owner */
export interface ApproveApplicationPayload {
  name: string;
  categoryId: string;
  address?: string;
  inn?: string;
  note?: string;
  warehouseName: string;
  brandNames?: string[];
  attributeIds?: string[];
  newAttributes?: NewStoreAttribute[];
  salesEnabled: boolean;
  rentalEnabled: boolean;
  /** Another login than the one in the application */
  login?: string;
}

/** POST /admin/store-applications/:id/reject */
export interface RejectApplicationPayload {
  reason: string;
  fields?: ApplicationField[];
}

/** Business `code` of the 409 answers of approve / reject */
export const APPROVAL_ERROR = {
  NOT_PENDING: 'APPLICATION_NOT_PENDING',
  ACCOUNT_NOT_ELIGIBLE: 'ACCOUNT_NOT_ELIGIBLE',
  LOGIN_TAKEN: 'LOGIN_TAKEN',
} as const;

export interface ApprovalErrorInfo {
  code: string | null;
  /** Why the account is not eligible (`ACCOUNT_NOT_ELIGIBLE`) */
  reason: ApprovalBlock | null;
}
