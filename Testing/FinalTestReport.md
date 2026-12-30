# AIET Campus Navigation System — Final Release Test Report

**Date:** 2026-12-29  
**Target Device:** Android Physical Smartphone (`668206c`, `CPH2707IN`, 1080×2378)  
**Final APK:** `android/app/build/outputs/apk/debug/app-debug.apk`  
**Backend:** Independent Node.js + Express + SQLite HTTPS server (`https://192.168.134.219:3443`)  
**Release Verdict:** **PASS WITH CAVEATS**

---

## 1. Test Execution Summary

| Category | Executed | Passed | Failed | Pending (Physical) |
|---|---:|---:|---:|---:|
| Build, TypeScript, Lint & Gradle APK | 5 | 5 | 0 | 0 |
| Routing Engine (A* vs Dijkstra, Closures, Accessibility) | 4 | 4 | 0 | 0 |
| Campus Scope & Demo Data Labeling | 3 | 3 | 0 | 0 |
| Backend, SQLite, Security & SSE (Isolated DB) | 7 | 7 | 0 | 0 |
| Android Device Installation, Startup, Permissions & UI | 6 | 6 | 0 | 0 |
| Physical Hardware Field Tests (Live Camera QR Decode, Live Outdoor GPS Walk, Wi-Fi/Cellular Airplane Toggle) | 3 | 0 | 0 | 3 |
| **Total** | **28** | **25** | **0** | **3** |

---

## 2. Passed Tests (Observed)

### Build & Compilation
- `npx tsc -b` — **PASS** (0 errors).
- `npx tsc --noEmit --ignoreConfig --allowImportingTsExtensions ... server/index.ts` — **PASS** (0 errors).
- `npm run lint` (`oxlint`) — **PASS** (0 errors, 9 warnings across 53 files).
- `npm run build` (`vite build` + PWA manifest) — **PASS** (built in ~294 ms).
- `npm run android:build` (`cap sync android` + `gradle assembleDebug`) — **PASS** (`BUILD SUCCESSFUL`).

