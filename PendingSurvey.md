# AIET Smart Campus — Pending Physical Survey & Verification

**Status:** OpenStreetMap outdoor footprints are integrated in **Real GIS Mode**; indoor floor plans, unmapped facilities, and wheelchair-accessibility audits remain **Pending Physical Survey**.

---

## 1. Facilities Documented on `aiet.org.in` Requiring GPS Coordinates
*(Listed in `src/data/facilityDirectory.json` with `hasCoordinates: false` — no coordinates fabricated)*

- Academic Block III (existence/footprint verification)
- Administrative Offices (exact block/room entrance)
- Engineering Department Offices (CSE, AI & ML, ISE, ECE, Mechanical, Civil, Agriculture)
- Apple iOS Lab (exact block, floor, and room entrance)
- IPDC Lab / AICTE-IDEA Lab / Nvidia & SMT Labs
- AIET Main Auditorium (1,500-seat GPS polygon & entrance)
- Seminar Halls (incl. Vivekananda Seminar Hall)
- Training & Placement Centre
- NCC Office
- Canteens & Food Courts
- Gymnasium (Multi-Gym)
- Sports Facilities & Grounds
- Campus Parking Areas
- Campus Washrooms

## 2. Pathways & Accessibility Pending Physical Audit
- **Walkways (`real-e3`, `real-e4`, `real-e5`, `real-e7`, `real-e8`):** Currently marked `pending_verification` and `accessible: false` (conservatively) until pedestrian paths, stairs, ramps, and elevators are physically walked and verified.
- **Wheelchair-Accessible Routing:** Disabled on unverified real-graph paths (`accessibleOnly: true` returns `No step-free accessible route found`) until physical ramp/elevator verification is completed.

## 3. Indoor Floor Plans & Room Numbers
- `cloud.aiet.org.in` NAAC 4.1.1 PDFs returned `401 Unauthorized` during automated collection.
- Obtain architectural blueprints or authenticated NAAC PDFs from AIET Administration, then populate `floors.json` and `rooms.json` (or via Admin Dashboard).
