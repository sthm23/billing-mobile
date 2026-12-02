import {
  Button,
  Chip,
  IconButton,
  Input,
  InputField,
  Pressable,
  Text,
  TextArea,
} from '@/components/base';
import { SafeAreaView } from '@/components/base/SafeAreaView';
import { LoadingState } from '@/components/common';
import { useTheme } from '@/hooks/use-theme';
import { getApiErrorMessage } from '@/libs/api-error';
import { useSavedApplication } from '@/libs/application-storage';
import { formatNationalPhone, PHONE_DIGITS, PHONE_PREFIX } from '@/screens/profile/staff/staff-format';
import {
  APPLICATION_ERROR,
  applicationErrorInfo,
  type ApplicationField,
  type BusinessKind,
  type CreateApplicationPayload,
  useCreateStoreApplication,
  useStoreApplicationStatus,
  useUpdateStoreApplication,
} from '@/services/store-application';
import { router, useLocalSearchParams } from 'expo-router';
import {
  Building2,
  ChevronDown,
  ChevronLeft,
  CircleAlert,
  Eye,
  EyeOff,
  FileText,
  Home,
  Lock,
  MapPin,
  MessageCircle,
  Phone,
  Send,
  User,
} from 'lucide-react-native';
import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { KeyboardAvoidingView, Linking, Platform, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  BUSINESS_KINDS,
  DEFAULT_REGION,
  FIELD_LABEL_KEYS,
  INN_DIGITS,
  LOGIN_PATTERN,
  MAX_PASSWORD,
  MIN_PASSWORD,
  regionLabel,
} from './register-constants';
import { RegionSheet } from './RegionSheet';

type Errors = Partial<Record<ApplicationField, string>>;

function Field({
  label,
  optional,
  error,
  hint,
  children,
}: {
  label: string;
  optional?: string;
  error?: string;
  hint?: string;
  children: ReactNode;
}) {
  return (
    <View className="gap-1.5">
      <Text className="font-onest-semibold text-[13px] text-soft">
        {label}
        {optional ? <Text className="font-onest text-[13px] text-muted">{` · ${optional}`}</Text> : null}
      </Text>
      {children}
      {error ? (
        <Text className="font-onest-medium text-xs text-err-fg">{error}</Text>
      ) : hint ? (
        <Text className="font-onest text-xs text-muted">{hint}</Text>
      ) : null}
    </View>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <View className="bg-card rounded-[24px] px-3.5 py-4 gap-3.5">
      <Text className="font-onest-semibold text-[15px] text-ink" accessibilityRole="header">
        {title}
      </Text>
      {children}
    </View>
  );
}

/** «Заявка → Проверка → Доступ» of the design */
function FlowCard() {
  const { t } = useTranslation();
  const steps = [t('register.flow.apply'), t('register.flow.review'), t('register.flow.access')];
  return (
    <View className="bg-card rounded-[24px] px-3.5 py-4 gap-3">
      <View className="flex-row items-start">
        {steps.map((name, i) => (
          <View key={name} className="flex-1 flex-row items-start">
            <View className="items-center gap-1.5 w-16">
              <View
                className={`w-8 h-8 rounded-full items-center justify-center ${i === 0 ? 'bg-accent' : 'bg-sunken'}`}
              >
                <Text className={`font-onest-bold text-sm ${i === 0 ? 'text-on-accent' : 'text-muted'}`}>{i + 1}</Text>
              </View>
              <Text className={`font-onest-semibold text-xs ${i === 0 ? 'text-ink' : 'text-muted'}`}>{name}</Text>
            </View>
            {i < steps.length - 1 ? <View className="flex-1 h-0.5 rounded-sm bg-sunken mt-[15px]" /> : null}
          </View>
        ))}
      </View>
      <Text className="font-onest text-[13px] leading-[18px] text-muted text-center px-1.5">{t('register.flow.note')}</Text>
    </View>
  );
}

/**
 * «Регистрация магазина» (design page «Вход», artboard `Register`): a public application of a new
 * store; an admin reviews it. Also «Исправить заявку» (`?edit=1`): the same form prefilled from the
 * rejected application. The answer comes in Telegram (@sthm23_bot), there is no SMS (decision
 * 2026-12-01, docs/store-registration/PLAN.md).
 */
