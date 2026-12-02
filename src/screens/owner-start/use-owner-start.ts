import { useWorkingWarehouse } from '@/hooks/use-working-warehouse';
import { canSeeDashboard } from '@/libs/roles';
import { useAuth } from '@/provider/AuthProvider';
import { useCashboxList } from '@/services/cashbox';
import { useProducts } from '@/services/product/product.queries';
import { useStaffList } from '@/services/store';

export type OwnerStartStepId = 'warehouse' | 'cashbox' | 'staff' | 'products';

export interface OwnerStartStep {
  id: OwnerStartStepId;
  done: boolean;
  /** Warehouses are not counted; staff without the owner, cashboxes, products */
  count: number;
}

export const OWNER_START_STEPS = 4;

/**
 * Progress of the store owner's first-login checklist. Every figure is read from the backend
 * (working warehouse, cashbox list, staff list, product counts) — nothing is stored on the device.
 * `ready` = all the data is loaded, so it is safe to decide whether to show the checklist.
 */
export function useOwnerStart() {
  const { user } = useAuth();
  const enabled = canSeeDashboard(user);
  const working = useWorkingWarehouse();
  const load = enabled && working.isReady;

  const cashboxes = useCashboxList({ currentPage: 1, pageSize: 5, warehouseId: working.warehouseId }, load);
  // The whole store, not just the working warehouse; the owner is always listed
  const staff = useStaffList({}, { enabled: load });
  const products = useProducts({ pageSize: 5, warehouseId: working.warehouseId }, load);

  const ready = load && cashboxes.isSuccess && staff.isSuccess && products.isSuccess;
  const staffCount = Math.max((staff.data?.counts.total ?? 0) - 1, 0);

  const steps: OwnerStartStep[] = [
    { id: 'warehouse', done: !!working.warehouseId, count: 0 },
    { id: 'cashbox', done: (cashboxes.data?.total ?? 0) > 0, count: cashboxes.data?.total ?? 0 },
    { id: 'staff', done: staffCount > 0, count: staffCount },
    { id: 'products', done: (products.data?.counts.all ?? 0) > 0, count: products.data?.counts.all ?? 0 },
  ];
  const doneCount = steps.filter((s) => s.done).length;

  return {
    enabled,
    ready,
    isError: load && (cashboxes.isError || staff.isError || products.isError),
    steps,
    doneCount,
    complete: doneCount === OWNER_START_STEPS,
    refetch: () => Promise.allSettled([cashboxes.refetch(), staff.refetch(), products.refetch()]),
  };
}
