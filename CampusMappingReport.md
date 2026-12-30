# AIET Smart Campus — Phase 9 GIS Mapping Report

**Date:** 2026-12-29  
**Target:** Alva's Institute of Engineering and Technology, Shobhavana Campus, Mijar, Moodbidri  
**GeoJSON Output:** [public/CampusData.geojson](./public/CampusData.geojson)  
**Updated Navigation Graph:** [src/data/realNavigationGraph.json](./src/data/realNavigationGraph.json)

---

## 1. Quantitative Summary (Observed)

| Metric | Count | Classification |
| :--- | :---: | :--- |
| **Buildings Actually Mapped (with OSM Polygons)** | **5** | `osm_sourced` (`AIET Library and MBA Block`, `AIET Main Block`, `AIET Block 2`, `AIET Cauvery A Block`, `AIET Cauvery B Block`) |
| **Verified OSM Road / Access Pathways** | **3** (`real-e1`, `real-e2`, `real-e6`) | `osm_sourced` (NH169 Access Link, ATM path, Cauvery residential road) |
| **Inter-Building Pathways Pending Walk Audit** | **5** (`real-e3`, `real-e4`, `real-e5`, `real-e7`, `real-e8`) | `pending_verification` |
| **Documented Official Facilities in Directory** | **28** | `osm_sourced` (6), `officially_documented` (13), `pending_verification` (9) |
| **Verified Indoor Rooms / Floor Plans** | **0** | Pending physical survey & NAAC 4.1.1 PDF access (`401 Unauthorized` on `cloud.aiet.org.in`) |
| **Non-AIET Buildings Explicitly Excluded** | **2** | *Alva's Homeopathy College* (`way/1301696880`, `node/8196808570`) |

---

## 2. Database & Mode Separation
- **SQLite Backup:** Created pre-Phase 9 backup in `data/backups/aiet-campus-pre-phase9-*.db`.
- **Schema Migration v2:** Applied `polygon_json`, `osm_id`, and `verification_status` columns to `buildings`, `nav_nodes`, and `nav_edges`.
- **Real GIS vs. Demo Mode:**
  - App defaults to **Real Campus GIS Mode** (`dataMode: 'real'`), rendering real OSM building polygons, real Haversine distances (`57 m` to Library & MBA Block, `127 m` to Main Block, `220 m` to Block 2, `359 m` to Cauvery A, `392 m` to Cauvery B), and OpenStreetMap attribution.
  - **Demo Simulation Mode** (`dataMode: 'demo'`) remains preserved separately for indoor SVG floor-plan and elevator demonstrations.

---

## 3. Build, Routing & Visual Verification Results
- **Frontend & Backend TypeScript + Vite Build:** Passed (`0` errors, `PWA v2.0.0`, `23` precached entries).
- **SQLite Migration v2:** Applied cleanly (`npm run db:migrate`).
- **Real Graph A* Routing:** All `5` OSM-mapped AIET buildings reachable from `NH169 Campus Access Link`; `accessibleOnly: true` conservatively rejects unverified paths.
- **Screenshots Captured:**
  - `Testing/Screenshots/real-gis-desktop-1440x900.png`
  - `Testing/Screenshots/real-gis-route-desktop.png`
  - `Testing/Screenshots/real-gis-mobile-390x844.png`
