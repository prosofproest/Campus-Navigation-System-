# AIET Smart Campus GIS — Data Sources & Attribution

**Acquisition Date:** 2026-12-29  
**Target Campus:** Alva's Institute of Engineering and Technology (AIET), Shobhavana Campus, Mijar, Moodbidri, Karnataka 574225/574227  
**Reference Coordinates:** `13.02361, 74.96763`

---

## 1. OpenStreetMap & Overpass API
- **Source:** OpenStreetMap contributors via Overpass API (`https://overpass.kumi.systems/api/interpreter`, timestamp `2026-12-29T08:37:08Z`, ODbL)
- **Query Radius:** 650 m around `13.02361, 74.96763` (`17,332` elements retrieved into `gis_raw/overpass.json`)
- **Verified AIET Features Extracted:**
  - `way/1215044684`: **AIET Library and MBA Block** (5-vertex polygon)
  - `way/1215044859`: **AIET Main Block** (13-vertex polygon)
  - `way/1215045000`: **AIET Block 2** (9-vertex polygon)
  - `way/1250197690`: **AIET Cauvery A Block** (11-vertex polygon)
  - `way/1250197691`: **AIET Cauvery B Block** (9-vertex polygon)
  - `node/8187929822`: **Canara Bank ATM** (`Alvas College of Engineering, Solapur - Mangalore Hwy`)
  - `way/1391511420`: **NH169 Campus Access Link** (`highway=trunk_link`)
  - `way/1385710911`, `way/1385710912`, `way/1391511421`: **South Campus Residential Roads** (`highway=residential`)
- **Explicitly Excluded Non-AIET Engineering Buildings:**
  - `way/1301696880` (*Alva's Homeopathy College*) and `node/8196808570` (*Alvas Homoeopathic Medical College*) — sister institutions excluded from AIET engineering building inventory.

## 2. Official AIET Website (`aiet.org.in`)
- **Contact & Programmes (`https://aiet.org.in/contact`):**
  - Documented UG Programmes: Agriculture Engineering, AI & ML, Computer Science & Engineering (incl. IoT & Cyber Security, Data Science, Design), Civil, ECE, ISE, Mechanical.
  - Documented PG Programme: MBA.
  - Documented Administrative Offices: Principal, Administrative Officer, PRO, Admission Officer, Help Desk (`Mon–Sat, 9:00 AM–5:00 PM`).
- **Campus Life (`https://aiet.org.in/campus-life/campus`):**
  - Documented Facilities: Central Library (`100,000+` volumes, Digital Resource Centre), Main Auditorium (`1,500-seat`), Seminar Halls (incl. Vivekananda Seminar Hall), Men's & Women's Hostels, Gymnasium, Transportation (`80+` bus routes).
- **Mandatory Disclosure (`https://aiet.org.in/about/mandatory-disclosure`):**
  - Client-rendered page; static HTML fetch returned loading shell (`Loading Content...`).

## 3. Official NAAC AQAR 2023-24 Documents (`cloud.aiet.org.in`)
- `https://cloud.aiet.org.in/storage/NAAC/NAAC%20AQAR%202023-24/Criteria%204/4.1.1/4.1.1-%20Any%20Additional%20documents.pdf` → Returned **`HTTP 401 Unauthorized`** (requires institutional credentials).
- `https://cloud.aiet.org.in/storage/NAAC/NAAC%20AQAR%202023-24/Criteria%204/4.1.1/pdf/Classrooms%2023-24.pdf` → Returned **`HTTP 401 Unauthorized`** (requires institutional credentials).
- *No classroom numbers, floor counts, or indoor plans were fabricated from inaccessible documents.*
