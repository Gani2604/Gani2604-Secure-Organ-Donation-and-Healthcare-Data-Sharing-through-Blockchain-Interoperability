# Wallet Connect & Navigation Debug Notes

## Issues Observed
- Clicking "Connect" or "Get Started" showed a minimal spinner (just a small slash) on an otherwise blank page.
- Full-screen blocking spinner was triggered by `App.tsx` whenever `isConnecting` was true, hiding the underlying UI and giving impression of hang.
- Navigation links originally used `<a href>` forcing full page reloads (now replaced by `<Link>` components).
- `walletStore.connect` did not return any success indicator; calling code could not know when to navigate.
- Missing `finally` clause meant a thrown error before the final `set` block could leave `isConnecting` true (less likely but unsafe).
- Spinner styling lacked explicit sizing of inner element so only border segment visible (slash effect).

## Fixes Implemented
1. Refactored `walletStore.connect`:
   - Returns `boolean` for success/failure.
   - Added comprehensive console logging.
   - Ensures `isConnecting` is reset in a `finally` block.
   - Guards against re‑adding event listeners.
2. Updated `LandingPage.handleGetStarted`:
   - Awaits boolean result; navigates on success.
   - Added debug logs.
3. Replaced `<a>` tags with `<Link>` in `PublicLayout` (previous step) and corrected stats route (`/stats`).
4. Added temporary debug console statements for wallet connection lifecycle.
5. (Planned improvement left for future) Spinner could be improved visually; not yet restyled.

## Recommended Next Enhancements
- Replace console logs with toast notifications (e.g., show connection success or error via `sonner`).
- Add a non-blocking overlay spinner instead of removing entire screen content (adjust already done partially by avoiding early return in `App` if desired).
- Improve `LoadingSpinner` component: add inner div size styles `w-full h-full` and maybe thicker border.
- Persist last used wallet address in storage for auto-reconnect logic.
- Add network mismatch detection + prompt to switch.

## How to Verify
1. Open dev tools Console.
2. Click "Connect Wallet" / "Get Started".
3. Observe log sequence:
   - `[LandingPage] Get Started clicked...`
   - `[walletStore] connect() invoked`
   - `[walletStore] Requesting accounts...`
   - `[walletStore] Accounts returned: [...]`
   - `[walletStore] Network:` object
   - `[walletStore] Wallet connected successfully`
   - `[LandingPage] connect() returned true`
4. Should navigate to `/dashboard/patient` (default role) once connected.

## Rollback Instructions
If needed, revert changes in:
- `src/store/walletStore.ts` (connect function)
- `src/pages/public/LandingPage.tsx` (handleGetStarted)

Commit these changes once validated.