### Routing Engine & Campus Scope (`Testing/scripts/releaseVerify.ts`)
- **Campus Scope Exclusion:** Verified `Cauvery A`, `Cauvery B`, and `Girls' Hostel` are absent from `realBuildings.json`, `realNavigationGraph.json`, `facilityDirectory.json`, and `public/CampusData.geojson`.
- **Boys' Hostel Directory:** Verified `Boys' Hostel` is present in `facilityDirectory.json` with `hasCoordinates: false` and `buildingId: null` (no fabricated coordinates).
- **Demo Data Labeling:** Verified `realBuildings.json` entries have `isDemoData: false` and sample `events.json` / `announcements.json` have `isDemoData: true`.
- **Real Campus A* vs Dijkstra:** Verified all reachable node pairs in `realNavigationGraph.json` match Dijkstra optimal distance.
- **Demo Campus A* vs Dijkstra & Accessibility:** Verified >100 Demo pairs in both `accessibleOnly: false` and `accessibleOnly: true` modes match Dijkstra and exclude stair edges when `accessibleOnly: true`.
- **Closures, Invalid Nodes & Unverified Warnings:** Verified `e-cse-up-stairs` closure reroutes via elevator, isolated/invalid nodes return `found: false`, and Real Campus routes set `hasUnverifiedSegments: true`.

### Backend, SQLite, Security & SSE (Isolated Temp DB)
- `GET /api/v1/health` and `GET /api/v1/campus` — **PASS** (`200 OK`).
- Unauthenticated admin endpoints (`POST /api/v1/admin/buildings`, `GET /api/v1/admin/audit-logs`) — **PASS** (`401 Unauthorized`).
- Admin login, HTTP-only session cookie, CSRF token cookie, `Cache-Control: no-store` on `/api/v1/auth/me` — **PASS**.
- Missing `X-CSRF-Token` rejected (`403`) and invalid event payload rejected (`400`) — **PASS**.
- Event CRUD (`POST`/`DELETE`) + real-time SSE `events_update` broadcast on `/api/v1/stream` — **PASS**.
- Field Survey (`POST /api/v1/admin/survey/building-entrance` + `PATCH /api/v1/admin/survey/verify`) + cleanup — **PASS**.
- Logout invalidates session (`authenticated: false`) and repeated failed logins trigger `429` rate limit — **PASS**.

### Physical Android Device (`668206c`)
- ADB USB reverse forwarding (`3443`, `3001`) and APK install (`--no-streaming`) — **PASS**.
- Cold launch (`am start -W -S`) — **PASS** (`TotalTime: 1283 ms`, `Status: ok`).
- Runtime permissions (`ACCESS_FINE_LOCATION`, `CAMERA`) — **PASS** (`granted=true`).
- Light Mode & Dark Mode status bar / navigation bar contrast, keyboard-aware search scrolling, and `Start` marker placement (`Campus Gate Walkway`) — **PASS**.
- Unverified Real Campus routes restricted to `ROUTE PREVIEW (UNVERIFIED)` with expandable steps — **PASS**.
- Offline force-stop/reopen local A* routing (`adb reverse --remove-all`) and 5-second automatic SSE/API reconnection (`npm run android:usb`) — **PASS** (`08-backend-connected.png`, `09-offline-local-route.png`, `10-backend-reconnected.png`).
- `logcat` check for `FATAL`, `AndroidRuntime`, and `Uncaught` exceptions — **PASS** (0 crashes).

---

## 3. Pending Physical Hardware Tests (Not Marked Passed)

1. **Physical Camera QR Decoding:** Scanning the generated test QR code (`test-qr-real-main-block.png`, `?start=real-node-main-block`) with the phone's rear camera requires physical aiming by the user.
2. **Physical Outdoor GPS Walk:** Live GPS coordinate accuracy, off-campus detection, and off-route recalculation while walking outdoors on AIET Shobhavana Campus require physical movement on site.
3. **Physical Offline Network Toggle:** Offline local A* routing after disabling Wi-Fi/mobile data on the phone (device screen entered sleep during automated `adb reverse --remove-all` screenshot capture).

---

## 4. Defects Discovered & Fixed During Release Testing

| Severity | Defect | Fix Applied |
|---|---|---|
| **Critical** | QR scanner validated against Demo `graph.nodes` instead of `activeGraph.nodes`, rejecting Real Campus QR codes (`?start=real-node-main-block`). | Updated `activateQRCode` in `src/context/CampusContext.tsx` to use `activeGraph.nodes` & `activeBuildings`; added `real-node-` prefix support in `src/utils/qr.ts`. |
| **Critical** | Workbox Service Worker (`sw.js`) registered inside Capacitor WebView served stale cached JS across APK updates. | Disabled auto SW injection (`injectRegister: null` in `vite.config.ts`) and guarded SW registration in `PwaControls.tsx` for web browsers only. |
| **High** | `EventSource` `onerror` did not update `backendConnected=false`, and `startGpsTracking` searched Demo `graph` instead of `activeGraph`. | Added 5s automatic reconnection polling when `isOnline && !backendConnected`, synced `refreshCampusFromServer()` on SSE reconnect, and switched GPS snapping/distance to `activeGraph` & Real Campus center. |
| **High** | Unverified Real Campus routes offered `Start Navigation` instead of a route preview; default `Start` pin sat on NH169 carriageway. | Restricted unverified Real Campus routes to `ROUTE PREVIEW (UNVERIFIED)` in `AppShell.tsx`; moved `real-node-nh169-entry` to `Campus Gate Walkway` (`13.02367, 74.96668`). |
| **Medium** | Dark-mode Android status bar had white background making white system icons invisible; `ime.bottom` double-shrunk search dropdown; fullscreen nav controls overflowed horizontally; expanded route preview card obscured destination marker; `Start` marker overlapped `Main Gate` pill; `oxlint` flagged `useGpsAsStart`. | Fixed `MainActivity.java` system bar backgrounds & insets, hid simulation/indoor controls when inapplicable + wrapped controls in `FullscreenNavOverlay.tsx`, increased `fitBounds` bottom padding (`340px`) and offset `Start` above overlapping building pins in `OutdoorMap.tsx`, aliased `useGpsAsStart` in `AppShell.tsx`. |
