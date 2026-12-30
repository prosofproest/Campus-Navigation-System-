# AIET Smart Campus Navigation System — Bug Report

All issues discovered during Phase 6 QA verification were classified, fixed, and re-verified.

| ID | Severity | Component | Description | Resolution | Re-Test Status |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **BUG-01** | **High** | `OutdoorMap.tsx` | CartoDB basemap tile URLs (`basemaps.cartocdn.com`) rendered `"API KEY REQUIRED"` watermarked tiles in unauthenticated browser sessions. | Switched to OpenStreetMap standard tiles (`tile.openstreetmap.org`) with a CSS dark-mode filter in `src/index.css`. | **FIXED & VERIFIED** |
| **BUG-02** | **High** | `OutdoorMap.tsx` | Unmounting/hiding Leaflet during rapid offline/mode transitions triggered an in-flight animation error (`Cannot read properties of undefined (reading '_leaflet_pos')`). | Kept Leaflet container mounted (toggled visibility via CSS), disabled zoom/fade animations on unmount, and called `map.stop()` before `map.remove()`. | **FIXED & VERIFIED** (`0` page errors) |
| **BUG-03** | **Medium** | `AppShell.tsx` | Desktop `<aside>` and mobile sheet both called `renderSectionBody()` simultaneously, causing duplicate DOM IDs (`#nav-start-select`, `#qr-public-url`) and double-mounted effects. | Added a `matchMedia('(min-width: 768px)')` guard so only the active viewport's panel mounts. | **FIXED & VERIFIED** |
| **BUG-04** | **Medium** | `AppShell.tsx` | In Mobile Fullscreen Navigation Mode, toast notifications at `bottom-24` overlapped the floating Zoom/Simulate bar. | Adjusted toast vertical offset to `bottom-36` during `isNavigating` mode. | **FIXED & VERIFIED** |
| **BUG-05** | **Low** | `src/context/CampusContext.tsx`, `AdminSection.tsx` | `oxlint` reported 5 React Compiler `set-state-in-effect` / `only-export-components` warnings (0 errors). | Deferred (non-blocking; no runtime impact). | **OPEN (LOW)** |
