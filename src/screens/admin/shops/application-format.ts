import type { StatusTone } from '@/components/base/StatusBadge';
import { formatDate, formatTime } from '@/libs/date';
import type { ApplicantNotice } from '@/services/admin-store-application';
import type { ApplicationStatus } from '@/services/store-application';
import type { TFunction } from 'i18next';

/** «A-1042» — the number the applicant sees (same on the status screen and in Telegram) */
export function applicationNo(number: number): string {
  return `A-${number}`;
}

/** Badge of an application: На проверке / Одобрена / Отклонена */
export function applicationBadge(status: ApplicationStatus, t: TFunction): { label: string; tone: StatusTone } {
  const tone: StatusTone = status === 'PENDING' ? 'warn' : status === 'APPROVED' ? 'ok' : 'err';

  return { label: t(`adminApplications.status.${status}`), tone };
}

/** A warning when the applicant could not be told about the decision; null when the message was sent */
export function applicantNoticeMessage(notice: ApplicantNotice, t: TFunction): string | null {
  return notice === 'SENT' ? null : t(`adminApplications.notice.${notice}`);
}

/** «02.12.2026, 14:05» */
export function applicationDateTime(iso: string): string {
  return `${formatDate(iso)}, ${formatTime(iso)}`;
}
