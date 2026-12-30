# AIET Campus Navigation System — Performance Report

**Date:** 2026-12-29  
**Device:** `668206c` (`CPH2707IN`)

## 1. Build & Bundle Metrics
- **Vite Production Build:** `294 ms` (`2,314` modules transformed).
- **Main JS Bundle (`index-*.js`):** `328.27 kB` (`95.95 kB` gzip).
- **Vendor Splits:**
  - `vendor-leaflet`: `148.17 kB` (`43.01 kB` gzip)
  - `vendor-qr`: `153.14 kB` (`54.44 kB` gzip)
  - `vendor-icons`: `26.84 kB` (`9.74 kB` gzip)
  - Lazy-loaded sections: `QRScannerSection` (`8.26 kB`), `EventsSection` (`11.31 kB`), `MoreSection` (`13.32 kB`), `AdminSection` (`49.51 kB`).

## 2. Android Runtime Metrics (`668206c`)
- **Cold Startup (`am start -W -S`):** `TotalTime: 987 ms`, `WaitTime: 992 ms`.
- **Memory (`dumpsys meminfo edu.aiet.campusnav`):**
  - Native Heap PSS: `42,806 KB`
  - Dalvik Heap PSS: `5,686 KB`
  - `.apk` / `.dex` mmap PSS: `27,895 KB` / `9,194 KB`
- **Routing Performance:** All reachable Real + Demo A* pairs completed in `< 5 ms` total during `Testing/scripts/releaseVerify.ts`.
