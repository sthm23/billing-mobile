import { useWorkingWarehouse } from '@/hooks/use-working-warehouse';
import { useOwnerStartSkips } from '@/libs/owner-start-storage';
import { canSeeDashboard } from '@/libs/roles';
import { useAuth } from '@/provider/AuthProvider';
import { useCashboxList } from '@/services/cashbox';
import { useProducts } from '@/services/product/product.queries';
import { useStaffList } from '@/services/store';

export type OwnerStartStepId = 'warehouse' | 'cashbox' | 'staff' | 'products';

export interface OwnerStartStep {
  id: OwnerStartStepId;
  /** Really done (from the backend data) */
  done: boolean;
  /** The owner said the store does not need it (kept on this device) */
  skipped: boolean;
  /** Done or skipped: nothing left to do here */
  handled: boolean;
  /** Warehouses are not counted; staff without the owner, cashboxes, products */
  count: number;
}

export const OWNER_START_STEPS = 4;

/**
 * Progress of the store owner's first-login checklist. Every figure is read from the backend
 * (working warehouse, cashbox list, staff list, product counts); only «skipped» lives on the
 * device. A skipped step counts as handled. `ready` = all the data is loaded, so it is safe to
 * decide whether to show the checklist.
 */
export function useOwnerStart() {
  const { user } = useAuth();
  const enabled = canSeeDashboard(user);
  const working = useWorkingWarehouse();
  const skips = useOwnerStartSkips(enabled ? user?.id : undefined);
  const load = enabled && working.isReady;

  const cashboxes = useCashboxList({ currentPage: 1, pageSize: 5, warehouseId: working.warehouseId }, load);
  // The whole store, not just the working warehouse; the owner is always listed
  const staff = useStaffList({}, { enabled: load });
  const products = useProducts({ pageSize: 5, warehouseId: working.warehouseId }, load);

  const ready = load && skips.loaded && cashboxes.isSuccess && staff.isSuccess && products.isSuccess;
  const staffCount = Math.max((staff.data?.counts.total ?? 0) - 1, 0);

  const raw: { id: OwnerStartStepId; done: boolean; count: number }[] = [
    { id: 'warehouse', done: !!working.warehouseId, count: 0 },
    { id: 'cashbox', done: (cashboxes.data?.total ?? 0) > 0, count: cashboxes.data?.total ?? 0 },
    { id: 'staff', done: staffCount > 0, count: staffCount },
    { id: 'products', done: (products.data?.counts.all ?? 0) > 0, count: products.data?.counts.all ?? 0 },
  ];
  const steps: OwnerStartStep[] = raw.map((step) => {
    const skipped = !step.done && skips.skipped.includes(step.id);
    return { ...step, skipped, handled: step.done || skipped };
  });
  const doneCount = steps.filter((s) => s.handled).length;

  return {
    enabled,
    ready,
    isError: load && (cashboxes.isError || staff.isError || products.isError),
    steps,
    doneCount,
    complete: doneCount === OWNER_START_STEPS,
    skip: skips.skip,
    unskip: skips.unskip,
    refetch: () => Promise.allSettled([cashboxes.refetch(), staff.refetch(), products.refetch()]),
  };
}
