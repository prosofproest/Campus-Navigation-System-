# AIET Smart Campus Navigation System — Test Report

**Test Date:** 2026-12-29  
**Environment:** macOS (Node v22.23.3, npm 10.9.9, Headless Google Chrome via Playwright-Core, SQLite WAL)  
**Final Verdict:** **PASS WITH CAVEATS** (All automated build, A*, backend security, SSE, offline, and responsive UI checks passed; physical smartphone GPS, physical rear-camera QR scan, and iOS Safari install are marked **Pending Hardware Verification**.)

---

## 1. Build & Database Verification

| Check | Command | Observed Result | Status |
| :--- | :--- | :--- | :--- |
| Frontend TypeScript | `npx tsc -b` | Exit code `0`, 0 errors | **PASS** |
| Backend TypeScript | `npx tsc --noEmit --ignoreConfig ... server/index.ts` | Exit code `0`, 0 errors | **PASS** |
| Linter | `npm run lint` (`oxlint`) | Exit code `0`, 0 errors (5 React compiler warnings) | **PASS** |
| Production Build + PWA | `npm run build` | Exit code `0`, `23` precached entries (`803.40 KiB`), `sw.js` & `manifest.webmanifest` generated | **PASS** |
| SQLite Migrations | `npm run db:migrate` | Exit code `0`, migrations applied | **PASS** |
| Demonstration Seeding | `npm run db:seed` | Exit code `0`, 9 buildings, 33 nodes, 38 edges seeded | **PASS** |

---

## 2. Navigation & A* Engine Testing

| Test Case | Observed Result | Status |
| :--- | :--- | :--- |
| All `33 × 33 × 2` (`2,178`) node pairs vs. Dijkstra | `0` distance mismatches; 100% optimal | **PASS** |
| All 9 buildings & 11 rooms reachable from Main Gate | All reachable (`found: true`) | **PASS** |
| Wheelchair-accessible routing (`accessibleOnly: true`) | `0` stair/inaccessible-node violations; CSE-201 reroutes from `302 m` (stairs) to `328 m` (elevator) | **PASS** |
| Temporary route closure (`e1` blocked) | `found: false`, `blockedByClosures: true` with closure message | **PASS** |
| Invalid destination handling | `found: false` with descriptive error | **PASS** |
| Physical phone GPS (`Geolocation API`) & outdoor walk | Hardware GPS & outdoor field walk not available in headless environment | **PENDING** |

---

## 3. QR Testing

| Test Case | Observed Result | Status |
| :--- | :--- | :--- |
| Deep link generation (`buildQRDeepLink`) & parsing (`parseQRPayload`) | Verified for all 6 demo QR anchors (`?start=NODE_ID`, `AIET-QR-*`, `node-*`) | **PASS** |
| QR PNG generation (`QRCode.toDataURL`) | Valid `data:image/png;base64,...` output | **PASS** |
| Browser deep link launch (`/?start=node-ios-corr`) | Positioned user at Apple iOS Lab automatically | **PASS** |
| Invalid QR / empty input handling | Safely rejected (`kind: 'empty'` / unrecognized message) | **PASS** |
| Physical rear-camera `jsQR` scan on Android/iOS | Requires physical smartphone camera & HTTPS | **PENDING** |

---

## 4. Backend, Security & Real-Time SSE Testing

| Test Case | Observed Result | Status |
| :--- | :--- | :--- |
| `GET /api/v1/health` & `GET /api/v1/campus` | `200 OK`, returns 9 buildings | **PASS** |
| Unauthenticated `/api/v1/admin/*` access | `401 Unauthorized` | **PASS** |
| Login rate limiter (8 failures, 9th attempt) | `429 Too Many Requests` with `Retry-After` header | **PASS** |
| CSRF validation on `POST`/`PATCH`/`DELETE` | Missing/invalid `x-csrf-token` returns `403 Forbidden` | **PASS** |
| Admin Event CRUD + Edge Closure + Audit Logs | `201`/`200`, persisted in SQLite, logged in `audit_logs` | **PASS** |
| Logout & expired session rejection | `401 Unauthorized` after logout or expiry | **PASS** |
| Two-browser SSE synchronization (`/api/v1/stream`) | Notice published in Admin context appeared automatically in Visitor context | **PASS** |

---

## 5. Offline, PWA & Responsive UI Testing

| Test Case | Observed Result | Status |
| :--- | :--- | :--- |
| Manifest & PNG icons (`192`, `512`, `maskable-512`) | `200 OK` on all assets | **PASS** |
| Offline mode (`ctx.setOffline(true)`) | `Offline Cache` badge shown, `Offline Schematic Map` rendered, A* routing worked, Admin writes blocked | **PASS** |
| All 6 viewports (`320x568` to `1440x900`) × Light/Dark | `overflowX: false`, mobile nav `minHeight: 44px`, `0` page errors | **PASS** |
| All 5 Judge Demo Scenarios (A–E) + Fullscreen Nav | Completed end-to-end in Playwright | **PASS** |
| iOS Safari "Add to Home Screen" & Android install prompt | Requires physical smartphone verification | **PENDING** |

---

## 6. Captured Screenshots
Saved in `Testing/Screenshots/`:
- `mobile-320x568-light.png`
- `mobile-390x844-light.png`
- `mobile-390x844-dark.png`
- `tablet-768x1024-light.png`
- `desktop-1440x900-light.png`
- `desktop-1440x900-dark.png`
- `desktop-indoor-svg.png`
- `mobile-fullscreen-nav.png`
- `mobile-offline-schematic.png`
