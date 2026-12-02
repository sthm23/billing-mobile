# Billing Mobile — Expo + React Native App

> **Context**: Mobile application (brand **STHM**) for the my-billing retail POS system.
> Read the root [`../AGENTS.md`](../AGENTS.md) first.

---

## ⚠️ CRITICAL: Expo Documentation

**ALWAYS use versioned Expo documentation**:
👉 https://docs.expo.dev/versions/v57.0.0/

Expo changes significantly between versions. Do NOT use:
- ❌ Unversioned docs (docs.expo.dev without `/versions/`)
- ❌ Patterns from other Expo versions (v55, v56)
- ❌ Stack Overflow answers without checking the Expo version

Verify the SDK in `package.json` (`expo`) before relying on any doc.

---

## Technology Stack

| Area | Library | Version |
|---|---|---|
| Platform | Expo SDK | 57 (`expo ~57.0.25`) |
| Runtime | React Native / React | 0.86.3 / 19.2.3 |
| Language | TypeScript (`strict`) | ~6.0.3 |
| Routing | Expo Router (typed routes, `Stack.Protected`) | ~57.0.23 |
| Styling | NativeWind **5 (preview)** + `react-native-css` + **Tailwind CSS v4** | 5.0.0-preview.2 / 3.0.4 / 4.2.0 |
| Font | Onest via `@expo-google-fonts/onest` | 0.4.2 |
| Icons | `lucide-react-native` (UI), `CustomIcon` (SF Symbols / Material Symbols) | 1.45.0 |
| Native UI | `@expo/ui` (`CustomIcon`; not for sheets) | ~57.0.20 |
| Sheets | `@gorhom/bottom-sheet` (base `Sheet`) | ^5.2.14 |
| Data | `@tanstack/react-query` + `axios` | 5.101.2 / 1.18.1 |
| Forms | `react-hook-form` + `zod` | 7.81 / 4.4 |
| i18n | `i18next` + `react-i18next` + `expo-localization` (en, ru, uz) | 26 / 17 |
| Storage | `@react-native-async-storage/async-storage` | 2.2.0 |
| Secure storage | `expo-secure-store` (access token; config plugin in `app.json`) | ~57.0.4 |

`app.json` enables `typedRoutes`, `reactCompiler` and `userInterfaceStyle: automatic`.

Secure storage: `expo-secure-store` was added 2026-11-13 with its config plugin in `app.json` — needs a new dev build / native rebuild.

Barcode scanning: `expo-camera` (`CameraView` + `useCameraPermissions`, config plugin in `app.json` with the camera permission text — needs a native rebuild / new dev client).

Product photos (2026-11-14): `expo-image-picker` (~57.0.21, config plugin in `app.json`) + `expo-image-manipulator` (~57.0.22) — gallery/camera and compression in `libs/product-image.ts`. Added with a native module → **new dev build needed**.

**Not installed yet**: a test runner, ESLint config (`npm run lint` tries to install ESLint and fails on the private registry).

---

## Responsibility

**What mobile does**:
- Display data from the backend API
- Handle user interactions (touch, swipe, barcode scan)
- Client-side validation (UX only)
- Local state, React Query cache, user preferences (theme, language)

