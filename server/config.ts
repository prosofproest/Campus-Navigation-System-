import fs from 'node:fs';
import path from 'node:path';

// Load .env cleanly if present (without overriding explicit shell env vars)
const envFile = path.resolve(process.cwd(), '.env');
if (fs.existsSync(envFile)) {
  const lines = fs.readFileSync(envFile, 'utf8').split(/\r?\n/);
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const eq = trimmed.indexOf('=');
    if (eq === -1) continue;
    const key = trimmed.slice(0, eq).trim();
    const val = trimmed.slice(eq + 1).trim();
    if (key && process.env[key] === undefined) {
      process.env[key] = val;
    }
  }
}

export const serverConfig = {
  host: process.env.HOST || '0.0.0.0',
  port: Number(process.env.PORT || 3001),
  httpsEnabled: process.env.HTTPS_ENABLED === 'true',
  httpsPort: Number(process.env.HTTPS_PORT || 3443),
  tlsCertPath: path.resolve(process.cwd(), process.env.TLS_CERT_PATH || 'certs/server.crt'),
  tlsKeyPath: path.resolve(process.cwd(), process.env.TLS_KEY_PATH || 'certs/server.key'),
  tlsCaPath: path.resolve(process.cwd(), process.env.TLS_CA_PATH || 'certs/aiet-local-ca.crt'),
  publicBaseUrl: process.env.PUBLIC_BASE_URL || '',
  nodeEnv: process.env.NODE_ENV || 'development',
  dbPath: process.env.DB_PATH || path.resolve(process.cwd(), 'data', 'aiet-campus.db'),
  sessionCookieName: process.env.SESSION_COOKIE_NAME || 'aiet_admin_session',
  csrfCookieName: process.env.CSRF_COOKIE_NAME || 'aiet_csrf_token',
  sessionTtlHours: Number(process.env.SESSION_TTL_HOURS || 24),
  cookieSecure: process.env.COOKIE_SECURE === 'true' || process.env.HTTPS_ENABLED === 'true',
  trustProxy: process.env.TRUST_PROXY === 'true',
  distDir: path.resolve(process.cwd(), 'dist'),
};
