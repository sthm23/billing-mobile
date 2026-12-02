/**
 * Copyright (c) 2025 SkipQ
 *
 * This source code is considered Developed Content.
 * LICENSE file in the root directory of this source tree.
 */

import { BaseListResponse } from '@/models/app.models'
import { cashboxQueryKeys } from '@/services/cashbox/cashbox.queries'
import {
  keepPreviousData,
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
  type MutationOptions,
  type UseMutationResult,
  type UseQueryOptions,
  type UseQueryResult
} from '@tanstack/react-query'
import { type AxiosError } from 'axios'
import { orderService } from './order.service'
import type {
  CreateOrderItemPayload,
  CreateOrderPayload,
  CreateOrderPaymentPayload,
  Order,
  OrderDetail,
  OrderItemPayload,
  OrderParams,
  OrdersSummary,
  ReturnOrderItemPayload,
  ReturnOrderResult,
  ReturnPayoutPayload,
} from './order.type'
import { todayRange } from '@/libs/date'

export const orderQueryKeys = {
  all: () => ['order'] as const,
  list: (params?: OrderParams) =>
    [...orderQueryKeys.all(), 'list', params ?? {}] as const,
  byId: (orderId: string) => [...orderQueryKeys.all(), 'byId', orderId] as const,
  summary: (from: string, warehouseId?: string) =>
    [...orderQueryKeys.all(), 'summary', from, warehouseId ?? 'all'] as const,
  create: () => [...orderQueryKeys.all(), 'create'] as const,


  listFiltered: (filters: Record<string, unknown>) =>
    [...orderQueryKeys.all(), 'list', filters] as const,
  cancel: () => [...orderQueryKeys.all(), 'cancel'] as const,
  cancellation: (orderId: string, cancellationId: string) =>
    [...orderQueryKeys.all(), 'byId', orderId, 'cancellation', cancellationId] as const,
  cancellationDisabled: (orderId: string) =>
    [...orderQueryKeys.all(), 'byId', orderId, 'cancellation', 'disabled'] as const,
}

export const POLL_INTERVAL_MS = 2000

/** ~4 minutes at 2s cadence. Caller treats `isCapped` as a soft failure. */
export const POLL_SAFETY_CAP = 120

/**
 * Cancellation polling cadence — distinct from the order-status poll
 * because the cancel flow's supplier fan-out resolves much faster than a
 * full booking.
 */
export const CANCELLATION_POLL_INTERVAL_MS = 1500

/**
 * Submits `POST /orders` and returns the 202 envelope (order base object).
 * Errors surface as a toast — caller handles only the success path.
 */
export const useCreateOrder = (): UseMutationResult<
  Order,
  AxiosError<unknown>,
  CreateOrderPayload
> => {
  const mutationOptions: MutationOptions<
    Order,
    AxiosError<unknown>,
    CreateOrderPayload
  > = {
    mutationKey: orderQueryKeys.create(),
    mutationFn: (body): Promise<Order> => orderService.createOrder(body),
    onError: (error): void => {
      /* showToast({ type: 'error', message: getErrorMessage(error) }) */
    },
  }

  return useMutation(mutationOptions)
}

/**
 * Reads a single order. Pass `polling: true` to fetch every 2s without
 * terminal-state awareness — for terminal-aware polling use
 * `useOrderStatusPolling`, which uses a distinct cache key so the two
 * hooks can safely coexist for the same `orderId`.
 *
 * `enabled` (default `true`) gates the query behind a caller-controlled flag
 * — pass `false` to keep it dormant until an interaction unlocks it.
 */
export const useOrderById = (
  orderId: string,
  opts?: { polling?: boolean; enabled?: boolean }
): UseQueryResult<OrderDetail> => {
  const refetchInterval = opts?.polling ? POLL_INTERVAL_MS : false

  const queryOptions: UseQueryOptions<OrderDetail> = {
    queryKey: orderQueryKeys.byId(orderId),
    queryFn: () => orderService.getOrderById(orderId),
    enabled: Boolean(orderId) && (opts?.enabled ?? true),
    refetchInterval,
    refetchOnWindowFocus: false,
    staleTime: 0,
  }

  return useQuery(queryOptions)
}


/**
 * Hook to fetch a paginated list of orders with optional filters.
 *
 * Calls backend `GET /orders` endpoint with configurable query parameters such as currentPage, pageSize,
 * status, fromDate, toDate, and search filters.
 *
 * @param params - Query parameters (currentPage, pageSize, status, fromDate, toDate, and search)
 * @returns Query result with orders and pagination metadata
 */
export const useOrders = (params: OrderParams = {}, enabled = true): UseQueryResult<BaseListResponse<Order>> => {
  const queryOptions: UseQueryOptions<BaseListResponse<Order>> = {
    queryKey: orderQueryKeys.list(params),
    queryFn: () => orderService.getOrders(params),
    placeholderData: (previous) => previous,
    refetchOnWindowFocus: false,
    enabled,
  }

  return useQuery(queryOptions)
}

