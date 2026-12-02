import type { ApplicationField, BusinessKind } from '@/services/store-application';

/** Same rules as the backend DTO (POST /public/store-applications) — UX only, the backend decides */
export const LOGIN_PATTERN = /^[A-Za-z0-9._]{3,40}$/;
export const INN_DIGITS = 9;
export const MIN_PASSWORD = 8;
export const MAX_PASSWORD = 100;

/** «Вид бизнеса» chips of the form, in the order of the design */
export const BUSINESS_KINDS: BusinessKind[] = ['CLOTHES', 'TOOLS', 'BUILDING', 'RENTAL', 'FOOD', 'OTHER'];

/**
 * Regions of Uzbekistan — the codes of the backend `uz-regions.ts` (the backend rejects any other
 * code). Names: Russian, and Uzbek for the Uzbek interface.
 */
export const REGIONS: { code: string; ru: string; uz: string }[] = [
  { code: 'tashkent_city', ru: 'город Ташкент', uz: 'Toshkent shahri' },
  { code: 'tashkent_region', ru: 'Ташкентская область', uz: 'Toshkent viloyati' },
  { code: 'andijan', ru: 'Андижанская область', uz: 'Andijon viloyati' },
  { code: 'bukhara', ru: 'Бухарская область', uz: 'Buxoro viloyati' },
  { code: 'fergana', ru: 'Ферганская область', uz: 'Fargʻona viloyati' },
  { code: 'jizzakh', ru: 'Джизакская область', uz: 'Jizzax viloyati' },
  { code: 'khorezm', ru: 'Хорезмская область', uz: 'Xorazm viloyati' },
  { code: 'namangan', ru: 'Наманганская область', uz: 'Namangan viloyati' },
  { code: 'navoi', ru: 'Навоийская область', uz: 'Navoiy viloyati' },
  { code: 'kashkadarya', ru: 'Кашкадарьинская область', uz: 'Qashqadaryo viloyati' },
  { code: 'karakalpakstan', ru: 'Республика Каракалпакстан', uz: 'Qoraqalpogʻiston Respublikasi' },
  { code: 'samarkand', ru: 'Самаркандская область', uz: 'Samarqand viloyati' },
  { code: 'surkhandarya', ru: 'Сурхандарьинская область', uz: 'Surxondaryo viloyati' },
  { code: 'syrdarya', ru: 'Сырдарьинская область', uz: 'Sirdaryo viloyati' },
];

export const DEFAULT_REGION = 'tashkent_city';

/** Name of a region for the interface language (Russian for everything but Uzbek) */
export function regionLabel(code: string, language: string): string {
  const region = REGIONS.find((r) => r.code === code);
  if (!region) return code;
  return language.toLowerCase().startsWith('uz') ? region.uz : region.ru;
}

/** The platform bot that confirms the phone and answers the applicant (no @) */
export const BOT_USERNAME = 'sthm23_bot';

/** Support group shown on a rejected application */
export const SUPPORT_URL = 'https://t.me/sthm23_support';

/** Form field → the label key under `register.fields.*` (used to mark what the admin asked to fix) */
export const FIELD_LABEL_KEYS: Record<ApplicationField, string> = {
  storeName: 'register.fields.storeName',
  businessKind: 'register.fields.businessKind',
  city: 'register.fields.city',
  address: 'register.fields.address',
  inn: 'register.fields.inn',
  ownerFullName: 'register.fields.ownerFullName',
  ownerPhone: 'register.fields.phone',
  login: 'register.fields.login',
  password: 'register.fields.password',
  comment: 'register.fields.comment',
};
