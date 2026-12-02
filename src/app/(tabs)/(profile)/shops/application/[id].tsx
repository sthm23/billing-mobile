import { AdminApplicationScreen } from '@/screens/admin/shops/AdminApplicationScreen';
import { useLocalSearchParams } from 'expo-router';

/** Store application card (ADMIN). Reached from «Магазины» → «Заявки» → an application. */
export default function AdminApplicationRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();

  return <AdminApplicationScreen id={id} />;
}
