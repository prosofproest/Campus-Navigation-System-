# AIET Campus Navigation System — Security Report

**Date:** 2026-12-29  
**Scope:** Express HTTPS API (`/api/v1`), SQLite persistence, Capacitor Android WebView communication

## 1. Verified Security Controls (Isolated Test Run)

| Control | Verification Method | Result |
|---|---|---|
| **TLS / HTTPS** | Local CA + server cert generated for `192.168.134.219:3443` via `setupTls.ts`; TLS validation preserved (no insecure bypass). | **PASS** |
| **Admin Authentication** | `bcryptjs` password hashing; HTTP-only session cookie (`aiet_admin_session`); invalid credentials return `401`. | **PASS** |
| **Authorization** | Unauthenticated `POST /api/v1/admin/buildings` and `GET /api/v1/admin/audit-logs` return `401`. | **PASS** |
| **CSRF Protection** | Double-submit `aiet_csrf_token` cookie + `X-CSRF-Token` header; missing token returns `403`. | **PASS** |
| **Rate Limiting** | Repeated failed `POST /api/v1/auth/login` attempts return `429 Too Many Requests`. | **PASS** |
| **Cache Prevention** | Added `Cache-Control: no-store` on all `/api/v1/auth/*` and `/api/v1/admin/*` responses (`authRoutes.ts`, `adminRoutes.ts`). | **PASS** |
| **Input Validation** | Empty/invalid payloads rejected with `400 Bad Request`; SQLite foreign-key violations return `409 Conflict`. | **PASS** |
| **Session Invalidation** | `POST /api/v1/auth/logout` deletes session; subsequent `/api/v1/auth/me` returns `{ authenticated: false }`. | **PASS** |
| **Credential Hygiene** | No hardcoded admin credentials; initial admin created via `npm run admin:setup`. | **PASS** |
| **APK Secret Scan** | `unzip -l app-debug.apk` & `grep` over `assets/public/`: 0 `.key`/`.pem`/`.env` or `password_hash` files bundled (only public `aiet_local_ca.crt`). | **PASS** |

## 2. Residual Notes
- When connecting over USB (`npm run android:usb`), traffic stays local via `adb reverse tcp:3443 tcp:3443` to `https://localhost:3443`.
- When connecting over Wi-Fi, Android devices must trust the public CA certificate (`certs/aiet-local-ca.crt`) via Android Settings; private keys (`certs/server.key`) are never transferred.
