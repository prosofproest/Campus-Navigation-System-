# AIET Smart Campus Navigation System

Mobile-first Progressive Web Application (PWA) and self-hosted GIS platform for **Alva's Institute of Engineering and Technology, Shobhavana Campus, Mijar, Moodbidri**.

> **Demonstration Data Notice:** All coordinates, indoor SVG floor plans, room numbers, QR anchors, and sample events/notices in this repository are demonstration placeholders (`isDemoData: true`) pending the physical campus GIS survey.

---

## Architecture

- **Frontend:** React + Vite + TypeScript, Tailwind CSS, Lucide icons, Leaflet.js, SVG indoor floor maps, local A* routing engine (`src/engine/astar.ts`), `jsQR` camera scanner, `qrcode` label generator, and IndexedDB offline cache (`src/utils/offlineCache.ts`).
- **Backend:** Self-hosted Node.js + Express + TypeScript (`server/`) with persistent SQLite (`better-sqlite3`), versioned REST API under `/api/v1`, HTTP-only session cookies + `bcryptjs` + CSRF protection + login rate limiting, audit logging, and Server-Sent Events (`/api/v1/stream`) for real-time synchronization.
- **Single-Origin Deployment:** In production, Express serves both `/api/v1/*` and the compiled React SPA (`dist/`).

---

## Local Setup

1. **Install dependencies:**
   ```bash
   npm install
   ```

2. **Configure environment (optional):**
   ```bash
   cp .env.example .env
   ```

3. **Run SQLite migrations and seed demonstration data:**
   ```bash
   npm run db:migrate
   npm run db:seed
   ```

4. **Create an initial administrator account (no hardcoded credentials):**
   ```bash
   npm run admin:setup
   ```
   Or non-interactively:
   ```bash
   npx tsx server/scripts/createAdmin.ts --username admin --name "Campus Admin" --password "YourStrongPassword"
   ```

5. **Start development servers (Express API on `:3001` + Vite on `:5173`):**
   ```bash
   npm run dev
   ```

6. **Production build & start (single origin on `:3001`):**
   ```bash
   npm run build
   npm start
   ```

---

## Docker Deployment

```bash
docker compose up -d --build
```

Create the initial administrator inside the running container:
```bash
docker compose exec aiet-campus-nav npm run admin:setup
```

---

## Accessing from a Smartphone (HTTPS Required for GPS & Camera)

Mobile browsers (iOS Safari & Android Chrome) require **HTTPS** for `navigator.geolocation` and `navigator.mediaDevices.getUserMedia` (rear camera QR scanning) on non-localhost origins.

1. Place a reverse proxy (e.g., **Caddy** or **Nginx** with Let's Encrypt, or a secure tunnel like Cloudflare Tunnel / Tailscale Serve) in front of Express (`127.0.0.1:3001`) and set:
   ```env
   COOKIE_SECURE=true
   TRUST_PROXY=true
   ```
   Example Caddyfile:
   ```text
   nav.aiet.example.edu {
       reverse_proxy 127.0.0.1:3001
   }
   ```
2. Verify the backend health endpoint:
   ```bash
   curl https://nav.aiet.example.edu/api/v1/health
   ```
3. **Install as a PWA on the phone:**
   - **Android Chrome:** Open the HTTPS URL and tap **Install** in the app (or `⋮ → Install app`).
   - **iOS Safari:** Open the HTTPS URL, tap **Share** (`↑`), and select **Add to Home Screen**.

For a step-by-step judge presentation script, see [DemoGuide.md](./DemoGuide.md).
