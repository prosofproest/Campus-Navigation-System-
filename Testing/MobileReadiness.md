# AIET Smart Campus Navigation System — Mobile Readiness Report

## Responsive Viewport Verification (Headless Chrome)

| Viewport | Light Overflow | Dark Overflow | Mobile Nav Min Touch Height | Status |
| :--- | :--- | :--- | :--- | :--- |
| `320 × 568` (iPhone SE 1st Gen) | None (`false`) | None (`false`) | `44 px` | **PASS** |
| `360 × 800` (Android Compact) | None (`false`) | None (`false`) | `44 px` | **PASS** |
| `390 × 844` (iPhone 14/15) | None (`false`) | None (`false`) | `44 px` | **PASS** |
| `412 × 915` (Pixel / Android Large) | None (`false`) | None (`false`) | `44 px` | **PASS** |
| `768 × 1024` (iPad / Tablet) | None (`false`) | None (`false`) | Desktop Rail (`md+`) | **PASS** |
| `1440 × 900` (Desktop) | None (`false`) | None (`false`) | Desktop Rail (`md+`) | **PASS** |

## Mobile PWA & Smartphone Hardware Checklist
- **PWA Manifest & Icons:** `192×192`, `512×512`, and `maskable 512×512` PNG icons verified (`200 OK`); `display: standalone`.
- **Safe Areas & Dynamic Viewport:** `h-dvh`, `env(safe-area-inset-top)`, and `env(safe-area-inset-bottom)` applied.
- **Offline Fallback:** IndexedDB dataset cache + `OfflineSchematicMap` verified when offline.
- **Pending Physical Smartphone Checks (Before Demo):**
  - Live `navigator.geolocation` GPS fix outdoors on Shobhavana Campus over HTTPS.
  - Live rear-camera `jsQR` scan of printed QR plaques on Android Chrome and iOS Safari.
  - Native "Add to Home Screen" / "Install App" flow on physical Android/iOS devices.
