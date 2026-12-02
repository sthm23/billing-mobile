import { Button, Chip, IconButton, Text, toast } from '@/components/base';
import { Sheet, SheetTextInput } from '@/components/base/Sheet';
import { useTheme } from '@/hooks/use-theme';
import { getApiErrorMessage } from '@/libs/api-error';
import { FIELD_LABEL_KEYS } from '@/screens/register/register-constants';
import {
  APPROVAL_ERROR,
  approvalErrorInfo,
  useRejectApplication,
  type AdminApplicationDecision,
  type AdminApplicationDetails,
} from '@/services/admin-store-application';
import type { ApplicationField } from '@/services/store-application';
import { X } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import { applicationNo } from './application-format';

const MAX_REASON = 500;
const INPUT_CLASS = 'min-h-[88px] px-4 py-3 rounded-2xl bg-sunken font-onest text-base text-ink';

/** Fields the applicant can be asked to fix (backend `REJECT_FIELDS`), in the order of the form */
const FIELDS: ApplicationField[] = [
  'storeName',
  'businessKind',
  'city',
  'address',
  'inn',
  'ownerFullName',
  'ownerPhone',
  'login',
  'password',
  'comment',
];

/**
 * «Отклонить заявку»: the reason (shown to the applicant in the app and in Telegram) and the
 * fields to fix (highlighted in the applicant's edit form).
 */
export function RejectApplicationSheet({
  application,
  isOpen,
  onClose,
  onRejected,
}: {
  application: AdminApplicationDetails;
  isOpen: boolean;
  onClose: () => void;
  onRejected: (decision: AdminApplicationDecision) => void;
}) {
  const { t } = useTranslation();
  const colors = useTheme();
  const reject = useRejectApplication();
  const [reason, setReason] = useState('');
  const [fields, setFields] = useState<ApplicationField[]>([]);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setReason('');
    setFields([]);
    setError(null);
  }, [isOpen]);

  const toggle = (field: ApplicationField) =>
    setFields((list) => (list.includes(field) ? list.filter((f) => f !== field) : [...list, field]));

  const trimmed = reason.trim();
  const submit = () => {
    setError(null);
    reject.mutate(
      { id: application.id, reason: trimmed, fields },
      {
        onSuccess: (decision) => {
          onRejected(decision);
          onClose();
        },
        onError: (e) =>
          setError(
            approvalErrorInfo(e).code === APPROVAL_ERROR.NOT_PENDING
              ? t('adminApplications.errors.notPending')
              : getApiErrorMessage(e, t('adminApplications.errors.rejectFailed')),
          ),
      },
    );
  };

  return (
    <Sheet isOpen={isOpen} onClose={onClose}>
      <View className="px-4 pt-1 pb-3 gap-3.5">
        <View className="flex-row items-start gap-2">
          <View className="flex-1 min-w-0 gap-0.5">
            <Text className="type-title text-ink" accessibilityRole="header">{t('adminApplications.reject.title')}</Text>
            <Text className="font-onest text-[13px] text-muted" numberOfLines={2}>
              {`${applicationNo(application.number)} · ${application.storeName}`}
            </Text>
          </View>
          <IconButton icon={X} variant="sunken" accessibilityLabel={t('common.close')} onPress={onClose} />
        </View>

        <View className="gap-1.5">
          <Text className="font-onest-semibold text-[13px] text-soft">{t('adminApplications.reject.reason')}</Text>
          <SheetTextInput
            value={reason}
            onChangeText={setReason}
            placeholder={t('adminApplications.reject.reasonPlaceholder')}
            placeholderTextColor={colors.muted}
            className={INPUT_CLASS}
            multiline
            textAlignVertical="top"
            maxLength={MAX_REASON}
            accessibilityLabel={t('adminApplications.reject.reason')}
          />
          <Text className="font-onest text-xs text-muted">{t('adminApplications.reject.reasonHint')}</Text>
        </View>

        <View className="gap-2">
          <Text className="font-onest-semibold text-[13px] text-soft">{t('adminApplications.reject.fields')}</Text>
          <View className="flex-row flex-wrap gap-2">
            {FIELDS.map((field) => (
              <Chip
                key={field}
                label={t(FIELD_LABEL_KEYS[field])}
                tone="sunken"
                selected={fields.includes(field)}
                onPress={() => toggle(field)}
              />
            ))}
          </View>
        </View>

        {error ? (
          <View className="bg-err-bg rounded-lg px-4 py-3" accessibilityRole="alert">
            <Text className="font-onest-semibold text-[13px] leading-[18px] text-err-fg">{error}</Text>
          </View>
        ) : null}

        <View className="flex-row gap-2 pt-1">
          <View className="flex-1">
            <Button variant="secondary" size="lg" full onPress={onClose}>{t('adminShop.cancel')}</Button>
          </View>
          <View className="flex-1">
            <Button variant="danger" size="lg" full disabled={!trimmed} loading={reject.isPending} onPress={submit}>
              {t('adminApplications.reject.submit')}
            </Button>
          </View>
        </View>
      </View>
    </Sheet>
  );
}