**What mobile does NOT do**:
- Implement business logic (backend's responsibility)
- Calculate stock, prices, totals, debt or cashbox balances independently
- Make direct database calls

---

## File Structure

```
billing-mobile/
├── app.json                      # Expo config (name "STHM", icons, splash)
├── metro.config.js               # withNativewind(config, { inlineRem: 16, input: './src/global.css' })
├── babel.config.js               # babel-preset-expo + nativewind/babel (overrides: NOT for react-native-web files), module-resolver, worklets
├── postcss.config.mjs            # @tailwindcss/postcss
├── assets/                       # Project-root assets (alias @/assets/*)
│   ├── brand/                    # STHM logo SVGs (mark, horizontal, app icon; -on-dark variants)
│   ├── i18next/                  # i18next.ts + locales/{en,ru,uz}.ts
│   └── images/                   # App icon, adaptive icon layers, splash, favicon
└── src/                          # Alias @/*
    ├── api/axios-instance.ts     # Axios instances, auth + refresh interceptors
    ├── app/                      # Expo Router routes (thin wrappers around screens/)
    ├── screens/                  # Screen implementations: login, register, order, payment, product, profile, debt, admin (stores, suspended)
    ├── components/
    │   ├── base/                 # Design primitives (see COMPONENTS.md)
    │   ├── navigation/           # BottomNav (floating tab bar) + useBottomNavInset
    │   ├── brand/                # Logo (official SVGs via SvgXml), SplashView
    │   ├── common/               # EmptyState, LoadingState, ComingSoonScreen, DatePickerSheet, ConfirmSheet
    │   ├── product/ order/ cashbox/  # Domain components
    ├── constants/
    │   ├── tokens.ts             # STHM color palette (JS mirror of global.css) + FontFamily
    │   └── theme.ts              # Spacing, MaxContentWidth (legacy Fonts)
    ├── global.css                # Tailwind v4 config: STHM tokens, radius, fonts, type-* utilities
    ├── hooks/                    # use-theme, use-theme-control, use-debounce
    ├── icons/                    # CustomIcon (SF Symbols / Material Symbols via <Host>)
    ├── libs/                     # cn() (utils.ts), product-utils.ts, date.ts, due-date.ts (repay-by quick picks), roles.ts (isAdmin, isStoreSuspended, canAddCategory, canCreateProduct, canProcessReturns, canOpenCashbox, cashboxRights, canSeeDashboard, …), product-image.ts (pick / compress / presigned upload), category.ts (categoryLabel), attribute.ts (attributeLabel, attributeTitle, unitLabel, attributeHasName), application-storage.ts (saved store application: `applicationStore`, `useSavedApplication()`), owner-start-storage.ts («Позже» flag of the owner checklist)
    ├── models/                   # API types (app, auth, order, payment, product, store, user)
    ├── provider/AuthProvider.tsx # Auth context
    └── services/                 # API services + React Query hooks (auth, cashbox, debt, order, product, category, admin-store, admin-store-application, store-application, …)
```

`src/app` route files mostly import a component from `src/screens/` — put screen code in `screens/`, keep routes thin.

---

## Routing (Expo Router)

### Root (`src/app/_layout.tsx`)

- Loads i18n and the Onest fonts; keeps the native splash (`expo-splash-screen`) until fonts and the saved theme are ready. On font error it falls back to the system font.
- Provider order: `GestureHandlerRootView` → `ThemeControlContext.Provider` → `StatusBar` → `AuthProvider` → `QueryClientProvider`. `<ToastHost />` is mounted once after `BottomSheetModalProvider`, so toasts show above sheets.
- QueryClient: `staleTime` 60 s; no retry for axios responses with status < 500, otherwise up to 2 retries.
- While the session is being restored it renders `SplashView` (`components/brand`).
- `Stack.Protected`: `(tabs)` when authenticated and the store is not suspended, `suspended` when authenticated and `isStoreSuspended(user)` (`user.staff.store.status === 'SUSPENDED'`, see «Suspended store»), `login`, `register` and `register-status` when unauthenticated (store application, see «Store registration (applicant)»).

Other root routes: `register.tsx` (→ `screens/register/RegisterScreen`, `?edit=1` = fix a rejected application), `register-status.tsx` (→ `screens/register/RegisterStatusScreen`, `?duplicate=1`), `index.tsx` (redirects by auth state: suspended → `/suspended`, platform ADMIN → Profile), `suspended.tsx` (→ `screens/admin/ShopSuspendedScreen`), `login.tsx` (→ `screens/login/LoginPage`), `+not-found.tsx` (404 for unknown routes), `component-demo.tsx` (`/component-demo`, dev showcase).

All stacks use `headerShown: false` — screens draw their own header (back `IconButton` + title) inside a `SafeAreaView edges={['top']}`.

**Import `SafeAreaView` from `@/components/base/SafeAreaView`, never from `react-native-safe-area-context`.** On iOS/Android react-native-css gives `className` support only to core components (`View`, `Text`, `ScrollView`, `FlatList`, `Pressable`, `KeyboardAvoidingView`, …) and to `SafeAreaProvider`; the library's `SafeAreaView` silently ignores `className`, so `flex-1` is lost and the screen collapses (works on web, broken on devices). Any other third-party component needs `styled()` from `react-native-css` or a `style` prop.

**No `text-left` / `text-center` / `text-right` classes on a `TextInput`** (incl. `InputField`): react-native-css's TextInput wrapper crashes on text-align on native (`undefined is not a function` in `styles/index.js`). Use the `textAlign` prop. On `Text` these classes are fine.

**A `flex-1` `TextInput` in a row also gets `min-w-0`** (`flex-1 min-w-0 …`): on web a flex child has `min-width: auto`, so the `<input>` keeps its intrinsic width (~20 characters) and pushes the buttons after it out of the row. Android ignores this, so it only shows on web.

**Don't pass both `contentContainerClassName` and `contentContainerStyle`** to a `ScrollView`/`FlatList`: on native the style prop replaces the class styles (padding and gap vanish; web merges them). Use one — `contentContainerStyle` when a value is computed (e.g. `useBottomNavInset()`).

**Typography**: `type-*` classes replace font family/size/leading/tracking — `cn()` drops `Text`'s default `font-onest text-base` for them (`conflictingClassGroups` in `src/libs/utils.ts`). A new `@utility type-*` must be added to that list too.

### Tabs (`src/app/(tabs)/_layout.tsx`)

Expo Router `Tabs` with a custom `tabBar`: **`BottomNav`** (`src/components/navigation/BottomNav.tsx`) — the floating STHM bar **Products · Orders · [Scan] · Cashbox · Profile**. Each tab has its own Stack:

| Tab | Routes | Renders |
|---|---|---|
| `(products)` | `index`, `[id]`, `create`, `variants/[id]`, `edit/[id]`, `history/[variantId]`, `rental/[variantId]` (`?productId[&startDate&endDate]`), `rental-form/[variantId]` (`?productId`), `cleaning/[variantId]` (`?productId`) | `ProductListScreen`, `ProductDetailScreen` (sale) or `RentalProductScreen` (rental mode; `[id]?variantId&startDate&endDate`), `ProductCardFormScreen` (`create`; `edit/[id]` with `productId`), `ProductVariantsScreen` (`variants/[id]`), `StockHistoryScreen` (params `title`, `subtitle`, `stock`), `RentalProductScreen` (variant preselected), `RentalItemFormScreen` / `CleaningNewScreen` (via `VariantLoader`) |
| `(orders)` | `index`, `[id]`, `create`, `search` (`?pick&q` — picker mode for the order assistant), `voice`, `scan`, `pay/[id]`, `debt-pay` (`?customerId&id`), `return/[id]` | `OrderPage`, `OrderDetailScreen` (CREATED/HOLD → `OrderCartScreen` for owner/manager or the order's cashier; someone else's CREATED/HOLD, sold / cancelled → `OrderViewScreen`), `OrderCartScreen` (new order), `OrderSearchScreen`, `VoiceReviewScreen` (order assistant), `ScanScreen` (full-screen modal), `OrderPayScreen`, `DebtPayScreen` (kind ORDER), `OrderReturnScreen` (see «Order view + return») |
| `(rentals)` | `index`, `[id]`, `create`, `edit/[id]`, `pay/[id]` (`?created=1`), `issue/[id]`, `return/[id]`, `calendar`; `create?productId&variantId[&startDate&endDate]` — booking started from an item card (with its dates) | Rental mode only (see «Rental» below). `RentalListScreen`, `RentalDetailScreen`, `RentalFormScreen` (new / edit / preset item), `RentalPayScreen` (`pay`, and `mode="issue"` for `issue/[id]`), `RentalReturnScreen`, `RentalCalendarScreen` |
| `(cashbox)` | `index`, `[id]` | `CashboxListPage`, `CashboxDetailsPage` |
| `(profile)` | `index`, `staff/index`, `staff/create`, `staff/[id]`, `staff/edit/[id]`, `settings`, `store-settings`, `debtors/index`, `debtors/new`, `debtors/[customerId]`, `debtors/pay` (`?customerId&kind&id`), `dashboard`, `start`, `shops/index`, `shops/new` (`?applicationId` = approve an application), `shops/application/[id]`, `shops/[id]/index`, `shops/[id]/staff`, `shops/[id]/brands`, `shops/[id]/attributes`, `telegram-shop`, `online-orders/index`, `online-orders/[id]` | `MobileProfilePage`, `StaffListScreen` / `CreateStaffScreen` / `StaffCardScreen` / `StaffEditScreen` (OWNER only, see «Staff»), `ComingSoonScreen`, `StoreSettingsScreen` (store modes, OWNER only), `DebtorsScreen`, `DebtNewScreen` (OWNER/MANAGER/admin), `DebtorScreen`, `DebtPayScreen`, `DashboardScreen` (OWNER only, see «Owner dashboard»), `OwnerStartScreen` (OWNER only, see «Owner start»), `AdminShopsScreen` / `AdminShopNewScreen` / `AdminShopScreen` / `AdminShopStaffScreen` / `AdminApplicationScreen` (platform ADMIN only, see «Admin stores»), `TelegramShopScreen` (OWNER, see «Telegram shop (owner)»), `OnlineOrdersScreen` / `OnlineOrderScreen` (OWNER / MANAGER / SELLER, see «Online requests») |

Unbuilt features use `ComingSoonScreen` (routes) or a **disabled** button — never a button that silently does nothing.

- The center **Scan** button starts a new sale: `/(tabs)/(orders)/create?scan=1` — an empty cart on the working warehouse that opens the scanner as soon as the cart has its warehouse.
- **Store mode** (`useStoreMode()`, `src/hooks/use-store-mode.ts`): in rental mode the second tab is **Rentals** (`(rentals)`) instead of Orders and the center button opens `/(tabs)/(rentals)/create` (new booking). A store with only one mode always shows it; a store with both uses the menu choice saved on the device — switched by `NavModeSwitch` («Заказы | Аренды», `components/navigation/NavModeSwitch.tsx`) on top of both lists, or in Profile → «Нижнее меню».
- The bar is **absolutely positioned** over the content and **hidden** on nested screens (any stack screen above a tab's root) and while the keyboard is open.
- **Tab root screens must reserve space for it**: `const bottomInset = useBottomNavInset();` → `contentContainerStyle={{ paddingBottom: bottomInset }}` on the scroll container.
- **Platform ADMIN** (no Staff record) sees **only Profile**: `(products)`, `(orders)`, `(rentals)`, `(cashbox)` are wrapped in `Tabs.Protected guard={!admin}`, `BottomNav` renders nothing for ADMIN and `useBottomNavInset()` drops the bar height; `src/app/index.tsx` and `src/app/(tabs)/index.tsx` redirect ADMIN to Profile.
- To add a tab: add the route group, a `Tabs.Screen` in the layout, and an entry in `LEFT_TABS` / `RIGHT_TABS` in `BottomNav.tsx` (lucide icon + i18n key under `navigation.*`).

### Navigation

```typescript
import { router, useLocalSearchParams } from 'expo-router';

router.push({ pathname: '/(tabs)/(orders)/[id]', params: { id: order.id } });
router.back();

const { id } = useLocalSearchParams<{ id: string }>();
```

After adding a route, typed routes regenerate on `npx expo start` (delete `.expo/` if types are stale).

---

## Path Aliases

`tsconfig.json` + `babel.config.js` (module-resolver):

```typescript
@/*          → src/*
@/assets/*   → assets/*   (project root, NOT src/assets)
```

Always use aliases instead of relative imports.

---

## Styling — STHM Design System

Full rules: [`DESIGN_SYSTEM.md`](./DESIGN_SYSTEM.md). Design source: STHM design system (claude.ai artifact "My Billing Design system") and the "My Billing — Mobile" screen mockups.

### Where things live

- **Tailwind config is CSS-only** (Tailwind v4) — there is **no `tailwind.config.js`**. Everything is in `src/global.css`:
  - `:root` / `@media (prefers-color-scheme: dark)` / `:root.dark` / `:root.light` — token values as RGB triplets.
  - `@theme inline` — maps tokens to classes (`--color-*`, `--radius-*`, `--font-*`).
  - `@utility type-*` — text styles.
- **`src/constants/tokens.ts`** — the same palette as hex for JS. **Keep it in sync with `global.css`.**
- **`useTheme()`** (`src/hooks/use-theme.ts`) — returns the current palette. Use it only where `className` does not reach: navigator options, icon `color` props, SVG fills, Reanimated styles.

### Rules

```tsx
// ✅ Tokens via Tailwind classes
<View className="bg-card rounded-xl p-4">
  <Text className="type-body-strong text-ink">Strapela 6м</Text>
  <Text className="type-label text-muted">Склад 1</Text>
</View>

// ❌ Hard-coded colors / StyleSheet for themable values
<View style={{ backgroundColor: '#FFFFFF' }} />
```

- Colors: `bg`, `card`, `sunken`, `ink`, `soft`, `muted`, `line`, `primary`/`on-primary`, `accent`/`on-accent`, `hero*` (incl. `hero-err`, `hero-warn`), `nav*`, `ok|err|warn|info-bg/-fg`, `ph-bg/-fg`, `track`, `seg`, `disabled-bg/-fg`, `scrim`, `chart` / `chart-muted` (dashboard bars; light `#5E7A45` — `accent` is too pale on a white card). Text on `accent` is always `text-on-accent` (graphite), never white.
- Fonts: React Native can't pick weights from one custom family, so each weight is its own family. Use `type-*` utilities or `font-onest` / `font-onest-medium` / `font-onest-semibold` / `font-onest-bold`. **Do not combine them with `font-bold`/`font-semibold`** (Android double-bolds).
- Text styles are named `type-*` (not `text-*`) on purpose: tailwind-merge in `cn()` treats unknown `text-*` as a color and would drop it.
- `cn()` (`src/libs/utils.ts`) is a `tailwind-merge` extended with STHM names (`rounded-pill`, `font-onest-*`, `type-*`). Always merge classNames with `cn()`.
- No shadows — blocks are separated by color (`card` on `bg`).
- Icons: lucide, stroke width 2 at 24px.

⚠️ There are **no** shadcn-style names (`bg-background`, `text-foreground`, `text-muted-foreground`, `border-border`, `bg-destructive`, `typography-*`, …) — they compile to nothing. `muted` is a **text** color and `accent` is **sage**; for neutral fills use `bg-sunken`, for borders/dividers `border-line`.

- Brand logo: `<Logo width={…} onDark? />` / `<Logo variant="icon" />` from `components/brand/Logo` — never redraw or recolor it.

### Theme mode

`src/hooks/use-theme-control.ts`: `ThemeMode` (`light` | `dark` | `system`), stored under `sthm23-theme-mode`, applied with `Appearance.setColorScheme`. `useThemeControl()` gives `{ themeMode, setThemeMode }`. NativeWind follows the color scheme automatically.

**Web (2026-12-02)**: the root layout (`app/_layout.tsx`) and `applyThemeMode` always write the resolved `dark` / `light` class to `<html>`, also in «system» mode, so the CSS tokens and the JS palette (`useTheme()`, icon colours) cannot disagree (symptom was invisible icons in Profile when JS was dark and CSS light). Do not drop the class in «system» mode.

---

## UI Components

Quick reference with exact props: [`COMPONENTS.md`](./COMPONENTS.md). Import from the barrel:

```tsx
import { Button, Input, InputField, Text, VStack } from '@/components/base';
```

STHM components: `Button`, `IconButton`, `Chip`, `Segmented`, `Stepper`, `SearchField`, `HeroCard`, `ListCard`, `StatusBadge`, `Money`, `Card`, `PhotoPlaceholder`, `Avatar`, `Input`/`InputField`, `TextArea`, `Select`, `FormControl`, `Modal`, `AlertDialog`, `Toast` (`toast.show`). Live showcase with a theme switch: `/component-demo`. Build screens from these before writing custom views.

Gotchas:
- `Button` variants: `primary | accent | secondary | danger | ghost | hero` (`hero` — on the dark hero block); sizes `sm` 36 / `md` 44 (default) / `lg` 56; `icon`, `full`, `loading`. `IconButton` has the same `hero` variant.
- `Input` is a **container View**; text-input props go on `InputField`: `<Input invalid={…}><InputField placeholder="…" /></Input>`.
- **Don't use `Select` (`@react-native-picker/picker`) in a screen that runs on web**: on the production web build it crashes the screen with `n.unstable_createElement is not a function` (blank page). Use a field that opens a `Sheet` list instead (`screens/register/RegionSheet.tsx`). Found 2026-12-02 on the registration form; no other screen uses `Select`.
- Amounts: `<Money value={…} />` or `formatMoney()` from `src/libs/format.ts` — display only, never compute totals on the client.
- Icon-only buttons need `accessibilityLabel` (use `t('common.*')`).
- Short success/error feedback that needs no confirmation: `toast.show(message, 'success' | 'error')` from `@/components/base` — not `Alert`.
- **Never use `Alert.alert` from `react-native`**: it is an empty function on web (react-native-web), and the app runs as the production web app (sthm23.uz) — the dialog never shows and its `onPress` never runs. Confirmations → `ConfirmSheet` from `@/components/common` (bottom sheet: `title`, `message`, `confirmLabel`, `tone: 'danger' | 'primary'`, `loading`, `error`, `onConfirm`; the caller runs the mutation, keeps the sheet open while pending, shows the API error in it and closes it on success). Messages → `toast`. The project has no ESLint, so this is not linted — check `grep -rn "Alert.alert" src` before finishing a task. (2026-11-24, plan `../billing/docs/confirm-dialogs/PLAN.md`)
- Pull to refresh: `refreshControl={useRefreshControl(refetch)}` from `@/hooks/use-refresh-control` on the screen's FlatList/ScrollView (theme colours; spins only during a pull). Paginated lists reset to page 1 and invalidate their query keys. Not on the cart — it holds unsaved edits.
- There is no `ThemedView` / `ThemedText`.

### Sheet (`@gorhom/bottom-sheet`)

Use the base `Sheet` (`src/components/base/Sheet.tsx`) — never `@expo/ui` `BottomSheet`: on Android that is a Compose sheet where React Native children get no height and it shows empty.

```tsx
import { Sheet, SheetScrollView } from '@/components/base/Sheet';

<Sheet isOpen={open} onClose={() => setOpen(false)}>          {/* size: 'full' (default) | 'half' | 'auto' */}
  <SheetScrollView className="flex-1" contentContainerClassName="px-4 gap-3">…</SheetScrollView>
</Sheet>
```

- Controlled by `isOpen`; `onClose` fires on swipe down, backdrop tap and back button.
- Inside a sheet use `SheetScrollView`, `SheetFlatList`, `SheetTextInput` (gorhom's, with `className` support) instead of the RN ones — they cooperate with the sheet's gesture and keyboard.
- `BottomSheetModalProvider` is in the root layout, inside the query/auth providers.
- `size="auto"` fits the content: its children must not use `flex-1`.
- Give `SheetScrollView` / `SheetFlatList` `className="flex-1"` in `full` / `half` sheets so the list is bounded by the sheet.
- Never wrap a `SheetScrollView` / `SheetFlatList` in gorhom's `BottomSheetView`: on focus it marks the sheet content as a plain view (its effect runs after the child's) and the list stops scrolling. `Sheet` uses `BottomSheetView` only for `size="auto"` — so an `auto` sheet must not contain a scrollable.

### Icons

- UI icons: `lucide-react-native` directly, or the re-exports in `components/base/icon.tsx`.
- `CustomIcon` (`src/icons/custom-icon.tsx`) renders SF Symbols (iOS) / Material Symbols (Android) by `IconNames`; it wraps `@expo/ui` in `<Host matchContents>`.
- Any `@expo/ui` Jetpack Compose component (Icon, Column, Picker, Text) **must** be inside `<Host>`.

---

## API Communication

`src/api/axios-instance.ts`:
- `BASE_URL`: `EXPO_PUBLIC_API_URL` (build-time, e.g. `.env.local`) if set; otherwise `__DEV__` → LAN dev server (`http://<lan-ip>:4000/api`, `localhost` for web), release → `https://sthm23.uz/api` on native and relative `/api` on web (the web build is served by the same nginx as the API — same-origin refresh cookie, no CORS).
- **Expo web release** (replaces the Angular `billing_ui`): `npm run build:web` (`expo export --platform web`, `app.json` `web.output: "single"` → SPA, one `index.html`) → `dist/`. `public/` (Play Market `privacy*.html`, `delete-account*.html`) is copied into `dist/` as is; nginx needs `try_files $uri $uri.html $uri/ /index.html`. Deploy: `.github/workflows/deploy.yml` on push to `main` builds in GitHub Actions (the server is too slow for Metro), uploads `dist` as `/var/www/billing-mobile/release.tgz` and pipes `deploy.sh` into `ssh … bash -s` (unpack → `dist-next` → swap, previous build in `dist-prev`), then smoke-checks `https://sthm23.uz` and the Play Market pages.
- Exports `api`, `usersApi` (`/users`), `ordersApi` (`/orders`), `productsApi` (`/product`), `paymentsApi` (`/payment`), `warehouseApi` (`/warehouse`), `categoryApi` (`/category`). Timeout 30 s, `withCredentials: true`.
- Request interceptor adds `Authorization: Bearer <token>` except for `/login`, `/refresh`, `/logout` and `/public/store-applications` (`PUBLIC_ENDPOINTS`: no Authorization header, no 401-refresh handling).
- The token is read / written only through `src/libs/token-storage.ts` (`getAccessToken`, `setAccessToken`, `removeAccessToken`); never use AsyncStorage for it directly.
- On 401: one shared `GET /refresh` (httpOnly cookie) → save new token → retry once. If refresh fails: `POST /logout` (`allDevices: false`) and clear stored token/user.
- The backend rejects an access token as soon as its session is revoked (logout, refresh rotation), so an old token is useless after a refresh.

Endpoint reference: [`../docs/api-map.md`](../docs/api-map.md) (verify against the backend controller — parts are outdated).

### Services + React Query

Pattern per domain in `src/services/<domain>/`:
- `<domain>.service.ts` — object with axios calls (`orderService`, `productService`, `cashboxService`).
- `<domain>.queries.ts` — query-key factory (`orderQueryKeys`, …) + hooks (`useOrders`, `useOrderById`, `useCreateOrder`, `useProducts`, `useCashboxList`, `useCloseCashbox`, `useStoreById`, `useCreateStaff`, …).
- `<domain>.types.ts` — request/response types (`cashbox`, `store`).

Domains: `auth`, `cashbox` (+ `useOpenCashboxes`, `useOpenCashbox`), `customer` (search/create customers), `dashboard` (owner only, `/dashboard/*`: `dashboardService.getSummary` / `getTeam` / `getActivity`, `useDashboardSummary`, `useDashboardTeam`, `useDashboardActivity`), `debt` (`useDebtors`, `useDebtor`, `useRepayDebt`, `useCreateDebt` — invalidates debt + customer queries), `order-assistant` (`useTranscribeAudio`, `useMatchOrderText`, `useOrderAssistantFeedback`), `order` (+ `useSaveOrder`, `useCreateOrderPayment`, `useAddToOrder`, `useReturnOrder`, `usePayoutReturn`, `useCancelOrder` — `DELETE /orders/:id`), `product` (+ `useProductVariantSearch(warehouseId, text)`, `useStockMovements`, `useInventoryMovement`, `useArchiveProduct`, `useRestoreProduct`, `useCreateProduct`, `useCreateProductVariants`, `useUpdateProduct`), `category` (`useStoreCategories`, `useCategoryTree`, subcategory mutations, product form: `useStoreBrands`, `useStoreAttributes`, `useTags`, `useAttributeValues`, `useCreateAttributeValue`), `store` (owner's store, `useCreateStaff`, staff: `useStaffList`, `useStaff`, `useUpdateStaff`, `useDeactivateStaff`, `useActivateStaff`), `admin-store-application` (platform ADMIN, `/admin/store-applications*`: `useAdminApplicationsInfinite`, `useAdminApplicationCounts`, `useAdminApplication`, `useApproveApplication`, `useRejectApplication`, `approvalErrorInfo`), `admin-store` (platform ADMIN, `/admin/stores*`: `useAdminStoresInfinite`, `useAdminStoreCounts`, `useAdminStore`, `useAdminStoreStaff`, `useCreateAdminStore`, `useUpdateAdminStore`, `useSuspendStore`, `useResumeStore`, `useCreateStoreWarehouse`, store catalog editor `useCatalogDictionary` / `useConnectCatalogItem` / `useDisconnectCatalogItem`, catalog pickers `useRootCategories`, `useAllBrands`, `useAllAttributes`), `telegram-shop` (owner: `useTelegramShop`, `useConnectTelegramBot`, `useDisconnectTelegramBot`, `useCreateNotifyLink`, `useSendTelegramTest`; staff requests: `useOnlineOrdersInfinite(status)`, `useOnlineOrderCounts`, `useOnlineOrder`, `useConfirmOnlineOrder`, `useRejectOnlineOrder` — `/telegram-shop/bot*` and `/online-orders*`; `confirmOnlineOrder(id, warehouseId, dates?)` / `useConfirmOnlineOrder({ id, warehouseId, dates? })` — dates for a rental request, also invalidates rental queries; types `OnlineOrderKind`, `ConfirmDates`, `RENTAL_NOT_AVAILABLE`).

List hooks of the working warehouse take `warehouseId` in their params and an `enabled` flag: `useProducts(params, enabled)`, `useOrders(params, enabled)`, `useOrdersInfinite(params, enabled)`, `useTodaySalesSummary(warehouseId, enabled)`, `useCashboxList(params, enabled)`, `useRentalsInfinite(params, enabled)`, `useRentalSummary(enabled, warehouseId)`, `useRentalAgenda(from, to, warehouseId, enabled)` — pass `useWorkingWarehouse().isReady` as `enabled`.

Prisma `Decimal` fields (`price`, `totalAmount`, `retailPrice`, …) arrive as strings — wrap in `Number()` before arithmetic.

API errors: NestJS returns `{ message: string | string[] }` — show it with `getApiErrorMessage(error, fallback)` from `src/libs/api-error.ts`.

### Order flow (sale)

- **Cart state** lives in `src/screens/order/cart/cart-store.ts` (`cartStore` + `useCart()`, a small `useSyncExternalStore` store) and is shared by the cart, search and scanner screens. One cart at a time; `OrderCartScreen` resets it on mount (`startNew` / `loadOrder`). Order-level discount: `cartStore.applySetDiscount(target)` / `clearDiscount()` via `OrderDiscountSheet`, using `src/libs/set-discount.ts` (same algorithm as rental; see `docs/features/orders.md` §16).
- **Saving**: `useSaveOrder()` creates the order on the first save (`POST /orders`) and then replaces its content (`POST /orders/items`, which deletes lines left out). «Бронь» saves and goes back; «Оплатить» saves and opens `pay/[id]`.
- **Prices**: lowering = `sale` (absolute per unit), raising = `retailPrice` (`PriceSheet`). Only owner/manager may lower (`canLowerPrice()` in `src/libs/roles.ts` — UX only, the backend enforces it).
- **Totals** in the cart are a preview; `OrderPayScreen` uses the saved order. It never sends overpayment: cash is reduced by the change. A partial payment needs a customer (`CustomerPickerSheet`).
- **Warehouse**: a new cart uses the working warehouse (`useWorkingWarehouse`, see below; filled in when it loads after the screen opened). There is no warehouse choice in the cart. A cart prefilled from a product card keeps the product's warehouse.
- **Types**: list `Order` has only the `warehouse` object (no `warehouseId`); `OrderDetail.warehouseId` exists.
- **Debt due date**: when part of the order stays on debt, the pay screen offers «Вернуть до» (optional; chips 1 неделя / 2 недели / 1 месяц / Без срока from `libs/due-date.ts`, shared with «Новый долг») → `debtDueAt` = end of the local day. `useCreateOrderPayment` also refreshes debtors.
- **Payment cashbox** (2026-11-15): when money is paid and the employee has no own open cashbox (`GET /cashbox/open` → `isMine`), `OrderPayScreen` opens `CashboxPickerSheet` and sends the picked `cashboxId` with `POST /orders/payment/:id`. A seller never has an own cashbox and always picks one. A sale fully on debt needs no cashbox.

### Order view + return (2026-11-15)

Plan and decisions: [`../billing/docs/order-return/PLAN.md`](../billing/docs/order-return/PLAN.md); business rules [`../docs/features/returns.md`](../docs/features/returns.md). Design artifact page «Заказы» (`OrderDone*`, `OrderReturn*`).

- **Order screen** (`screens/order/view/OrderViewScreen.tsx`, sold / cancelled orders via `OrderDetailScreen`): header `№A1B2C3` (`orderNo()` — first 6 uuid chars upper-case, display only) + badges (`orderBadges()` in `screens/order/order-status.ts`: REFUNDED → «Возврат · частичный / полный», DEBT + `isReturned` → «Долг» + «Частичный возврат», CREDIT return → «Должны клиенту»), hero with «Оплачено» / «Долг» / «Возвращено», info (customer + call, warehouse, seller, «вернуть до» / overdue from `debtDueAt`), items with returned units (`returnedQuantity`), history of payments and the return. Money figures come from `GET /orders/:id` → `settlement` (`debt`, `owedToCustomer`, `refundedOut`) — never computed here.
- **Actions**: «Принять оплату долга» → `(orders)/debt-pay` (`DebtPayScreen` kind ORDER); «Возврат товара» → `(orders)/return/[id]` (`canProcessReturns`, not returned yet, COMPLETED / DEBT); «Выдать деньги» for a CREDIT return → `view/RefundPayoutSheet.tsx` (`usePayoutReturn`, `POST /payment/return/:id`; method + cashbox); «Компенсация за брак» (owner/manager, sold order) → `AddTransactionSheet` with `defaultCategory=DEFECT_COMPENSATION`, `lockCategory`, `orderId`, `title`, `note` (props of `AddTransactionSheet` / `TransactionForm`); cashbox — own open one, else `CashboxPickerSheet`.
- **Return screen** (`screens/order/return/OrderReturnScreen.tsx`): per-line stepper, reason chips + comment, hero «Вернуть клиенту» / «Долг уменьшится на» / both (preview only), «Выдать сейчас» (one method) / «Выдать позже». Sends `returnPayments: []` + `payoutMethod` (now) or no payout (later / debt only) — the backend computes amounts and status. A payout without an own open cashbox opens `CashboxPickerSheet` (→ `cashboxId`). Success → toast from the response (`paidOut`, `status`) + back. Hook `useReturnOrder` (invalidates orders, cashboxes, products, debtors, customers).
- **Orders list** (`OrderPage`, `OrderCard`): «Завершённые» tab = COMPLETED, DEBT, REFUNDED; `№` and the first badge from `orderBadges()`.
- i18n: `orderView.*`, `orderReturn.*`, `sale.pay.due*`, `payment.category.DEFECT_COMPENSATION`.

### Orders list filter (2026-11-15)

Plan and decisions: [`../billing/docs/order-filter/PLAN.md`](../billing/docs/order-filter/PLAN.md); rules [`../docs/features/orders.md`](../docs/features/orders.md) §15. No design mock-up — built from existing sheets.

- **List** (`OrderPage`): `useOrdersInfinite` (`services/order/order.queries.ts`, page 20, `onEndReached` loads the next page; query key includes the filters) with the working warehouse + `filterParams(filter, tab)`. Filter button with a count badge (`activeFilterCount`), a row of removable chips (✕) under the tabs, switching the tab drops the status filter (period and customer stay), empty state «Нет заказов по фильтру» + «Сбросить».
- **Model** (`screens/order/filter/order-filter.ts`): `OrderFilter` (period, custom `from`/`to` local days, customer, statuses), `periodDays`, `filterParams` → `GET /orders` params (`status`, `fromDate`/`toDate` = local day bounds, `dateBy` — `sold` on «Завершённые», `created` on «Активные», `customerId`, `owedToCustomer`), `toggleStatus` («Должны клиенту» = `OWED` is exclusive), `TAB_STATUSES` («Активные» → CREATED / HOLD; «Завершённые» → COMPLETED / DEBT / REFUNDED / OWED; none picked = all of the tab). Params sent by `orderService.getOrders`.
- **Sheet** (`screens/order/filter/OrderFilterSheet.tsx`): period chips Сегодня / Вчера / 7 дней / 30 дней / Свой период (two `DatePickerSheet` fields «С» / «По»); customer row → `CustomerPickerSheet allowCreate={false}` (pick-only; search by name or phone via `GET /users/customers?search=`); status chips of the current tab; «Сбросить» / «Показать».
- `CustomerPickerSheet` prop `allowCreate` (default `true`) hides customer creation.
- **Someone else's order**: the backend lets a seller open any order of their warehouses; `OrderDetailScreen` opens someone else's CREATED/HOLD order (not owner/manager — `canLowerPrice`, not the order's cashier) read-only in `OrderViewScreen`, which shows no debt for an unpaid order (UX only — the backend rejects the edit). A HOLD one gets «Принять оплату» → `pay/[id]` (any employee may take a colleague's payment, own warehouses — decided 2026-11-15; `orderView.payOrder`).
- i18n: `orderFilter.*` (ru / uz / en).
- **Cancel a saved order** (2026-12-01): `OrderCartScreen` with an `order` prop (CREATED/HOLD) shows a «Отменить заказ» link under «Бронь/Оплатить» → `ConfirmSheet` (tone danger) → `useCancelOrder` (`DELETE /orders/:id`, invalidates orders) → toast + back. i18n `sale.cart.cancel*`. Reachable only for owner / manager / the order's cashier (`OrderDetailScreen` routing); the backend enforces. The customer of a Telegram-shop order is notified by the backend, nothing to do in the client.

### Order assistant (2026-11-23, text + voice)

Design and stages: [`../billing/docs/voice-order/DESIGN.md`](../billing/docs/voice-order/DESIGN.md), [`PLAN.md`](../billing/docs/voice-order/PLAN.md) (stages 2–3); design artifact page «Голосовой заказ» (`Voice*`, `OrderVoiceAdded`). API: `../docs/api-map.md` → «Order Assistant Module».

- **Who sees it**: only when the store has `orderAssistantEnabled` (`hasOrderAssistant(user)` in `libs/roles.ts`, from `/auth/me`) — switched by a platform admin in the admin store card («Дополнительные функции» → «Голосовой помощник», `useUpdateAdminStore`). UX only: the backend answers 403 `ORDER_ASSISTANT_DISABLED`.
- **Entry**: «Голос» pill in the cart's search row and a third button in the empty cart → `screens/order/voice/VoiceInputSheet.tsx`, tabs «Голос» / «Написать текстом» (text: one line = one product) → `voiceStore.start(cart.warehouseId, text)` → `(orders)/voice`.
- **Voice tab** (stage 3): `use-voice-recorder.ts` (`expo-audio`: m4a AAC mono 16 kHz 32 kbps; web — MediaRecorder webm/Opus, `canRecordVoice()` hides the tab without `getUserMedia`); level bars + timer, auto-stop at 60 s; «Отмена» / «Готово». Then `POST /order-assistant/transcribe` **inside the sheet** («Распознаём речь…»); the recording is kept until it succeeds — offline / 429 / 503 show «Повторить» + «Записать заново» + «Написать текстом»; 422 → back to idle with «Не расслышали»; mic denied → «Нет доступа к микрофону» + «Открыть настройки» (native). Recognized text goes to `onSubmit` like typed text (with `sampleId` when the store keeps recordings). Works in Expo Go (no dev build needed); `app.json`: `expo-audio` plugin + mic text — `expo-image-picker` must **not** have `microphonePermission: false` (it blocks RECORD_AUDIO on Android).
- **Review** (`VoiceReviewScreen.tsx`, `VoiceRowCard.tsx`): `POST /order-assistant/match` (mutation, runs on open / «Искать заново» / «Ещё»); editable text; summary chips; a card per phrase — MATCHED (variant + «Изменить вариант»), AMBIGUOUS (radio list of candidates, out-of-stock ones disabled, «Показаны N из M»), NOT_FOUND («Найти вручную»). Errors: offline / disabled / 429 / 400 (too many products) with «Повторить» where it helps.
- **State**: `voice-store.ts` (`voiceStore`, `useVoice`) — transcript + rows + kept recordings (`sampleIds`, `parts`: first text + each «Ещё»); each row keeps `selected` and `source` (`ACCEPTED` / `PICKED` / `CHANGED` / `MANUAL`) for feedback.
- **Voice data (stage 4)**: `hasVoiceDataConsent(user)` (`Store.voiceDataConsent` from `/auth/me`) → the voice tab shows «Запись сохраняется, чтобы улучшить распознавание». `feedbackSamples()` sends the kept recordings with `feedback`; the review text goes as `transcriptFinal` only for a one-recording session. Consent: owner — «Настройки магазина» → «Голосовой помощник» (shown when the assistant is on; saving «off» deletes the recordings — red note), admin — store card «Дополнительные функции» → «Сохранять записи голоса» (inline confirmation). `rowSkips()` marks rows the cart would reject (stock 0, or more units than in stock counting the cart and the rows above) — same rules as `cartStore.addVariant`.
- **Manual search**: `OrderSearchScreen` picker mode (`search?pick=<rowKey>&q=<phrase>`) — query prefilled, «Выбрать» sets the row (`voiceStore.setManual`) and goes back; no cart bar, no scanner.
- **Add**: «Добавить в корзину (N)» → `cartStore.addVariant` per row (qty 1, catalogue price) → toast «Добавлено товаров: N…» → back to the cart; `POST /order-assistant/feedback` fire-and-forget (chunks of 30). Saving the order is the cart's usual flow.
- i18n: `voiceOrder.*`, `adminShop.features.*`.

### Debtors flow (stage 8)

A debt is owed to the **store**: every employee (seller, cashier, manager, owner) sees all debtors and may accept a repayment. Business rules: [`../docs/features/debt.md`](../docs/features/debt.md).

- **Profile**: card «Должники» (count + total from `useDebtors().summary`) for every employee → `/(tabs)/(profile)/debtors`.
- **List** (`screens/debt/DebtorsScreen.tsx`, `GET /debt/debtors`): hero «Общий долг» + chip «Клиентов: N», tiles «Дольше 30 дней» (`over30`) / «Погашено за месяц» (`paidInPeriod` — DEBT_PAYMENT in the month; the app sends `monthRange()` from `libs/date.ts`), search, `Segmented` По сумме / По дате (`sort`). Rows by customer with an age badge: > 30 days `err`, ≥ 21 `warn`, else neutral. Row tag «до STHM» (`ListCard` `tag`) when `debtsCount > 0`; the meta shows «вернуть до DD.MM» / «просрочен с DD.MM» when the row has `dueAt` (instead of the last payment). Header button «+ Долг» for `canCreateDebt(user)` (`libs/roles.ts`, = `canLowerPrice`: owner / manager / admin — UX only) → `debtors/new`.
- **Customer** (`DebtorScreen.tsx`, `GET /debt/debtors/:customerId`): the customer's open debts (ORDER / MANUAL); with a single debt it opens the payment right away (`router.replace`). A MANUAL debt row has a badge «вернуть до DD.MM» (neutral) / «просрочен с DD.MM» (`err`) from `dueAt` / `overdue`.
- **New debt** (`DebtNewScreen`, `debtors/new`, `POST /debt` via `useCreateDebt()`, design canvas page «debtors», artboards `DebtNew*`): customer (required; `CustomerPickerSheet`, «Добавить клиента» opens it in create mode via the `startCreating` prop; rows show «должен {amount}» from `debtTotal`), amount in the hero block, dates «Создано» (default today, past allowed, `DatePickerSheet` max today) and «Вернуть до» (`DatePickerSheet` min = created; chips 1 неделя / 2 недели / 1 месяц counted from today / «Без срока»), comment (≤ 500), note «в кассу деньги не попадут». Sends `createdAt` = start of the local day (omitted when today) and `returnedAt` = end of the local day (omitted = no term). Errors: client/amount after a submit attempt, date error live, server error banner above the button; the button is disabled while the form is empty. Success → toast «Долг добавлен. Имя · сумма UZS» + back. Non owner/manager → «нет доступа» (UX only; the backend allows only OWNER/MANAGER).
- **Payment of one debt** (`DebtPayScreen.tsx`, design «OrderPay» in debt mode): remaining, progress, method tiles + amounts (`PaymentMethodsInput`, shared with `OrderPayScreen`), cash change, payment history. `useRepayDebt()` → ORDER: `POST /payment` (no stock movement), MANUAL: `POST /debt/payment`. Overpayment is never sent (cash minus change); the backend rejects it anyway.
- **Cashbox**: with an own open cashbox (`GET /cashbox/open` → `isMine`) the backend takes it. Otherwise `CashboxPickerSheet` (`components/cashbox`): «Открыть свою кассу» (`POST /cashbox` on the working warehouse; shown only when `canOpenCashbox(user)` — owner / manager / cashier; a seller sees texts `debtors.cashbox.textSeller` / `noneSeller`) or pick another open cashbox → `cashboxId`. `GET /cashbox/open` lists only cashboxes of the employee's warehouses (owner: the whole store).
- i18n: top-level `debtors.*` (incl. `addDebt`, `beforeSthm`, `dueBy`, `overdueSince`), `debtNew.*`, `datePicker.*`, `sale.customer.owes`.

### Owner dashboard (2026-11-24)

Plan and decisions: [`../billing/docs/dashboard/PLAN.md`](../billing/docs/dashboard/PLAN.md); business rules [`../docs/features/dashboard.md`](../docs/features/dashboard.md); API `../docs/api-map.md` → «Dashboard Module». Design canvas page «Дашборд». Device QA pending.

- **Access**: Profile row «Дашборд» only when `canSeeDashboard(user)` (`libs/roles.ts`, owner only — UX; backend `/dashboard/*` answers 403 to anyone else). Route `(profile)/dashboard` → `screens/dashboard/DashboardScreen`.
- **Filters**: period chips Сегодня / Вчера / 7 дней / Этот месяц / Прошлый месяц / Свой период (two `DatePickerSheet`s, ≤ 31 days) → local day bounds (`dashboard-period.ts`); warehouse sheet (`DashboardWarehouseSheet`, shown with 2+ warehouses) independent of the working warehouse. A one-day period gives an hourly chart (`granularity` from the backend).
- **Main block**: `useDashboardSummary` (one request): hero revenue + tiles, `BarChart` (plain `View`s, tap selects a bar, no chart package), payment methods, income / expenses (purchase on its own line), top products, debts. **«Показать ещё отчёты»** (`DashboardMore`) opens block 1 «Сотрудники и склады» (`useDashboardTeam`) and block 2 «Время, возвраты, аренда» (`useDashboardActivity`), each requested only when opened; open blocks stay open on a period / warehouse change. The rental card is hidden when `rental` is `null`.
- **Rules**: every figure comes from the backend (display only); revenue is event-dated, so a return shows as a minus in the period it was made. No comparison with the previous period, no stock card.
- i18n: `dashboard.*` (incl. `dashboard.more.*`) in ru / uz / en; labels reuse `order.paymentMethod.*`, `payment.category.*`, `orderReturn.reasons.*`.

### Telegram shop (owner)

Plan and decisions: [`../billing/docs/telegram-shop/PLAN.md`](../billing/docs/telegram-shop/PLAN.md) (stage 5); API `../docs/api-map.md` → «Telegram Shop Module». Not device-tested; the Mini App (stages 6–8) is not built.

- **Access**: Profile card «Telegram-магазин» only when `hasTelegramShop(user) && canConnectTelegramShop(user)` (service on, owner — UX; the backend answers 403 / `TELEGRAM_SHOP_DISABLED`). Route `(profile)/telegram-shop` → `screens/telegram-shop/TelegramShopScreen.tsx`; `ConnectBotForm.tsx` is the connect / change form. Service `services/telegram-shop/` (`GET · PUT · DELETE /telegram-shop/bot`, `POST …/notify-link`, `POST …/test`).
- **Not connected**: 4-step instruction (BotFather → token), «Открыть @BotFather», form «токен + адрес магазина» (format check as on the backend, UX only; the token is a password field and not kept in the screen after success).
- **Connected**: bot card (`@username`, bot link, Mini App address), status of the chat for requests, «Привязать чат / группу» (the link is created **in advance**, before the tap — on web the browser blocks opening Telegram after an async request), «Проверить», «Тестовое сообщение», «Изменить токен или адрес», «Отключить бота» (confirmation sheet). No «copy link» (no clipboard package — it would need a native rebuild): address and bot link are selectable and open with a button.
- **States**: no access, service off, server not configured (`TELEGRAM_NOT_CONFIGURED`), loading, error.
- A platform ADMIN cannot connect a bot for a store from the app (the backend accepts `storeId`, no screen).
- i18n: `telegramShop.*` (ru / uz / en).

### Online requests

Requests from the Telegram shop (customer → store). Rules: [`../docs/features/orders.md`](../docs/features/orders.md) §17; API `../docs/api-map.md` → «Staff requests API». Not device-tested.

- **Access**: Profile card «Онлайн-заявки» when `hasTelegramShop(user) && canHandleOnlineOrders(user)` (owner / manager / seller — UX; cashier and warehouse staff get 403). The card shows a **badge with the number of new requests** (`useOnlineOrderCounts`, counters from the backend).
- **List** (`screens/online-orders/OnlineOrdersScreen.tsx`, route `(profile)/online-orders`): tabs «Новые · N / Принятые · N / Отклонённые · N» (counts from `GET /online-orders` → `counts`), pages of 20 (`useOnlineOrdersInfinite`), pull-to-refresh.
- **Card** (`OnlineOrderScreen.tsx`, `online-orders/[id]`, `GET /online-orders/:id`): customer (call), address, comment, «клиент уже в системе / будет создан», items with the request price and «Сейчас …» when the price changed, «Снят с продажи», totals. A new request: **warehouse picker with «Хватает / Не хватает» and what is missing** (from the backend, per warehouse), «Подтвердить» (confirmation sheet → `POST …/confirm { warehouseId }`) and «Отклонить» (`RejectOnlineOrderSheet`: reason + quick reasons → `POST …/reject`). After confirming → the created order (normal order screen: discount, payment); a handled request shows who / when handled, the reject reason, «Открыть заказ».
- **Rental requests** (`kind: 'RENTAL'`, rental-via-Telegram stage 4, 2026-11-29; no separate screen, the same list and card handle both kinds; plan `../billing/docs/telegram-shop/RENTAL-PLAN.md`): the list row shows the «Аренда» tag and the period (`rentalPeriodText`) instead of the region. The card shows a «Период аренды» card (dates + days from the backend; «Изменить даты» via `DateRangeSheet` → `startDate`/`endDate` sent on confirm; «Вернуть даты клиента»; note that prices are for the whole period and prepayment / collateral are taken at issue). The warehouse picker is «Свободно / Занято на даты» (free units on the dates, computed by the backend), «Снят с аренды» for a line no longer rentable. Confirm creates a **booking** (stock unchanged); with changed dates the button stays enabled even if the shown availability is «Занято» — the server decides. 409 `NOT_AVAILABLE` → `onlineOrders.rentalBusy` in the confirm sheet (request stays new). Success → the booking `/(tabs)/(rentals)/[id]` (`rentalId`); a handled rental request shows «Бронь создана» + «Открыть бронь» (`GET /online-orders/:id` → `rentalId`).
- **Errors**: `customerNotified: false` → «не удалось написать клиенту в Telegram — позвоните» (confirm and reject); 409 `ONLINE_ORDER_ALREADY_HANDLED` → toast + refresh; 400 `INSUFFICIENT_STOCK` → list in the sheet. `useConfirmOnlineOrder` invalidates requests, orders, customers and cashboxes.
- Helpers: `online-order-format.ts`. Stock, prices and availability are never computed here.
- i18n: `onlineOrders.*` (ru / uz / en).

### Rental (phase 6, in progress)

Wedding-salon rental: business rules [`../docs/features/rental.md`](../docs/features/rental.md), API [`../billing/docs/rental/03_RENTAL_API.md`](../billing/docs/rental/03_RENTAL_API.md), plan `../billing/docs/rental/04_RENTAL_IMPLEMENTATION_PLAN.md` (phase 6). UI source: the STHM screens artifact, pages «Аренда · …».

- **Store modes**: `Store.salesEnabled` / `rentalEnabled` come with the profile (`user.staff.store`). `useStoreMode()` → `{ salesEnabled, rentalEnabled, isMixed, navMode, setNavMode }` — UX only, the backend rejects what the store has turned off.
- **Store settings** (`screens/profile/StoreSettingsScreen.tsx`, OWNER): two switches; turning off the only enabled mode switches to the other (both off is impossible; the backend rejects it too). `PUT /store/:id` no longer takes `brandIds` / `attributeIds` (2026-11-24 — the catalog is admin-only), so `useUpdateStoreModes` sends only the modes / consent. After saving: a newly enabled rental sets the menu to rental on this device, and `useAuth().refreshUser()` reloads the profile so the menu follows at once.
- **API**: `services/rental/` — `rentalService` (every `/rental` endpoint), hooks in `rental.queries.ts` (`useRentals`, `useRentalSummary`, `useRental`, `useRentalAvailability`, `useRentalCalendar`, `useSimilarVariants`, `useCleaningConflicts`, mutations). Every mutation stores the returned details and invalidates rentals, cashboxes, orders and debts. Money fields are Decimal strings — display only.
- **Set discount**: `libs/set-discount.ts` — an exact copy of `billing_ui/src/app/shared/utils/set-discount.ts` (algorithm in `docs/features/rental.md#set-discount-distribution`). Change both or neither.
- **List** (`screens/rental/RentalListScreen.tsx`): search `q` (debounced), quick filters `view` with counters from `GET /rental/summary`, pages via `useRentalsInfinite`. Order per filter (`viewSort` in `rental-format.ts`): bookings by `startDate` asc, rentals out by `endDate` asc, «Все» by `startDate` desc. Rows are grouped by the day they are about (booking — issue day, out — return day) with overdue ones (backend `overdue` flag) in «Просрочено»; group counts are of the loaded rows only.
- **Card** (`screens/rental/RentalDetailScreen.tsx`): totals (`HeroCard`), stages, customer (call), dates, items with per-line state (in salon / with customer / returned / dry cleaning until — from `returns[].items[].availableFrom`), collateral, payments (payments, penalties, early-return and cancel refunds), bottom actions by status and `dueAmount`, «⋯» menu for a booking (a `Sheet`, not an RN `Modal`): «Изменить» → `edit/[id]`, «Отменить бронь» (OWNER/MANAGER) → `CancelRentalSheet`. «Выдать» → `issue/[id]`, «Принять оплату» → `pay/[id]`, «Вернуть залог» → confirmation sheet (`POST /rental/:id/collaterals/:cid/return`; enabled after full payment or on a cancelled booking, warns about items still out; several held — one button per collateral). «Принять возврат» → `return/[id]`.
- **Booking form** (`screens/rental/form/RentalFormScreen.tsx`, new and `edit/[id]` — BOOKED only): warehouse — the booking's (edit), the item's (started from an item card) or the working warehouse; no warehouse chips; customer (`CustomerPickerSheet`), dates (`DateRangeSheet` — own month grid, no date-picker package; one day → back next day by 12:00), items from `useRentableVariantSearch` (product search filtered to `canRent` + day price) with free units from `useRentalAvailability` («Свободно N из M» / «Занято» + «Заменить» → `ReplaceItemSheet`, `GET /rental/similar`), services (`ServiceSheet`), total with a set discount: OWNER/MANAGER type the agreed total and `distributeSetDiscount` spreads it over the lines (sellers keep saved discounts only — the backend enforces it). Totals are a preview. Booking dates are salon dates: `salonDate()` in `rental-format.ts` converts backend boundaries by the fixed UTC+5 offset (Hermes may lack time zone data). A new booking opens `pay/[id]?created=1`.
- **Payment and collateral** (`screens/rental/RentalPayScreen.tsx`, `POST /rental/:id/payments`): `PaymentMethodsInput` (cash change as in debt payments) + collaterals (Паспорт / Золото / Другое, several). Money needs a cashbox — own open one or `CashboxPickerSheet`; a collateral alone does not. Also opened by «Принять оплату» on the card.
- **Issue** (`RentalPayScreen mode="issue"`, `POST /rental/:id/issue`, design «Аренда · выдача»): «Осталось оплатить», a checklist of the lines (the backend issues the whole booking — every line must be ticked, the checklist is UX only), collateral: a held one is shown; without one — add one or confirm the «Без залога» switch (the backend records `issuedWithoutCollateral`), optional extra payment (cashbox as in payments). Date and stock checks are the backend's (errors shown on the screen).
- **Cancel** (`screens/rental/CancelRentalSheet.tsx`, `POST /rental/:id/cancel`, OWNER/MANAGER, BOOKED): «Внесено», refund 0 … paid (chips Всё / Половина / 0), refund method when > 0, reason. A refund needs a cashbox (own or `CashboxPickerSheet`); the rest stays as income. A warning banner shows when the booking holds unreturned collateral, and `CollateralCard` in `RentalDetailScreen` shows a hint when the booking is CANCELLED and collateral is still held (i18n `rental.collateral.cancelWarn` / `cancelledHint`); collateral is NOT returned automatically — reminder only.
- **Return** (`screens/rental/RentalReturnScreen.tsx`, design «Аренда · возврат»; return moment = now, backdating is web-only): lines still out (checkbox, «сколько вернули» stepper for qty > 1, dry cleaning switch + days, default `variant.defaultCleaningDays`). Every number comes from `useRentalReturnPreview` (`POST …/returns/preview` as a query, debounced by a JSON key, previous data kept): plan / fact days, overdue → the penalty is prefilled once with `suggestedPenalty` + «Просрочка N дн.» (manual, editable; a penalty needs a reason — no preview without it), early return → refund chips 0 / «за N дн.» (`unusedDaysAmount`) + amount ≤ `maxEarlyReturnRefund` for OWNER/MANAGER, a note for sellers; totals, due (payment, optional; the rest → debt when fully returned) or `cashOutAmount` (method required). Submit is enabled only when the preview matches the inputs. Cleaning conflicts (`useCleaningConflicts`) are a warning. Money in/out needs a cashbox (own or `CashboxPickerSheet`).
- **Calendar** (`screens/rental/RentalCalendarScreen.tsx`, list header icon → `calendar`, design «Аренда · календарь»): month / week grid with ↑ issues and ↓ returns per day and the picked day's lists, from `useRentalAgenda` (`GET /rental/agenda` — the backend decides the day: a started booking and an overdue return are «today»). Grid helpers (`monthGrid`, `weekStart`, `formatMonth`, …) are in `rental-format.ts`.
- **Item card** (`screens/rental/product/RentalProductScreen.tsx`, design «Аренда · карточка вещи», 2026-11-09): the product card in rental mode — `(products)/[id]` when `navMode === "rent"` (rental-only store or «Аренды» menu), and `(products)/rental/[variantId]` (from the sale card «Аренда» row `RentalPriceRow` or a similar item of another product) with the variant preselected. Variant chips per attribute with free units `N/M` on the picked dates or today (`RentalVariantPicker`, `useRentalAvailability` over all rentable variants), dates on the month occupancy grid (`RentalDatesCalendar`, `useRentalCalendar` of the variant; `pickRangeDay` / `effectiveEnd` from `rental-format.ts` are shared with `DateRangeSheet`: one day → back next day by 12:00, past days locked). Result (`RentalAvailabilityResult`): free N of M + price preview «дни × цена» + «Вернуть до 12:00»; partly / all busy → who holds the units (`GET /rental/calendar` on the period: `rentals[].code/overdue`, cleanings); busy → «Свободно с …» + «Сдвинуть на …» from `nextFreeStart` (`GET /rental/availability?nextFree=true`; `null` with an overdue unit → «когда освободится — неизвестно») and free similar items (`GET /rental/similar`). Nearest bookings and planned dry cleanings with cancel (`RentalVariantActivity`). OWNER/MANAGER «Управление»: links only — «Цена и аренда» (`rental-form`), «История движения» (`history`), «Отправить в химчистку» (`cleaning`); a not-rented variant shows «Включить аренду» → `rental-form`. Bottom button «Забронировать · даты · сумма» → `(rentals)/create?productId&variantId&startDate&endDate`. Attribute helpers (`buildNameById`, `buildAttributeMap`, `getVariantAttrs`, `findVariantByAttrs`) live in `libs/product-utils.ts`, shared with the sale card.
- **«Цена и аренда»** (`screens/rental/RentalItemFormScreen.tsx`, OWNER/MANAGER): `canRent`, day price, default dry-cleaning days, sale price (shown only when the store sells) — `useUpdateVariant` (`PUT /product/variants/:id`, `price` always sent). Units owned are read-only — stock changes go through «Приход / Списание» (StockMovement).
- i18n: `rental.*`, `storeSettings.*`, `navigation.rentals` / `navigation.newBooking`.

### Summaries (sales and cashbox)

All totals come from the backend; the client sends its local day bounds from `todayRange()` (`libs/date.ts`, also `formatTime`, `formatDayMonth`, `isSameDay`), because the server time zone may differ.

- **Orders screen**: HeroCard «Продажи сегодня» — `useTodaySalesSummary()` (`services/order/order.queries.ts`, `GET /orders/summary`, type `OrdersSummary`): chip «Заказов: N», tiles Оплачено / В долг. Scope by role is decided by the backend.
- **Cashbox list**: `CashboxTodayHero` from `GET /cashbox` → `today` (`CashboxTodaySummary`): «Сегодня в открытых кассах» (chip «Открыто: N», Приход/Расход за сегодня) or «Нет открытых касс» + «Последняя закрыта сегодня/вчера/DD.MM в HH:MM». Rows show the shift: open «с 09:00» (another day «с 20.10, 09:00»), closed «16.10, 09:00–19:30» (`closedAt`).
- **Cashbox details**: hero Приход/Расход and `PaymentMethodTiles` (`byMethod`) from `GET /cashbox/:id` → `summary` (`CashboxSummary`). A closed cashbox: label «Итог смены», «Смена 16.10 · 09:00 – 19:30». Actions by `cashboxRights(user, cashbox.sellerId)` (`libs/roles.ts`, UX only): «Расход» on someone else's cashbox only for owner / manager; closing only for the own cashbox or the owner. A failed transaction shows a toast (`payment.transactionFailed` fallback).
- **Open from the list** (`CashboxListPage`, 2026-11-24): «Открыть кассу» only for `canOpenCashbox(user)` → `ConfirmSheet` (working warehouse preselected, chips of `useWorkingWarehouse().warehouses` when there are several) → `useOpenCashbox()` (`POST /cashbox`, balance 0 — change goes in as «Приход») → toast + the new cashbox's screen; an API error (e.g. already open on that warehouse) shows in the sheet.
- **Cashbox list scope** (backend): owner — store; manager — their warehouses; seller / cashier / warehouse — own cashboxes + open cashboxes of their warehouses.
- Balances and shift totals include all payment methods (CASH, CARD, Click, Перечисление).
- i18n: `order.summary.*`, `payment.today.*`, `payment.shiftTotal`, `payment.shift`, `payment.since`.

### Product flow

- **List** (`ProductListScreen`): search + chips «Все · N», store top categories (`GET /category/:storeId/categories`), «Мало · N» (toggle, combines with a category), «Архив · N» (owner/manager only via `canManageProducts()`, `archived=true`; excludes «Мало»; «Все» clears category and archive; archived `ProductCard` shows a «В архиве» badge; an archived draft opens the card, not step 2). Filtering, counts and the low-stock threshold come from `GET /product` (`search`, `categoryId`, `lowStock`; `counts`, `lowStockThreshold`). `ProductCard` badge is `err` when the total ≤ `lowStockThreshold`, else `ok`.
- **Card** (`ProductDetailScreen`): «В заказ · {sum}» opens `AddToOrderSheet` — «Новый заказ» fills the cart (`cartStore.startNew(product.warehouseId)` + `addVariant(variant, quantity)`) and opens `/(tabs)/(orders)/create?keep=1` (`OrderCartScreen` `keepCart` keeps the prefilled cart); an open CREATED/HOLD order of the product's warehouse → `useAddToOrder` (GET order → add to the variant's line, keeping its price → `POST /orders/items`) + toast «Товар добавлен в заказ».
- «Приход / Списание» (`StockMovementSheet` → `POST /warehouse/:id/inventory`) and archive «В архив» (`DELETE /product/:id`; was «Удалить товар», Archive icon; confirmed in a danger `ConfirmSheet`, API error shown in the sheet) are shown only to owner/manager (`canManageProducts()` in `libs/roles.ts` — UX only). «История» (`StockHistoryScreen`, `GET /product/variants/:id/stock-movements`) — all staff.
- **Archived card** (`product.isArchived`, 2026-11-24, plan `../billing/docs/product-archive/PLAN.md`): read-only — warn banner «В архиве» + «Вернуть из архива» (owner/manager → `ConfirmSheet` (primary, error shown in the sheet) → `useRestoreProduct()` → `PATCH /product/:id/restore`; the returned card replaces the cached one, so the screen switches in place). Hidden: pencil, sale block, «+», «В архив», «Приход / Списание» (`ProductVariantCard` shows it only when `onMovement` is passed), rental row; «История» stays. The route `(products)/[id].tsx` opens an archived product in this card even in rental mode. The backend rejects any change of an archived product with 400 anyway.
- Margin «Продажа · маржа N%» is display-only. The pencil (owner/manager, `canManageProducts()`) opens the card edit `edit/[id]`; the rental price form (`rental-form`) is reached from the rental card → «Управление». Owner/manager «+» in the staff panel opens `variants/[id]` (add variants).
- **Create / edit** (2026-11-14, plan `../billing/docs/product-create/PLAN.md`, design artifact page «Товары», artboards `ProductNew` / `ProductVariants` / `ProductScan`). Two steps, two requests; no shared form store — step 2 loads the product by id, so the same route finishes a draft.
  - «+» on the list — owner/admin only (`canCreateProduct()`; backend `POST /product` is OWNER + ADMIN).
  - **Step 1 «Карточка»** (`screens/product/form/ProductCardFormScreen.tsx`, route `create`): working-warehouse banner, photos (`use-product-photos.ts` + `libs/product-image.ts`: gallery/camera, compression, `POST /image/upload` → presigned PUT with progress, max 5 × 5 MB, tap = make main), name, description, `CategorySheet`, `BrandSheet` (store brands; brand required), attribute chips (store attributes), tag chips (existing values, optional). «Далее» → `POST /product` → `variants/[id]`. Edit mode (`edit/[id]`, `productId` prop): prefilled, attributes locked once the product has variants, «Сохранить» → `PATCH /product/:id` → back.
  - **Step 2 «Варианты»** (`ProductVariantsScreen.tsx` + `variant-builder.ts`): value chips per attribute (NUMBER → number input), «+ значение» sheet for owner/admin (`canAddCategory()`, find-or-create `POST /category/attribute/value`); variants = all combinations minus removed (no attributes → one); «Одинаково для всех»; per variant qty / cost / price, margin badge (display only), barcode input + `BarcodeScanModal`. Save: all three empty → dropped, partly filled → inline error, 409 → highlights the variant with that barcode. Existing combinations are skipped when adding to an existing product; «Изменить» opens `edit/[id]`; «Добавить варианты позже» on a draft → list. Success → product card + toast.
  - **Drafts** (`isDraft` from `GET /product`): «Черновик» badge (warn), no price/stock; tap → `variants/[id]` for owner/manager.
  - i18n: `productForm.*`, `productVariants.*`.
- **Categories** (2 levels: store direction → product subcategory, one shared dictionary; rules in [`../docs/features/products.md`](../docs/features/products.md)): names come from the backend — `name` (Russian) + `nameUz` / `nameEn`, shown with `categoryLabel(c, i18n.language)` / `productCategoryLabel(product, …)` from `libs/category.ts` (never a `category.*` i18n key — that block was removed). API and hooks in `services/category/` (`useStoreCategories`, `useCategoryTree`, `useCreateSubcategory`, `useUpdateSubcategory`, `useDeleteSubcategory`). The product list chips are the subcategories of the store direction. `components/product/CategorySheet.tsx` — subcategory picker with search over all languages and «Добавить «…»» for OWNER/ADMIN (`canAddCategory()`, UX only); used by the product form (step 1). Admin store card «Каталог»: tap a subcategory → `SubcategorySheet` (rename / translations / delete).
- `libs/product-utils.ts`: `getVariantLabel`, `getLatestCostPrice` (skips movements without a cost; the cart's `latestReceiptCost` too).
- **Attribute names** (2026-11-22, plan `../billing/docs/attribute-i18n/PLAN.md`): like categories — `name` is Russian (primary), `nameUz` / `nameEn` translations from the backend (`attributeNameUz` / `attributeNameEn` on value items). Show them only via `libs/attribute.ts`: `attributeLabel(attr, i18n.language)`, `attributeTitle()` = «Длина (м)» with the unit translated by `unitLabel()` (units are stored in Russian: м, см, мм, кг, л, шт…; unknown ones as is). `buildNameById(attributes, language)` returns translated names — they are also the keys of `buildAttributeMap` / `getVariantAttrs` / `findVariantByAttrs`, so build `attributeNames` from `nameById`, not from `a.name`. Values are not translated. Orders / cart / rentals show values only.

```tsx
const { data, isLoading, isError, refetch } = useOrders(params);
```

Always handle loading / error / empty states (`components/common/LoadingState`, `EmptyState`).

`services/toast.service.ts` exports **types only** — use `toast` from `components/base/Toast`.

---

## Authentication

`src/provider/AuthProvider.tsx` exports `AuthProvider`, `useAuth`, `AuthStatusEnum` (`loading` | `authenticated` | `unauthenticated`).
`useAuth()` → `{ isAuthenticated, authStatus, user, login(data), logout() }`. On start it reads the token (`getAccessToken`) and loads `GET /auth/me`. `logout()` sends `POST /logout` with `allDevices: false` (this device only).

Login screen (`screens/login/LoginPage.tsx`): HTTP 429 (backend rate limit on `POST /login`) → `errors.tooManyAttempts` (ru / en / uz).

Role checks in the UI are UX only — the backend enforces permissions.

- Owner = `user.role === UserRole.OWNER` (not `staff.role`). The owner's store is `user.staff.storeId`.
- Owner-only UI: Profile → «Сотрудники» (list, card, edit, new employee). The screens also show «нет доступа» for non-owners.
- Owner / manager / admin UI: `canLowerPrice()` (cart price lowering) and `canCreateDebt()` (Debtors → «+ Долг», `debtors/new`) in `src/libs/roles.ts`.
- Cashbox UI (2026-11-15): `canOpenCashbox()` (owner / manager / cashier / admin — «Открыть свою кассу») and `cashboxRights(user, sellerId)` (`expense`, `close`) in `src/libs/roles.ts`.
- Owner / manager (not admin) UI: `canProcessReturns()` — «Возврат товара», «Выдать деньги», «Компенсация за брак» on the order screen (backend: OWNER any warehouse, MANAGER own warehouses).
- Telegram shop UI (2026-11-27, `src/libs/roles.ts`, UX only): `hasTelegramShop(user)` (`store.telegramShopEnabled`, switched on by a platform admin), `canHandleOnlineOrders(user)` (owner / manager / seller, not admin — requests), `canConnectTelegramShop(user)` (owner — connecting the bot). The backend checks all three (`/online-orders`: OWNER, MANAGER, SELLER; `/telegram-shop/bot`: OWNER + ADMIN, service flag).
- A deactivated employee gets 401 on every request (backend, 2026-11-09): the refresh fails and the app logs out.
- Platform ADMIN = `isAdmin(user)` (`src/libs/roles.ts`); has no `staff` — Profile only (see «Tabs»), debtors are hidden and not loaded (`useDebtors(params, enabled)`).

### Suspended store

A store suspended by an admin gets 403 `{ code: 'STORE_SUSPENDED' }` on every request except `GET /auth/me` (backend `SubscriptionGuard`, rules in [`../docs/features/stores-warehouses.md`](../docs/features/stores-warehouses.md) → «Store Status»).

- `src/api/axios-instance.ts` emits `onStoreSuspended()` on such a 403 → `AuthProvider` reloads `GET /auth/me` → `isStoreSuspended(user)` (`user.staff.store.status === 'SUSPENDED'`) → the root layout shows the `suspended` route instead of the tabs.
- `ShopSuspendedScreen` (`src/screens/admin/`): owner — reason, date, «данные сохранены», «Связаться с поддержкой» (`SUPPORT_URL` = `https://t.me/sthm_support`); employee — «обратитесь к владельцу»; «Выйти». When the app returns to the foreground (`AppState` active) it reloads the profile, so a resumed store opens again.
- The `Store` model has `status`, `suspendedAt`, `suspendReason`.

---

## Working warehouse

`src/hooks/use-working-warehouse.ts` → `useWorkingWarehouse()` → `{ warehouseId, warehouse, warehouses, isReady, setWarehouseId }`. Business rules: [`../docs/features/stores-warehouses.md`](../docs/features/stores-warehouses.md) → «Working warehouse».

- One warehouse at a time, chosen in Profile → «Рабочий склад» (`screens/profile/WorkingWarehouseCard.tsx`: card + `Sheet`). Saved on the device (`sthm23-working-warehouse`); a saved warehouse the user can no longer use falls back to the first available one.
- Available: the owner — every active warehouse of the store (`useStoreById`; the owner's own `staff.warehouse` rows hold only the first one), others — `useStaffWarehouses()` (`/auth/me`).
- Filtered by it (`warehouseId` query param): products, orders + «Продажи сегодня», cashboxes, rentals (list, counters, calendar), the staff list and its count in Profile. Created on it: new cart, new booking, own cashbox (owner / manager / cashier). **Debtors are not filtered** (store-wide).
- Lists wait for `isReady` (saved choice + the owner's store loaded), so nothing is fetched unfiltered first. `warehouseId` is part of the query keys — switching refetches.
- The backend checks access to the warehouse (403 otherwise); the client choice is UX only.

---

## Staff (OWNER)

Screens in `src/screens/profile/staff/`, design «Профиль» page of the STHM screens artifact (Сотрудники / Сотрудник — карточка / Деактивировать — шит / Неактивен / Изменить данные). API: `/store/staff/*` ([`../docs/api-map.md`](../docs/api-map.md)).

- **List** (`StaffListScreen`, `(profile)/staff`): «Магазин · склад» subtitle, «+ Добавить» → `staff/create` (`CreateStaffScreen`), hero «всего / активны», search (debounced), role chips with counts from the backend (`counts.byRole`), rows: initials (`Avatar`, owner `accent`), «роль · Склад 1, Склад 2» (owner «все склады»), badge Активен / Неактивен (inactive rows `opacity-70`). Filtered by the working warehouse.
- **Card** (`StaffCardScreen`, `staff/[id]`): hero with role + status and tiles «продаж за месяц» (`compactAmount`), orders, time in the team (`stats` from the backend for `monthRange()`), rows phone (call) / login / warehouses. Active: «Изменить данные», «Сбросить пароль» (**disabled**, not built), «Деактивировать» → `DeactivateStaffSheet` (reason chips). Inactive: «Доступ закрыт {date} · Деактивировал … · причина …» + «Восстановить доступ». The owner's card and your own are read-only.
- **Edit** (`StaffEditScreen`, `staff/edit/[id]`): name, phone (`+998` + 9 digits), login, role (`StaffRolePicker`, shared with the create form), warehouses (several, «новый» badge), «изменено» marks, «Изменено: …» note; sends only changed fields; button disabled without changes. No photo yet — initials.
- Helpers: `staff-format.ts` (`formatPhone`, `formatNationalPhone`, `PHONE_PREFIX`/`PHONE_DIGITS`/`STAFF_LOGIN_PATTERN`, `roleLabel`, `warehousesLabel`, `compactAmount`, `tenureLabel`).
- Not built: password reset, photo, «на смене», «последний вход».
- i18n: `staff.*`, `workingWarehouse.*` (`staffCreate.*` — the create form).

---

## Store registration (applicant)

Stage 4 of [`../billing/docs/store-registration/PLAN.md`](../billing/docs/store-registration/PLAN.md) (2026-12-02; not device-tested, no UI test runner). API: [`../docs/api-map.md`](../docs/api-map.md) → «Store Applications (public)». The admin «Заявки» tab is stage 5 (built 2026-12-02, see «Admin stores»).

- **Access**: unauthenticated only. Login link «Зарегистрироваться» → `/register` (`screens/register/RegisterScreen`; `?edit=1` = «Исправить заявку»). `/register-status` (`RegisterStatusScreen`; `?duplicate=1` = the phone already has an application under review, no token).
- **Flow**: one form — Магазин (name, business kind chips, city = native Select of the 14 region codes of backend `uz-regions.ts`, address, INN optional 9 digits), Владелец (full name, +998 phone, login `^[A-Za-z0-9._]{3,40}$` with free-login suggestion chips on `LOGIN_TAKEN`, password 8–100, comment optional). Validation is UX only. `POST` → saves id + token on the device → `router.replace('/register-status')`. 409 `APPLICATION_PENDING` → status screen with `duplicate=1`. Edit mode: prefilled from the status `form`, password optional (empty = keep), fields flagged by the admin highlighted until touched, rejection reason shown, sends `PATCH`.
- **Status screen**: polls `GET` every 30 s (stops on APPROVED; pull-to-refresh); PENDING / APPROVED / REJECTED, number «A-1042», 4-step timeline, bot card «Подтвердите номер в Telegram» while the phone is not confirmed. Buttons: «Войти в STHM» (clears the saved application, opens login with the login prefilled), «Исправить заявку», «Написать в поддержку» (`https://t.me/sthm23_support`), «Вернуться ко входу». Empty state (nothing saved), error state with retry.
- **Login screen**: banner card for a saved application (на проверке / подтверждён / отклонена → status screen); the login of an approved application (or the `login` route param) is prefilled once; the saved application is dropped after a successful login of an approved one.
- **Telegram only** (decision 2026-12-01): the design's SMS / Telegram choice is not built; a static «Ответ придёт в Telegram» card instead.
- **Bot opening**: native opens `botLink` (`Linking.openURL`) right after a successful POST; web does not auto-open (the browser blocks popups after an async request) — the status screen has the button «Открыть @sthm23_bot».
- **Token storage**: `libs/application-storage.ts` (`applicationStore` load / save / clear / subscribe, hook `useSavedApplication()`, key `sthm23_store_application`): the secret status token is in `expo-secure-store` on native, AsyncStorage on web (same approach as `token-storage.ts`).
- **API**: `services/store-application/` — `storeApplicationService` (create / getStatus / update, header `X-Status-Token`), `useCreateStoreApplication` (also saves id + token), `useStoreApplicationStatus(saved, { poll })` (404 clears the saved copy, no retry on 4xx), `useUpdateStoreApplication`, `applicationErrorInfo(error)` → `{ code, suggestions }`.
- i18n: `register.*` (ru / uz / en); the login link uses `login.signUpLink` (the legacy `signUp.*` block was removed 2026-12-02).

## Owner start

Stage 7 of [`../billing/docs/store-registration/PLAN.md`](../billing/docs/store-registration/PLAN.md) (2026-12-02; not device-tested; `tsc` clean, web export bundles). First-login checklist for the store owner; no backend change.

- **Screen**: `screens/owner-start/OwnerStartScreen.tsx`, route `(profile)/start`. Hook `use-owner-start.ts` reads backend data: working warehouse, `useCashboxList` total, `useStaffList({})` `counts.total - 1` (without the owner), `useProducts` `counts.all`. Steps: warehouse / cashbox / staff / products; a step is done when its value > 0. The client does not decide anything beyond display.
- **«Позже»**: `libs/owner-start-storage.ts` (AsyncStorage key `sthm23-owner-start-later:<userId>`).
- **«Пропустить» per step** (2026-12-02): a step the store does not need; skipped counts as handled (progress, «Начать продавать», Profile card), «Вернуть» undoes it. Shared store `useOwnerStartSkips` in `libs/owner-start-storage.ts` (key `sthm23-owner-start-skipped:<userId>`, JSON list of step ids). Opening a step runs `router.dismissTo('/(tabs)/(profile)')` first, so the checklist is no longer on top of the Profile stack («Назад» and the Profile tab show the Profile).
- **Auto-open**: once per app start from `app/(tabs)/_layout.tsx` (`useOwnerStartAutoOpen`) — owner only, all data loaded, steps incomplete, no «Позже».
- **Profile card** «Настройка магазина · N из 4» (`MobileProfilePage`) is shown until all steps are done.
- **«Начать продавать»** (all done) → rentals tab in rental nav mode, otherwise orders.
- i18n: `ownerStart.*` (ru / uz / en). Design: canvas page «Вход», artboard OwnerStart.

---

## Admin stores (platform ADMIN)

Profile → card «Магазины · N» (shown to ADMIN instead of «Рабочий склад»). Screens in `src/screens/admin/shops/` (+ `shop-format.ts`, `ShopSheets.tsx`, `NewShopSheets.tsx`), API `services/admin-store/` → `/admin/stores*` ([`../docs/api-map.md`](../docs/api-map.md) → «Admin Stores»). Business rules: [`../docs/features/stores-warehouses.md`](../docs/features/stores-warehouses.md) → «Admin Store Management».

- **List** (`AdminShopsScreen`, `(profile)/shops`): segment (`ShopsTopBar`) «Магазины | Заявки · N» (badge = pending count from `GET /admin/store-applications/counts`), summary by status, search, status chips with counts (`counts` from the backend), mode chips, infinite pages of 10; skeleton / error / empty («Создать первый магазин») / not found states.
- **Store catalog editor** (2026-11-24, plan `../billing/docs/store-catalog/PLAN.md`): in the card's «Каталог» block «Изменить» on «Бренды · N» / «Атрибуты товаров · N» (`CatalogGroupHeader`) → `StoreCatalogScreen` (`kind` brands | attributes; routes `shops/[id]/brands`, `shops/[id]/attributes`). Connected list with «Товаров: N» / unused, «Отключить» (a used item is locked → sheet «Нельзя отключить» with the count, backend 409 `IN_USE`); dictionary «Справочник» with debounced search (`GET /admin/catalog/*`), most connected first; «Подключить»; «Создать „…“» (brand — connect by name at once; attribute — `AttributeSheet`). Changes save immediately (`useConnectCatalogItem` / `useDisconnectCatalogItem` invalidate the store card and the dictionary); the error toast has no «Повторить» (tap the row again). `AttributeSheet` takes async `onAdd`, `subtitle`, `submitLabel`, `initialName`, `onNameChange` and `conflict` (409 `ATTRIBUTE_EXISTS` → «Подключить его»). Tap a connected attribute → `AttributeEditSheet`. Not device-tested yet.
- **Attributes in «Каталог»** (2026-11-22): tap an attribute chip → `AttributeEditSheet` (`PATCH /category/attribute/:id` via `useUpdateAttribute`: rename + uz / en translations, no delete; 409 shown). «Новый атрибут» (`NewShopSheets`) has optional uz / en fields; an attribute matching a catalog one in any language is reused (`attributeHasName`).
- **Card** (`AdminShopScreen`, `shops/[id]`): hero with status, term and tiles; suspended banner + «Возобновить работу»; owner read-only + call; mode switches (the last one can't be turned off — error text); warehouses (always shown active — warehouse status is a later task) + «Новый склад» sheet (`POST /warehouse`); staff preview + «Все сотрудники» (`AdminShopStaffScreen`, `shops/[id]/staff`, read-only); catalog; «Данные заявки» (filled fields only); «Дополнительные функции» → «Голосовой помощник» switch (`orderAssistantEnabled`, see «Order assistant») and «Telegram-магазин» switch (`telegramShopEnabled`, 2026-11-27, stage 1 of `billing/docs/telegram-shop/PLAN.md` — only the flag via `useUpdateAdminStore`, no Telegram shop screens yet; not in the create-store screen); «Показатели — скоро». «⋯» → menu sheet: Переименовать, Приостановить (effects, reason chips, comment) / Возобновить (paid until +1 / +3 months / no payment).
- **New store** (`AdminShopNewScreen`, `shops/new`): name, category (top-level chips, `GET /category`), address, INN (9 digits), comment, first warehouse; new owner (full name, `+998` phone, login, password); brands — chips + `BrandSheet` (existing from `GET /category/brand` or a new name); attributes — chips from `GET /category/attributes` + `AttributeSheet` (name, type Текст / Число / Да-Нет, unit for numbers; values are added with products); modes; trial banner. Client validation mirrors the DTO (UX only); 409 shown above the button; on success → the card + toast.
- **Applications** (stage 5 of `../billing/docs/store-registration/PLAN.md`, 2026-12-02; not device-tested; API `services/admin-store-application/` → `/admin/store-applications*`, [`../docs/api-map.md`](../docs/api-map.md) → «Admin Store Applications»): «Заявки» tab = `ApplicationsTab` (queue «На проверке» by default, status chips with counts, search by store / owner / phone / A-number, pages of 10, pull-to-refresh, skeleton / error / empty). Card `AdminApplicationScreen` (`shops/application/[id]`): store + owner data, phone / bot state chips, pre-flight note from `account.state` / `canApprove` / `blockReason` (rules are not recomputed on the client), rejection / approval result sections, «Одобрить» / «Отклонить». `RejectApplicationSheet`: reason ≤ 500 + field chips (`REJECT_FIELDS`), no `Alert`. «Одобрить» → `shops/new?applicationId=…`: `AdminShopNewScreen` prefilled from the application (name, region + address, INN, comment; modes: RENTAL → rental only, else sale), the owner section is a read-only applicant card with an optional login override (required when `loginTaken`); submit = `POST …/approve`; `LOGIN_TAKEN` / `APPLICATION_NOT_PENDING` / `ACCOUNT_NOT_ELIGIBLE` (reason) mapped to texts; `applicantNotice` `NO_CHAT` / `FAILED` → error toast; success → `router.dismissTo('/(tabs)/(profile)/shops')`. The category is still picked by the admin (no business kind → category mapping).
- i18n: `adminApplications.*`, `adminShops.*`, `adminShop.*`, `storeCatalog.*`, `adminShopNew.*`, `shopSuspended.*`.

---

## Storage Keys

| Key | Where | Purpose |
|---|---|---|
| `my_billing_access_token` | `LOCALE_STORAGE_KEYS.TOKEN` (`models/app.models.ts`), via `libs/token-storage.ts` | Access token — **`expo-secure-store`** on iOS / Android, AsyncStorage on Expo web. A copy left in AsyncStorage by an older app version is moved to SecureStore once. |
| `my_billing_current_user` | `LOCALE_STORAGE_KEYS.USER` | Cached user (AsyncStorage) |
| `sthm23-theme-mode` | `ThemeStorageKey.THEME_MODE` (`hooks/use-theme-control.ts`) | Theme mode |
| `sthm23-nav-mode` | `hooks/use-store-mode.ts` | Bottom menu mode (sale / rent) |
| `sthm23-working-warehouse` | `hooks/use-working-warehouse.ts` | Working warehouse id |
| `sthm23_store_application` | `libs/application-storage.ts` | Saved store application `{ id, token, … }` — token in SecureStore on native, AsyncStorage on web |
| `sthm23-owner-start-later:<userId>` | `libs/owner-start-storage.ts` | Owner pressed «Позже» on the start checklist (no auto-open) |
| `sthm23-owner-start-skipped:<userId>` | `libs/owner-start-storage.ts` | Checklist steps the owner skipped (JSON list of ids) |
| `sthm23_app-language` | `assets/i18next/i18next.ts` | Language |

---

## Internationalization

- `assets/i18next/i18next.ts` exports `AppLanguage` (`auto` | `en` | `ru` | `uz`), `setAppLanguage()`, `getSavedLanguageOption()`, default `i18n`.
- Device language is used if it's en/ru/uz, otherwise `ru`.
- **Uzbek dates**: Hermes has no `uz` locale data (`uz-UZ` falls back to English), so `screens/rental/rental-format.ts` builds Uzbek day / month / weekday strings by hand (`formatDay`, `formatDayTime`, `formatLocalDay`, …). Use these shared formatters for dates (order screens, `DateRangeSheet` do) instead of `toLocaleDateString` with `uz`.
- Strings live in `assets/i18next/locales/{en,ru,uz}.ts`. Add every new key to all three.

```tsx
const { t } = useTranslation();
t('navigation.products');
```

---

## Forms

React Hook Form + Zod (`@hookform/resolvers/zod`). Wrap fields with `FormControl` from `components/base`. Client validation is UX only — the backend validates again.

---

## Adding Packages

- Use `npx expo install <package>` so versions match SDK 57.
- This repo resolves packages from the **public npm registry** (see `package-lock.json`). If the global npm config points elsewhere, pass `-- --registry=https://registry.npmjs.org/`.

---

## Verification

There is no test runner and no ESLint config yet (`npm run lint` would try to set ESLint up).

```bash
npx tsc --noEmit                         # Type-check — must stay at 0 errors
npx expo export --platform android       # Bundles the app: catches CSS/import errors
npx expo start --clear                   # Run with a clean NativeWind cache
```

Changes to `app.json` (icon, splash, name) need a native rebuild (`npx expo prebuild --clean` / new dev client).

---

## Known Issues

- Client-side totals that belong to the backend: order subtotal/discount preview (`OrderCartScreen`); display-only previews in `OrderViewScreen` (net total after a return) and `OrderReturnScreen` (hero sums — the backend decides the amounts).
- Not built yet (disabled buttons / `ComingSoonScreen`): cashbox filters, order-level discount. Staff creation has no «comment» field (not stored by the backend).
- `scripts/reset-project.js` (referenced by `npm run reset-project`) is missing.
- **Typed routes** (`.expo/types/router.d.ts`) regenerate only when Metro starts: after adding a route run `npx expo start` once. `expo export` does **not** refresh them, so `tsc` may fail on a new route until then.
- Telegram shop screens (owner setup, online requests) are built but not device-tested; `area` names in requests come from the backend in Russian only (stay Russian on uz / en).

---

## Troubleshooting

**Styling not applied** — check `metro.config.js` uses `withNativewind`, `babel.config.js` has `nativewind/babel`, then `npx expo start --clear`. Remember Tailwind only generates classes that appear in source; dynamic class strings (`` `gap-${n}` ``) are not generated unless the full class appears somewhere.

**Web build: blank page, `Cannot read properties of undefined (reading 'default')` at `FlatList`** (Linux builds only) — `nativewind/babel` rewrote react-native-web's own relative imports into `react-native-css/components/*` (a react-native-css 3.0.x bug that only matches POSIX paths), creating a require cycle. `babel.config.js` applies `nativewind/babel` through `overrides` with an `exclude` function for `node_modules/react-native-web/` — keep it until react-native-css fixes `parseReactNativeWebSource`. A Windows build passing proves nothing here: check the Linux (CI) build.

**Custom font not applied** — make sure the class sets a family (`type-*`, `font-onest-*`) and that the root layout finished loading fonts.

**"A Jetpack Compose view must be rendered as a direct child of <Host>"** — wrap `@expo/ui` Compose components in `<Host>`, or use RN components (a `Sheet` list for pickers — not `Select`, it crashes on web; `CustomIcon` for icons).

**Navigation type errors after adding a route** — `rm -rf .expo && npx expo start`.

---

## Related Documentation

- Root entry point: [`../AGENTS.md`](../AGENTS.md)
- Design system: [`DESIGN_SYSTEM.md`](./DESIGN_SYSTEM.md) · Components: [`COMPONENTS.md`](./COMPONENTS.md) · Examples: [`src/components/base/EXAMPLES.md`](./src/components/base/EXAMPLES.md)
- Docs index: [`../docs/INDEX.md`](../docs/INDEX.md) · Features: [`../docs/features/`](../docs/features/) · API map: [`../docs/api-map.md`](../docs/api-map.md)
- Backend: [`../billing/AGENTS.md`](../billing/AGENTS.md)

---

**Remember**: This app **displays data** and **handles user interactions**. **Business logic lives in the backend.** Always use the versioned Expo docs (v57).

**Last updated**: 2026-12-02 (admin store applications UI)