/**
 * Orders list with filters, page by page (`GET /orders`); the filters are
 * part of the key, so changing one starts again from page 1.
 */
export const useOrdersInfinite = (params: Omit<OrderParams, 'currentPage'>, enabled = true) =>
  useInfiniteQuery({
    enabled,
    queryKey: [...orderQueryKeys.all(), 'list', 'infinite', params] as const,
    queryFn: ({ pageParam }) => orderService.getOrders({ ...params, currentPage: pageParam }),
    initialPageParam: 1,
    getNextPageParam: (last: BaseListResponse<Order>) =>
      Number(last.currentPage) * Number(last.pageSize) < Number(last.total) ? Number(last.currentPage) + 1 : undefined,
    placeholderData: keepPreviousData,
    refetchOnWindowFocus: false,
  })

/**
 * «Продажи сегодня» (`GET /orders/summary`) for the local day. Refreshed with
 * every order mutation (they invalidate `orderQueryKeys.all()`).
 */
export const useTodaySalesSummary = (warehouseId?: string, enabled = true): UseQueryResult<OrdersSummary> => {
  const range = todayRange()

  return useQuery({
    queryKey: orderQueryKeys.summary(range.from, warehouseId),
    queryFn: () => orderService.getSummary({ ...range, ...(warehouseId ? { warehouseId } : {}) }),
    refetchOnWindowFocus: false,
    enabled,
  })
}

export interface SaveOrderInput {
  /** Existing order; when absent a new POS order is created first */
  orderId?: string
  /** Needed only to create a new order */
  create?: CreateOrderPayload
  items: Omit<CreateOrderItemPayload, 'orderId'>
  /** Called as soon as a new order exists, so a failed items save is not retried as a second order */
  onCreated?: (orderId: string) => void
}

/**
 * Saves the cart: creates the order when needed (`POST /orders`), then
 * replaces its content (`POST /orders/items`, status → HOLD).
 * Resolves with the order id.
 */
export const useSaveOrder = (): UseMutationResult<string, AxiosError<{ message?: string | string[] }>, SaveOrderInput> => {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async ({ orderId, create, items, onCreated }: SaveOrderInput): Promise<string> => {
      let id = orderId
      if (!id) {
        if (!create) throw new Error('Order data is required to create an order')
        id = (await orderService.createOrder(create)).id
        onCreated?.(id)
      }
      await orderService.createOrderItems({ ...items, orderId: id })
      return id
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: orderQueryKeys.all() })
    },
  })
}

export interface AddToOrderInput {
  orderId: string
  variantId: string
  quantity: number
  /** Catalogue price of the variant (no discount) */
  retailPrice: number
}

/**
 * Adds a variant to a saved CREATED/HOLD order: reloads the order, adds the
 * quantity (to the existing line of that variant, keeping its price) and
 * saves the whole content (`POST /orders/items`). The backend checks stock,
 * prices and access again.
 */
export const useAddToOrder = (): UseMutationResult<OrderDetail, AxiosError<{ message?: string | string[] }>, AddToOrderInput> => {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async ({ orderId, variantId, quantity, retailPrice }: AddToOrderInput) => {
      const order = await orderService.getOrderById(orderId)
      const items: OrderItemPayload[] = order.items.map((item) => ({
        itemId: item.id,
        variantId: item.variantId,
        quantity: item.quantity + (item.variantId === variantId ? quantity : 0),
        retailPrice: Number(item.retailPrice),
        sale: Number(item.sale),
      }))
      if (!items.some((item) => item.variantId === variantId)) {
        items.push({ variantId, quantity, retailPrice, sale: 0 })
      }
      await orderService.createOrderItems({
        orderId,
        items,
        additionalServices: (order.services ?? []).map((s) => ({
          id: s.id,
          name: s.name,
          price: Number(s.price),
          description: s.description ?? null,
        })),
      })
      return order
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: orderQueryKeys.all() })
    },
  })
}

/**
 * Cancels an unpaid CREATED/HOLD order (`DELETE /orders/:id` → status CANCELLED).
 * The backend refuses a sold, paid or rental order; nothing is deducted or paid
 * back, so only the orders are refreshed.
 */
export const useCancelOrder = (): UseMutationResult<
  void,
  AxiosError<{ message?: string | string[] }>,
  string
> => {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (orderId) => {
      await orderService.deleteOrder(orderId)
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: orderQueryKeys.all() })
    },
  })
}

/**
 * Pays an order (`POST /orders/payment/:id`). Refreshes orders and cashboxes.
 */
export const useCreateOrderPayment = (): UseMutationResult<
  { message: string },
  AxiosError<{ message?: string | string[] }>,
  { orderId: string; body: CreateOrderPaymentPayload }
