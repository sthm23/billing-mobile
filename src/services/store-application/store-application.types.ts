/** Public self-registration of a store (backend `/public/store-applications`, docs/store-registration/PLAN.md). */

export type BusinessKind = 'CLOTHES' | 'TOOLS' | 'BUILDING' | 'RENTAL' | 'FOOD' | 'OTHER';

export type ApplicationStatus = 'PENDING' | 'APPROVED' | 'REJECTED';

/** Form fields an admin can ask the applicant to fix (`rejection.fields`) */
export type ApplicationField =
  | 'storeName'
  | 'businessKind'
  | 'city'
  | 'address'
  | 'inn'
  | 'ownerFullName'
  | 'ownerPhone'
  | 'login'
  | 'password'
  | 'comment';

/** POST body; `ownerPhone` is «+998» and 9 digits */
export interface CreateApplicationPayload {
  storeName: string;
  businessKind: BusinessKind;
  /** Region code, see `register-constants.ts` */
  city: string;
  address: string;
  inn?: string;
  ownerFullName: string;
  ownerPhone: string;
  login: string;
  password: string;
  comment?: string;
}

/** PATCH body of a rejected application; no `password` = keep the old one, `''` clears inn / comment */
export type UpdateApplicationPayload = Partial<CreateApplicationPayload>;

/** POST answer. The token is shown once — the device keeps it (`application-storage`) */
export interface CreatedApplication {
  id: string;
  number: number;
  statusToken: string;
  botLink: string;
}

/** Prefill of «fix the application» (rejected only; never the password) */
export interface ApplicationForm {
  storeName: string;
  businessKind: BusinessKind;
  city: string;
  address: string;
  inn: string | null;
  ownerFullName: string;
  ownerPhone: string;
  login: string;
  comment: string | null;
}

/** GET answer (needs the status token) */
export interface ApplicationStatusView {
  id: string;
  number: number;
  status: ApplicationStatus;
  storeName: string;
  ownerFullName: string;
  createdAt: string;
  reviewedAt: string | null;
  /** The phone was confirmed in the bot */
  phoneVerified: boolean;
  /** The applicant opened the bot (the answer comes to Telegram) */
  botLinked: boolean;
  /** Not given once approved */
  botLink: string | null;
  rejection: { reason: string | null; fields: ApplicationField[] } | null;
  /** The login to sign in with (approved only) */
  login: string | null;
  form: ApplicationForm | null;
}

/** Business `code` of the 409 answers */
export const APPLICATION_ERROR = {
  /** The phone already has an application under review (no token is given) */
  PENDING: 'APPLICATION_PENDING',
  LOGIN_TAKEN: 'LOGIN_TAKEN',
  NOT_EDITABLE: 'APPLICATION_NOT_EDITABLE',
} as const;

export interface ApplicationErrorInfo {
  code: string | null;
  /** Free logins to offer (LOGIN_TAKEN) */
  suggestions: string[];
}
