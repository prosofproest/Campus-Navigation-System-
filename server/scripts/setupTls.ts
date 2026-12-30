import { execSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

function detectLocalIp(): string {
  const ifaces = os.networkInterfaces();
  for (const name of ['en0', 'en1', 'en2']) {
    const list = ifaces[name];
    if (!list) continue;
    for (const item of list) {
      if (item.family === 'IPv4' && !item.internal) {
        return item.address;
      }
    }
  }
  for (const list of Object.values(ifaces)) {
    if (!list) continue;
    for (const item of list) {
      if (item.family === 'IPv4' && !item.internal) {
        return item.address;
      }
    }
  }
  return '127.0.0.1';
}

const certsDir = path.resolve(process.cwd(), 'certs');
if (!fs.existsSync(certsDir)) {
  fs.mkdirSync(certsDir, { recursive: true });
}

const ip = process.env.LAN_IP || detectLocalIp();
const port = process.env.HTTPS_PORT || '3443';
const caKey = path.join(certsDir, 'aiet-local-ca.key');
const caCert = path.join(certsDir, 'aiet-local-ca.crt');
const srvKey = path.join(certsDir, 'server.key');
const srvCsr = path.join(certsDir, 'server.csr');
const srvCert = path.join(certsDir, 'server.crt');
const extFile = path.join(certsDir, 'server-ext.cnf');

// 1. Create Local CA once if not present
if (!fs.existsSync(caKey) || !fs.existsSync(caCert)) {
  execSync(
    `openssl req -x509 -new -nodes -newkey rsa:2048 -keyout "${caKey}" -sha256 -days 825 -out "${caCert}" -subj "/CN=AIET Local Campus Demo CA/O=AIET Shobhavana Campus"`,
    { stdio: 'inherit' }
  );
  fs.chmodSync(caKey, 0o600);
}

// 2. Always regenerate server certificate with current LAN IP SAN
fs.writeFileSync(
  extFile,
  `authorityKeyIdentifier=keyid,issuer
basicConstraints=CA:FALSE
keyUsage = digitalSignature, keyEncipherment
extendedKeyUsage = serverAuth
subjectAltName = @alt_names

[alt_names]
DNS.1 = localhost
IP.1 = 127.0.0.1
IP.2 = ${ip}
`
);

if (!fs.existsSync(srvKey)) {
  execSync(`openssl genrsa -out "${srvKey}" 2048`, { stdio: 'inherit' });
  fs.chmodSync(srvKey, 0o600);
}

execSync(
  `openssl req -new -key "${srvKey}" -out "${srvCsr}" -subj "/CN=${ip}/O=AIET Smart Campus"`,
  { stdio: 'inherit' }
);
execSync(
  `openssl x509 -req -in "${srvCsr}" -CA "${caCert}" -CAkey "${caKey}" -CAcreateserial -out "${srvCert}" -days 365 -sha256 -extfile "${extFile}"`,
  { stdio: 'inherit' }
);

// Update .env with current PUBLIC_BASE_URL while preserving other settings
const envPath = path.resolve(process.cwd(), '.env');
const publicUrl = `https://${ip}:${port}`;
const envContent = `HOST=0.0.0.0
PORT=3001
HTTPS_ENABLED=true
HTTPS_PORT=${port}
NODE_ENV=production
DB_PATH=./data/aiet-campus.db
TLS_CERT_PATH=./certs/server.crt
TLS_KEY_PATH=./certs/server.key
TLS_CA_PATH=./certs/aiet-local-ca.crt
PUBLIC_BASE_URL=${publicUrl}
SESSION_COOKIE_NAME=aiet_admin_session
CSRF_COOKIE_NAME=aiet_csrf_token
SESSION_TTL_HOURS=24
COOKIE_SECURE=true
TRUST_PROXY=false
`;
fs.writeFileSync(envPath, envContent);

console.log(`[TLS Setup] Certificate generated for IP ${ip}`);
console.log(`[TLS Setup] Smartphone HTTPS URL: ${publicUrl}`);
console.log(`[TLS Setup] Public CA certificate (safe to install on Android): ${caCert}`);
