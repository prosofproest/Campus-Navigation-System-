# AIET Campus Navigation System — Known Limitations

**Date:** 2026-12-29

1. **Physical Campus Survey Pending:**
   - Real Campus outdoor pathways (`realNavigationGraph.json`) and OSM building footprints (`AIET Library & MBA Block`, `AIET Main Block`, `AIET Block 2`) are sourced from OpenStreetMap and have not yet been physically surveyed on foot. Real Campus routes are therefore restricted to **Route Preview (Unverified)** until physically verified via the Admin Field Survey tab.
   - `Boys' Hostel` and other unmapped campus facilities in `facilityDirectory.json` have `hasCoordinates: false` and cannot be routed to until surveyed.

2. **Indoor Floor Maps (Demo Only):**
   - Verified indoor floor plans are not yet surveyed; indoor SVG maps and room-level navigation are available only in **Demo Mode** (accessible via **More -> Demo Mode & Simulation**).

3. **Events & Announcements (Demonstration Data):**
   - Sample events and announcements are clearly labeled as Demonstration Data and do not represent official AIET schedules.

4. **Pending Physical Hardware Field Verification:**
   - Live rear-camera decoding of a physical/external QR code (`test-qr-real-main-block.png`) and live outdoor GPS walking accuracy on the AIET Shobhavana Campus require manual physical execution on the smartphone.
