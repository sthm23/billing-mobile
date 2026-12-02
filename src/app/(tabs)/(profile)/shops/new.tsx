import { AdminShopNewScreen } from '@/screens/admin/shops/AdminShopNewScreen';
import { useLocalSearchParams } from 'expo-router';

/**
 * New store with its owner (ADMIN). Reached from «Магазины» → «Новый магазин», or with
 * `applicationId` from «Заявки» → «Одобрить» (the form is filled from the application).
 */
export default function AdminShopNewRoute() {
  const { applicationId } = useLocalSearchParams<{ applicationId?: string }>();

  return <AdminShopNewScreen applicationId={applicationId} />;
}
