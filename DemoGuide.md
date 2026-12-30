# AIET Smart Campus Navigation — 5-Minute Judge Demonstration Guide

**Institution:** Alva's Institute of Engineering and Technology, Shobhavana Campus, Mijar, Moodbidri  
**Smartphone HTTPS URL:** `https://192.168.134.219:3443`  
**Public CA Download (Android one-time trust):** `http://192.168.134.219:3001/aiet-local-ca.crt`

---

## 5-Minute Judge Demonstration Script

### 1. Real AIET Campus Map (`0:00 – 0:45`)
- Open `https://192.168.134.219:3443` on the Android smartphone.
- Show **Real GIS Mode** (green `OSM Campus GIS · Survey Pending` badge) displaying actual OpenStreetMap building footprints for **AIET Library & MBA Block**, **AIET Main Block**, **AIET Block 2**, **AIET Cauvery A Block**, and **AIET Cauvery B Block** along NH169.
- Point out the **Real GIS / Demo** toggle and explain why non-AIET sister colleges are excluded and unverified pathways show an explicit amber warning.

### 2. Destination Search & Facility Directory (`0:45 – 1:15`)
- Open **Search** in the bottom bar.
- Search for `"Library"` or `"Main Block"` to jump directly to mapped OSM buildings.
- Tap **Facility Directory** to show all 28 official AIET facilities with clear verification badges (`OSM Sourced`, `Officially Documented · Survey Pending`, `Pending Survey`).

### 3. Live GPS Positioning (`1:15 – 1:45`)
- Open **Route** and tap **Enable** under *Phone GPS Positioning*.
- Show live GPS coordinates, accuracy ring (`±X m`), and how **Live GPS** (green) is visually distinct from **Simulated Demo** (purple).

### 4. QR-Based Navigation (`1:45 – 2:30`)
- Open **QR** in the bottom bar and demonstrate rear-camera `jsQR` scanning (or tap **Simulate** on `AIET-QR-IOS-01` — clearly labeled *Simulated · Not Camera*).
- Show how `?start=NODE_ID` deep links set the starting point automatically and let the user pick a destination immediately.

### 5. Indoor Navigation Simulation & Accessibility (`2:30 – 3:30`)
- In **Route**, tap **B. Main Gate → CSE-201 (Upper Floor)** (auto-switches to **Demo** mode), tap **Start Navigation** → **Simulate**.
- Watch the seamless outdoor Leaflet → indoor SVG ground floor → stairs → first floor transition highlighting **CSE-201 (`DEST`)**.
- Tap **C. Wheelchair Route (CSE Elevator)** to show A* rerouting from `302 m` (stairs) to `328 m` (accessible lift).

### 6. Campus Events & Real-Time Updates (`3:30 – 4:00`)
- Open **More → Events**, switch between **List** and **Calendar** views, open an event's **Details** screen, show **Add to Calendar (.ics)**, and tap **Navigate to Venue (A*)**.

### 7. Live Campus Surveying (`4:00 – 4:35`)
- Open **More → Admin**, sign in, and open the **Survey** tab.
- Show **Field Survey GPS** accuracy quality (`Good / Fair / Poor`), **Tap Map to Mark** for a building entrance, **Record GPS Walk** / **Draw on Map** for pedestrian pathways, **Room & Floor** entry, and the **Approve** queue.

### 8. Independent Self-Hosted Backend & Offline Resilience (`4:35 – 5:00`)
- Explain the zero-external-cloud architecture: Express + TypeScript + SQLite (`better-sqlite3`) + `bcryptjs` HTTP-only sessions + CSRF + audit logs + Server-Sent Events (`/api/v1/stream`) running locally on the MacBook over HTTPS.
- Toggle Airplane Mode on the phone to show **Offline Cache**, **Offline Schematic Map**, and local A* routing continuing without internet.
