import type { StatusTone } from '@/components/base';
import { getApiErrorMessage } from '@/libs/api-error';
import { formatDate, formatTime } from '@/libs/date';
import {
  INSUFFICIENT_STOCK,
  ITEMS_UNAVAILABLE,
  ONLINE_ORDER_ALREADY_HANDLED,
  RENTAL_NOT_AVAILABLE,
  type ConfirmErrorBody,
  type OnlineOrderStatus,
  type StockShortage,
} from '@/services/telegram-shop';
import { formatLocalDay } from '@/screens/rental/rental-format';
import { isAxiosError } from 'axios';
import type { TFunction } from 'i18next';

const STATUS_TONE: Record<OnlineOrderStatus, StatusTone> = {
  NEW: 'warn',
  CONFIRMED: 'ok',
  REJECTED: 'neutral',
};

/** Badge of a request: «Новая» (needs attention), «Принята», «Отклонена». */
export function statusBadge(status: OnlineOrderStatus, t: TFunction): { label: string; tone: StatusTone } {
  return { label: t(`onlineOrders.status${status}`), tone: STATUS_TONE[status] };
}

/** «27.11.2026 14:05» */
export function formatDateTime(iso: string): string {
  return `${formatDate(iso)} ${formatTime(iso)}`;
}

/** `tel:` link of a phone typed in any format. */
export function telUrl(phone: string): string {
  return `tel:${phone.replace(/[^\d+]/g, '')}`;
}

/** «Strapela 6: нужно 2, есть 1» */
export function shortageText(line: Partial<StockShortage>, t: TFunction, rental = false): string {
  return t(rental ? 'onlineOrders.shortageRental' : 'onlineOrders.shortage', {
    label: line.label ?? '',
    requested: line.requested ?? 0,
    available: line.available ?? 0,
  });
}

/** What kind of failure the confirm call reported (UX only: the backend decided). */
export type ConfirmFailure = 'already-handled' | 'stock' | 'items' | 'busy' | 'other';

/** «14 мая – 17 мая · 3 дн.» of a rental request (days come from the backend). */
export function rentalPeriodText(
  item: { startDate: string | null; endDate: string | null; plannedDays: number | null },
  language: string,
  t: TFunction
): string {
  if (!item.startDate || !item.endDate) return '';
  const range = `${formatLocalDay(item.startDate, language)} – ${formatLocalDay(item.endDate, language)}`;

  return item.plannedDays ? `${range} · ${t('onlineOrders.days', { count: item.plannedDays })}` : range;
}

export function confirmErrorBody(error: unknown): ConfirmErrorBody | undefined {
  return isAxiosError<ConfirmErrorBody>(error) ? error.response?.data : undefined;
}

export function confirmFailure(error: unknown): ConfirmFailure {
  switch (confirmErrorBody(error)?.code) {
    case ONLINE_ORDER_ALREADY_HANDLED:
      return 'already-handled';
    case INSUFFICIENT_STOCK:
      return 'stock';
    case ITEMS_UNAVAILABLE:
      return 'items';
    case RENTAL_NOT_AVAILABLE:
      return 'busy';
    default:
      return 'other';
  }
}

/** Message under the confirm button: what is missing, or the backend's own text. */
export function confirmErrorMessage(error: unknown, t: TFunction): string {
  const body = confirmErrorBody(error);
  const failure = confirmFailure(error);
  if (failure === 'already-handled') return t('onlineOrders.alreadyHandled');
  if (failure === 'busy') return t('onlineOrders.rentalBusy');
  if (failure === 'stock' && body?.lines?.length) {
    return [t('onlineOrders.stockFailed'), ...body.lines.map((line) => shortageText(line, t))].join('\n');
  }

  return getApiErrorMessage(error, t('onlineOrders.confirmFailed'));
}