> => {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: ({ orderId, body }) => orderService.createOrderPayment(orderId, body),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: orderQueryKeys.all() })
      queryClient.invalidateQueries({ queryKey: cashboxQueryKeys.all() })
      // A payment may leave a debt — debtors list
      queryClient.invalidateQueries({ queryKey: DEBT_QUERY_KEY })
    },
  })
}

// Literal keys of `debtQueryKeys.all()` / `productQueryKeys.all()` / `customerQueryKeys.all()`:
// importing them here would make an import cycle (those modules import orderQueryKeys).
const DEBT_QUERY_KEY = ['debt'] as const
const PRODUCT_QUERY_KEY = ['product'] as const
const CUSTOMER_QUERY_KEY = ['customer'] as const

/**
 * Returns goods of a sold order (`POST /orders/return`). Refreshes orders,
 * cashboxes, stock, debtors and customers' debt totals.
 */
export const useReturnOrder = (): UseMutationResult<
  ReturnOrderResult,
  AxiosError<{ message?: string | string[] }>,
  ReturnOrderItemPayload
> => {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (body) => orderService.returnOrder(body),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: orderQueryKeys.all() })
      queryClient.invalidateQueries({ queryKey: cashboxQueryKeys.all() })
      queryClient.invalidateQueries({ queryKey: PRODUCT_QUERY_KEY })
      queryClient.invalidateQueries({ queryKey: DEBT_QUERY_KEY })
      queryClient.invalidateQueries({ queryKey: CUSTOMER_QUERY_KEY })
    },
  })
}

/** Pays out a CREDIT return (`POST /payment/return/:id`). Refreshes orders and cashboxes. */
export const usePayoutReturn = (): UseMutationResult<
  { message: string },
  AxiosError<{ message?: string | string[] }>,
  ReturnPayoutPayload
> => {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (body) => orderService.payoutReturn(body),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: orderQueryKeys.all() })
      queryClient.invalidateQueries({ queryKey: cashboxQueryKeys.all() })
    },
  })
}

/**
 * Submits `POST /orders/{orderId}/cancel` and returns the 202 envelope
 * (`cancellationId`, per-item `outcome/refundAmount/feeAmount`,
 * `totalRefundAmount`, `pollUrl`). The supplier fan-out runs async — the
 * caller follows up with `useCancellation(orderId, cancellationId)`.
 *
 * The caller supplies `idempotencyKey` (typically `crypto.randomUUID()`
 * cached in component state). On a transient retry the same key replays
 * the original cancellation rather than starting a new one.
 *
 * Errors surface as a toast — caller handles only the success path.
 */
// export const useCancelOrder = (): UseMutationResult<
//   CancelOrderResponse,
//   AxiosError<unknown>,
//   CancelOrderInput
// > => {
//   const mutationOptions: MutationOptions<
//     CancelOrderResponse,
//     AxiosError<unknown>,
//     CancelOrderInput
//   > = {
//     mutationKey: orderQueryKeys.cancel(),
//     mutationFn: (input): Promise<CancelOrderResponse> => orderService.cancelOrder(input),
//     onError: (error): void => {
//       // showToast({ type: 'error', message: getErrorMessage(error) })
//     },
//   }

//   return useMutation(mutationOptions)
// }


/**
 * Polls `GET /orders/{orderId}/cancellations/{cancellationId}` every
 * 1500ms while `status === 'PENDING'`. Stops automatically when status
 * flips to `COMPLETED` or `FAILED` — and on unmount, the way every
 * TanStack Query does.
 *
 * Pass `null` for `cancellationId` while the mutation is still in flight
 * — the hook stays disabled until both ids are present.
 */
// export const useCancellation = (
//   orderId: string,
//   cancellationId: string | null
// ): UseQueryResult<CancellationStatusResponse> => {
//   // When disabled, use a distinct sentinel key so we never pollute the
//   // cache slot for a real `(orderId, cancellationId)` pair with an
//   // unresolved query. `enabled: false` guarantees the fetch never runs
//   // with the empty-string fallback below.
//   const isEnabled = Boolean(orderId) && cancellationId !== null
//   const queryKey =
//     cancellationId === null
//       ? orderQueryKeys.cancellationDisabled(orderId)
//       : orderQueryKeys.cancellation(orderId, cancellationId)

//   const queryOptions: UseQueryOptions<CancellationStatusResponse> = {
//     queryKey,
//     queryFn: () => orderService.getCancellationStatus(orderId, cancellationId ?? ''),
//     enabled: isEnabled,
//     refetchOnWindowFocus: false,
//     staleTime: 0,
//     refetchInterval: (
//       query: Query<CancellationStatusResponse, Error, CancellationStatusResponse>
//     ): number | false =>
//       query.state.data?.status === CANCELLATION_STATUS.PENDING
//         ? CANCELLATION_POLL_INTERVAL_MS
//         : false,
//   }

//   return useQuery(queryOptions)
// }