import { IconButton, Pressable, Text } from '@/components/base';
import { Sheet, SheetFlatList } from '@/components/base/Sheet';
import { useTheme } from '@/hooks/use-theme';
import { cn } from '@/libs/utils';
import { Check, X } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import { REGIONS, regionLabel } from './register-constants';

/**
 * Region (city) picker of the application form. A bottom sheet instead of the native `Picker`:
 * `@react-native-picker/picker` crashes the production web build (`unstable_createElement is not
 * a function`), and this screen is public, so it must work on web too.
 */
export function RegionSheet({
  isOpen,
  onClose,
  selected,
  onSelect,
}: {
  isOpen: boolean;
  onClose: () => void;
  selected: string;
  onSelect: (code: string) => void;
}) {
  const { t, i18n } = useTranslation();
  const colors = useTheme();

  return (
    <Sheet isOpen={isOpen} onClose={onClose}>
      <View className="flex-row items-center gap-2 px-4 pt-1 pb-2">
        <Text className="flex-1 type-title text-ink" accessibilityRole="header">{t('register.fields.city')}</Text>
        <IconButton icon={X} variant="sunken" accessibilityLabel={t('common.close')} onPress={onClose} />
      </View>
      <SheetFlatList
        className="flex-1"
        data={REGIONS}
        keyExtractor={(region) => region.code}
        contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 24, gap: 4 }}
        renderItem={({ item }) => {
          const on = item.code === selected;
          return (
            <Pressable
              onPress={() => {
                onSelect(item.code);
                onClose();
              }}
              accessibilityRole="radio"
              accessibilityState={{ checked: on }}
              className={cn('flex-row items-center gap-3 h-[52px] px-3 rounded-2xl active:bg-sunken', on && 'bg-sunken')}
            >
              <Text className={cn('flex-1 text-[15px]', on ? 'font-onest-bold text-ink' : 'font-onest-medium text-ink')}>
                {regionLabel(item.code, i18n.language)}
              </Text>
              {on ? <Check size={18} color={colors.ink} strokeWidth={2.4} /> : null}
            </Pressable>
          );
        }}
      />
    </Sheet>
  );
}