export function RegisterScreen() {
  const { t, i18n } = useTranslation();
  const colors = useTheme();
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{ edit?: string }>();
  const edit = params.edit === '1';

  const { saved, ready } = useSavedApplication();
  const status = useStoreApplicationStatus(edit ? saved : null);
  const create = useCreateStoreApplication();
  const update = useUpdateStoreApplication();

  const [storeName, setStoreName] = useState('');
  const [kind, setKind] = useState<BusinessKind | null>(null);
  const [city, setCity] = useState(DEFAULT_REGION);
  const [regionOpen, setRegionOpen] = useState(false);
  const [address, setAddress] = useState('');
  const [inn, setInn] = useState('');
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [login, setLogin] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [comment, setComment] = useState('');
  const [errors, setErrors] = useState<Errors>({});
  const [serverError, setServerError] = useState<string | null>(null);
  const [suggestions, setSuggestions] = useState<string[]>([]);
  /** Fields the admin asked to fix and the applicant has touched since */
  const [fixed, setFixed] = useState<Set<ApplicationField>>(new Set());
  const [prefilled, setPrefilled] = useState(false);

  const view = status.data;
  const flagged = useMemo(() => new Set<ApplicationField>(view?.rejection?.fields ?? []), [view]);

  // «Fix the application»: fill the form once from the rejected application
  useEffect(() => {
    if (!edit || prefilled || !view?.form) return;
    const f = view.form;
    setStoreName(f.storeName);
    setKind(f.businessKind);
    setCity(f.city);
    setAddress(f.address);
    setInn(f.inn ?? '');
    setFullName(f.ownerFullName);
    setPhone(f.ownerPhone.replace(PHONE_PREFIX, ''));
    setLogin(f.login);
    setComment(f.comment ?? '');
    setPrefilled(true);
  }, [edit, prefilled, view]);

  // Only a rejected application can be fixed: anything else goes back to its status
  useEffect(() => {
    if (edit && view && view.status !== 'REJECTED') router.replace('/register-status');
  }, [edit, view]);

  const touch = (field: ApplicationField) =>
    setFixed((set) => (set.has(field) ? set : new Set(set).add(field)));
  const invalid = (field: ApplicationField) => !!errors[field] || (flagged.has(field) && !fixed.has(field));

  const goBack = () => (router.canGoBack() ? router.back() : router.replace('/login'));

  const validate = (): Errors => {
    const e: Errors = {};
    if (!storeName.trim()) e.storeName = t('register.errors.storeName');
    if (!kind) e.businessKind = t('register.errors.businessKind');
    if (!address.trim()) e.address = t('register.errors.address');
    if (inn.trim() && inn.replace(/\D/g, '').length !== INN_DIGITS) e.inn = t('register.errors.inn');
    if (!fullName.trim()) e.ownerFullName = t('register.errors.fullName');
    if (phone.length !== PHONE_DIGITS) e.ownerPhone = t('register.errors.phone');
    if (!LOGIN_PATTERN.test(login.trim())) e.login = t('register.errors.login');
    // A fix keeps the old password when the field stays empty
    if (!(edit && password === '') && (password.length < MIN_PASSWORD || password.length > MAX_PASSWORD)) {
      e.password = t('register.errors.password');
    }
    return e;
  };

  const handleError = (error: unknown) => {
    const { code, suggestions: free } = applicationErrorInfo(error);
    if (code === APPLICATION_ERROR.PENDING) {
      // The phone already has an application under review (no token is given for it)
      router.replace({ pathname: '/register-status', params: { duplicate: '1' } });
      return;
    }
    if (code === APPLICATION_ERROR.LOGIN_TAKEN) {
      setErrors({ login: t('register.errors.loginTaken') });
      setSuggestions(free);
      return;
    }
    setServerError(getApiErrorMessage(error, t('register.errors.failed')));
  };

  const submit = () => {
    setServerError(null);
    setSuggestions([]);
    const e = validate();
    setErrors(e);
    if (Object.keys(e).length || !kind) return;

    const payload: CreateApplicationPayload = {
      storeName: storeName.trim(),
      businessKind: kind,
      city,
      address: address.trim(),
      ...(inn.trim() ? { inn: inn.replace(/\D/g, '') } : {}),
      ownerFullName: fullName.trim(),
      ownerPhone: `${PHONE_PREFIX}${phone}`,
      login: login.trim(),
      password,
      ...(comment.trim() ? { comment: comment.trim() } : {}),
    };

    if (edit && saved) {
      update.mutate(
        {
          id: saved.id,
          token: saved.token,
          // `''` clears the optional fields; no password = keep the old one
          payload: { ...payload, inn: inn.replace(/\D/g, ''), comment: comment.trim(), password: password || undefined },
        },
        { onSuccess: () => router.replace('/register-status'), onError: handleError },
      );
      return;
    }

    create.mutate(payload, {
      onSuccess: (created) => {
        router.replace('/register-status');
        // The bot confirms the phone; on the web a browser blocks opening Telegram after a request,
        // there the status screen has the button
        if (Platform.OS !== 'web') void Linking.openURL(created.botLink).catch(() => undefined);
      },
      onError: handleError,
    });
  };

  const pending = create.isPending || update.isPending;
  const required = [storeName, kind, address, fullName, phone, login, edit ? 'x' : password];
  const isFilled = required.every((v) => typeof v === 'string' && v.trim().length > 0);

  const header = (
    <View className="flex-row items-center gap-2.5 px-4 pt-2 pb-3">
      <IconButton
        icon={ChevronLeft}
        accessibilityLabel={edit ? t('register.backToStatus') : t('register.backToLogin')}
        onPress={goBack}
      />
      <View className="flex-1 min-w-0">
        <Text className="type-heading text-ink" accessibilityRole="header">
          {edit ? t('register.editTitle') : t('register.title')}
        </Text>
        <Text className="font-onest text-[13px] text-muted">
          {edit ? t('register.editSubtitle') : t('register.subtitle')}
        </Text>
      </View>
    </View>
  );

  // «Fix the application» needs the saved application (loading / not found states)
  if (edit && (!ready || (saved && status.isLoading))) {
    return (
      <SafeAreaView edges={['top']} className="flex-1 bg-bg">
        {header}
        <LoadingState />
      </SafeAreaView>
    );
  }
  if (edit && (!saved || status.isError)) {
    return (
      <SafeAreaView edges={['top']} className="flex-1 bg-bg">
        {header}
        <View className="px-4 gap-3">
          <Text className="font-onest text-sm text-muted">{t('register.editUnavailable')}</Text>
          <Button variant="secondary" full onPress={() => router.replace('/login')}>
            {t('register.backToLogin')}
          </Button>
        </View>
      </SafeAreaView>
    );
  }

  const flaggedNames = (view?.rejection?.fields ?? []).map((f) => t(FIELD_LABEL_KEYS[f]));

  return (
    <SafeAreaView edges={['top']} className="flex-1 bg-bg">
      {header}
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} className="flex-1">
        <ScrollView
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: insets.bottom + 24, gap: 12 }}
        >
          {edit && view?.rejection ? (
            <View className="bg-err-bg rounded-[24px] px-3.5 py-4 gap-2" accessibilityRole="alert">
              <Text className="font-onest-bold text-sm text-err-fg">{t('register.rejectedTitle')}</Text>
              {view.rejection.reason ? (
                <Text className="font-onest text-sm leading-5 text-err-fg">{view.rejection.reason}</Text>
              ) : null}
              {flaggedNames.length ? (
                <Text className="font-onest-semibold text-xs text-err-fg">
                  {t('register.rejectedFields', { fields: flaggedNames.join(', ') })}
                </Text>
              ) : null}
            </View>
          ) : (
            <FlowCard />
          )}

          <Section title={t('register.shopSection')}>
            <Field label={t('register.fields.storeName')} error={errors.storeName}>
              <Input size="lg" invalid={invalid('storeName')}>
                <Building2 size={20} color={colors.muted} strokeWidth={2} />
                <InputField
                  value={storeName}
                  onChangeText={(v) => {
                    setStoreName(v);
                    touch('storeName');
                  }}
                  placeholder={t('register.placeholders.storeName')}
                  autoComplete="organization"
                  maxLength={120}
                  accessibilityLabel={t('register.fields.storeName')}
                />
              </Input>
            </Field>

            <Field label={t('register.fields.businessKind')} error={errors.businessKind}>
              <View className="flex-row flex-wrap gap-2" accessibilityRole="radiogroup">
                {BUSINESS_KINDS.map((k) => (
                  <Chip
                    key={k}
                    label={t(`register.kinds.${k}`)}
                    tone="sunken"
                    selected={kind === k}
                    onPress={() => {
                      setKind(k);
                      touch('businessKind');
                    }}
                    accessibilityRole="radio"
                    accessibilityState={{ checked: kind === k }}
                  />
                ))}
              </View>
            </Field>

            <Field label={t('register.fields.city')}>
              <Pressable
                onPress={() => setRegionOpen(true)}
                accessibilityRole="button"
                accessibilityLabel={`${t('register.fields.city')}: ${regionLabel(city, i18n.language)}`}
                className="h-14 flex-row items-center gap-2.5 px-4 rounded-2xl bg-sunken active:opacity-80"
              >
                <MapPin size={20} color={colors.muted} strokeWidth={2} />
                <Text className="flex-1 font-onest-medium text-base text-ink" numberOfLines={1}>
                  {regionLabel(city, i18n.language)}
                </Text>
                <ChevronDown size={20} color={colors.muted} strokeWidth={2} />
              </Pressable>
            </Field>

            <Field label={t('register.fields.address')} error={errors.address}>
              <Input size="lg" invalid={invalid('address')}>
                <Home size={20} color={colors.muted} strokeWidth={2} />
                <InputField
                  value={address}
                  onChangeText={(v) => {
                    setAddress(v);
                    touch('address');
                  }}
                  placeholder={t('register.placeholders.address')}
                  autoComplete="street-address"
                  maxLength={250}
                  accessibilityLabel={t('register.fields.address')}
                />
              </Input>
            </Field>

            <Field label={t('register.fields.inn')} optional={t('register.optional')} error={errors.inn}>
              <Input size="lg" invalid={invalid('inn')}>
                <FileText size={20} color={colors.muted} strokeWidth={2} />
                <InputField
                  value={inn}
                  onChangeText={(v) => {
                    setInn(v.replace(/[^\d ]/g, ''));
                    touch('inn');
                  }}
                  placeholder={t('register.placeholders.inn')}
                  keyboardType="number-pad"
                  maxLength={11}
                  accessibilityLabel={t('register.fields.inn')}
                />
              </Input>
            </Field>
          </Section>

          <Section title={t('register.ownerSection')}>
            <Field label={t('register.fields.ownerFullName')} error={errors.ownerFullName}>
              <Input size="lg" invalid={invalid('ownerFullName')}>
                <User size={20} color={colors.muted} strokeWidth={2} />
                <InputField
                  value={fullName}
                  onChangeText={(v) => {
                    setFullName(v);
                    touch('ownerFullName');
                  }}
                  placeholder={t('register.placeholders.fullName')}
                  autoComplete="name"
                  maxLength={120}
                  accessibilityLabel={t('register.fields.ownerFullName')}
                />
              </Input>
            </Field>

            <Field label={t('register.fields.phone')} error={errors.ownerPhone} hint={t('register.phoneHint')}>
              <Input size="lg" invalid={invalid('ownerPhone')}>
                <Phone size={20} color={colors.muted} strokeWidth={2} />
                <Text className="font-onest-semibold text-[15px] text-ink">{PHONE_PREFIX}</Text>
                <InputField
                  value={formatNationalPhone(phone)}
                  onChangeText={(v) => {
                    setPhone(v.replace(/\D/g, '').slice(0, PHONE_DIGITS));
                    touch('ownerPhone');
                  }}
                  placeholder="90 123 45 67"
                  keyboardType="phone-pad"
                  autoComplete="tel-national"
                  accessibilityLabel={t('register.fields.phone')}
                />
              </Input>
            </Field>

            <Field label={t('register.fields.login')} error={errors.login} hint={t('register.loginHint')}>
              <Input size="lg" invalid={invalid('login')}>
                <MessageCircle size={20} color={colors.muted} strokeWidth={2} />
                <InputField
                  value={login}
                  onChangeText={(v) => {
                    setLogin(v);
                    setSuggestions([]);
                    touch('login');
                  }}
                  placeholder={t('register.placeholders.login')}
                  autoCapitalize="none"
                  autoCorrect={false}
                  autoComplete="username-new"
                  maxLength={40}
                  accessibilityLabel={t('register.fields.login')}
                />
              </Input>
              {suggestions.length ? (
                <View className="gap-1.5 pt-1">
                  <Text className="font-onest text-xs text-muted">{t('register.suggestions')}</Text>
                  <View className="flex-row flex-wrap gap-2">
                    {suggestions.map((s) => (
                      <Chip
                        key={s}
                        label={s}
                        tone="sunken"
                        onPress={() => {
                          setLogin(s);
                          setSuggestions([]);
                          setErrors((current) => ({ ...current, login: undefined }));
                          touch('login');
                        }}
                      />
                    ))}
                  </View>
                </View>
              ) : null}
            </Field>

            <Field
              label={t('register.fields.password')}
              error={errors.password}
              hint={edit ? t('register.passwordKeepHint') : t('register.passwordHint')}
            >
              <Input size="lg" invalid={invalid('password')} className="pr-1.5">
                <Lock size={20} color={colors.muted} strokeWidth={2} />
                <InputField
                  value={password}
                  onChangeText={(v) => {
                    setPassword(v);
                    touch('password');
                  }}
                  placeholder={edit ? t('register.placeholders.passwordKeep') : t('register.placeholders.password')}
                  secureTextEntry={!showPassword}
                  autoCapitalize="none"
                  autoCorrect={false}
                  autoComplete="new-password"
                  maxLength={MAX_PASSWORD}
                  accessibilityLabel={t('register.fields.password')}
                />
                <Pressable
                  onPress={() => setShowPassword((v) => !v)}
                  className="w-10 h-10 rounded-full items-center justify-center"
                  accessibilityLabel={showPassword ? t('login.hidePassword') : t('login.showPassword')}
                >
                  {showPassword ? (
                    <EyeOff size={20} color={colors.muted} strokeWidth={2} />
                  ) : (
                    <Eye size={20} color={colors.muted} strokeWidth={2} />
                  )}
                </Pressable>
              </Input>
            </Field>

            <Field label={t('register.fields.comment')} optional={t('register.optional')}>
              <TextArea
                value={comment}
                onChangeText={(v) => {
                  setComment(v);
                  touch('comment');
                }}
                placeholder={t('register.placeholders.comment')}
                rows={3}
                maxLength={500}
                accessibilityLabel={t('register.fields.comment')}
              />
            </Field>
          </Section>

          {/* The answer channel: Telegram only (no SMS) */}
          <View className="flex-row items-center gap-3 bg-card rounded-[24px] px-3.5 py-3.5">
            <View className="w-10 h-10 rounded-[13px] bg-accent items-center justify-center">
              <Send size={20} color={colors.onAccent} strokeWidth={2} />
            </View>
            <View className="flex-1 gap-0.5">
              <Text className="font-onest-bold text-[15px] text-ink">{t('register.telegram.title')}</Text>
              <Text className="font-onest text-xs leading-4 text-muted">{t('register.telegram.text')}</Text>
            </View>
          </View>

          {!edit ? (
            <Text className="font-onest text-xs leading-[17px] text-muted text-center px-3">{t('register.terms')}</Text>
          ) : null}

          <View className="gap-2.5">
            {serverError ? (
              <View className="flex-row items-start gap-2 bg-err-bg rounded-lg px-4 py-3" accessibilityRole="alert">
                <CircleAlert size={16} color={colors.errFg} strokeWidth={2} />
                <Text className="flex-1 font-onest-semibold text-[13px] leading-[18px] text-err-fg">{serverError}</Text>
              </View>
            ) : null}
            {!isFilled ? (
              <Text className="font-onest text-xs text-muted text-center">{t('register.fillHint')}</Text>
            ) : null}
            <Button variant="accent" size="lg" full disabled={!isFilled} loading={pending} onPress={submit}>
              {pending ? t('register.sending') : edit ? t('register.resubmit') : t('register.submit')}
            </Button>
            {!edit ? (
              <View className="flex-row flex-wrap items-center justify-center gap-1 pt-1">
                <Text className="font-onest text-sm text-muted">{t('register.haveAccount')}</Text>
                <Pressable onPress={() => router.replace('/login')} accessibilityRole="link" className="py-1">
                  <Text className="font-onest-bold text-sm text-ink">{t('register.signIn')}</Text>
                </Pressable>
              </View>
            ) : null}
          </View>
        </ScrollView>
      </KeyboardAvoidingView>

      <RegionSheet
        isOpen={regionOpen}
        onClose={() => setRegionOpen(false)}
        selected={city}
        onSelect={(code) => {
          setCity(code);
          touch('city');
        }}
      />
    </SafeAreaView>
  );
}
