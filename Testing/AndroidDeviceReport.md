# AIET Campus Navigation System — Android Device Report

**Date:** 2026-12-29  
**Device:** `668206c` (`CPH2707IN`, Override resolution `1080×2378`)  
**APK:** `android/app/build/outputs/apk/debug/app-debug.apk`

## 1. Device Verification Results

| Check | Observed Result | Status |
|---|---|---|
| **APK Installation (`adb install -r --no-streaming`)** | Pushed `4.92 MB` in `0.008s`, installed `Success`. | **PASS** |
| **Cold Launch (`am start -W -S`)** | `LaunchState: COLD`, `TotalTime: 1283 ms`, `WaitTime: 1299 ms`. | **PASS** |
| **Granted Runtime Permissions** | `ACCESS_FINE_LOCATION: granted=true`, `CAMERA: granted=true`. | **PASS** |
| **Light & Dark Status/Nav Bars** | `#FFFFFF` with dark icons in Light Mode; `#09090B` with white icons in Dark Mode (`MainActivity.java`). | **PASS** |
| **Search & Keyboard Insets** | Results scroll cleanly above open Android keyboard (`02-search-keyboard-scroll.png`). | **PASS** |
| **Map Markers & Collision Avoidance** | Smaller pills; colliding labels collapse to dots (`Library & MBA` dot); `Start` pill on `Campus Gate Walkway`. | **PASS** |
| **Logcat Stability** | Zero `FATAL`, `AndroidRuntime`, or `Uncaught` exceptions. | **PASS** |
| **Physical Camera QR Decode** | Rear camera opens and streams; physical scan of external QR code pending user action. | **PENDING** |
| **Physical Outdoor GPS Walk** | Permission granted; live outdoor walk accuracy pending on-campus test. | **PENDING** |

## 2. Verified Screenshots (`Testing/Screenshots/`)
- `01-real-campus-map.png` — Light Mode Real Campus map, `Start` badge, Destination Card without unverified floors/hours.
- `02-real-route-preview-expanded.png` — Expanded `ROUTE PREVIEW (UNVERIFIED)` card with route and `Main Block` visible above the card.
- `03-demo-fullscreen-nav.png` — Demo Mode Fullscreen Navigation with `Start` offset above `Main Gate` and wrapped controls.
- `04-events-screen.png` — Events screen with Demonstration Data notice.
- `05-more-menu.png` — More screen with Real Campus Mode.
- `06-dark-mode-map.png` — Dark Mode map with `#09090B` status bar and crisp white system icons.
- `07-gps-live-status.png` — GPS locating trigger on Real Campus map (`ACCESS_FINE_LOCATION` granted; indoors waiting on satellite fix).
- `08-backend-connected.png` — Live HTTPS backend **Connected** via `https://localhost:3443` (USB ADB reverse).
- `09-offline-local-route.png` — Offline local A* route preview after `adb reverse --remove-all` + force-stop/reopen.
- `10-backend-reconnected.png` — Automatic reconnection back to **Connected** within 6s of restoring `npm run android:usb` without restarting the app.
