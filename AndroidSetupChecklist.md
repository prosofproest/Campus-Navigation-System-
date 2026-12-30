# Android Smartphone Setup & Verification Checklist

**MacBook Local HTTPS URL:** `https://192.168.134.219:3443`  
**Public CA Download URL (HTTP helper):** `http://192.168.134.219:3001/aiet-local-ca.crt`

> **Security Note:** Only the **public** CA certificate (`aiet-local-ca.crt`) is ever shared with your Android phone. Private keys (`certs/aiet-local-ca.key` and `certs/server.key`) stay strictly on your MacBook.

---

## 1. Trust the Local CA Certificate on Android (One-Time per Mac CA)
1. Ensure your Android phone and MacBook are on the **same Wi-Fi network or Personal Hotspot**.
2. On Android Chrome, open `http://192.168.134.219:3001/aiet-local-ca.crt` to download the **public** CA certificate (`aiet-local-ca.crt`).
3. On Android, open **Settings → Security & privacy → More security settings → Encryption & credentials → Install a certificate → CA certificate**.
4. Tap **Install anyway** (Android's standard prompt for user-installed CA certificates) and select `aiet-local-ca.crt`.
5. Open Chrome and navigate to `https://192.168.134.219:3443` (or scan the QR code). Chrome should show a **trusted HTTPS padlock** with zero warnings!

---

## 2. Single-Command Startup, Safe Shutdown & Restart

- **Start complete application (auto-detects current Mac IP, updates TLS cert & `.env`, runs migrations/seed, starts HTTPS server):**
  ```bash
  npm run start:demo
  ```
- **Safe shutdown:**
  - Press `Ctrl + C` in the terminal running the server, or run:
    ```bash
    pkill -f "tsx server/index.ts"
    ```
- **Restart (e.g., if MacBook Wi-Fi/Hotspot IP changes tomorrow):**
  ```bash
  npm run start:demo
  ```
  *(If the IP changed, scan the newly printed URL or check `.env` for the new `PUBLIC_BASE_URL`; your existing Android CA trust remains valid because `aiet-local-ca.crt` is reused!)*

---

## 3. Physical Smartphone Verification Checklist (To Complete Personally)

Mark each item as you test it on your Android phone:

- [ ] **Application Loading:** `https://192.168.134.219:3443` loads cleanly over HTTPS with no certificate warnings.
- [ ] **Rear-Camera QR Scanning:** Open **QR** tab → tap **Start Rear Camera** → grant camera permission → scan a generated `?start=NODE_ID` QR code (e.g., `node-ios-corr`).
- [ ] **GPS Positioning:** Open **Route** tab → tap **Enable** under *Phone GPS Positioning* → grant location permission → verify live accuracy (`±X m`) appears.
- [ ] **Outdoor & Indoor Navigation:** Route to a building and an indoor room; verify Leaflet outdoor map + SVG indoor floor switching.
- [ ] **PWA Installation:** Tap **Install** (or Chrome `⋮ → Install app`) → launch from Android Home Screen in standalone mode.
- [ ] **Offline Navigation:** Enable Airplane Mode on Android → verify **Offline Cache** badge & **Offline Schematic Map** appear, and A* routing + QR simulation still work.
- [ ] **All 5 Judge Demo Scenarios:**
  - [ ] **A.** Main Gate → Central Library
  - [ ] **B.** Main Gate → CSE-201 (Upper Floor)
  - [ ] **C.** Wheelchair-Accessible Route (CSE Elevator)
  - [ ] **D.** QR Scan (Apple iOS Lab) → Main Auditorium
  - [ ] **E.** Navigate to Event Venue
