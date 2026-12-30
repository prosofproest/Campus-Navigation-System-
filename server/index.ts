import fs from 'node:fs';
import http from 'node:http';
import https from 'node:https';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import express from 'express';
import cookieParser from 'cookie-parser';
import { serverConfig } from './config.ts';
import { getDb } from './db/database.ts';
import { runMigrations } from './db/migrations.ts';
import { seedDemonstrationData } from './db/seed.ts';
import { errorHandler } from './middleware/errorHandler.ts';
import { adminRoutes } from './routes/adminRoutes.ts';
import { authRoutes } from './routes/authRoutes.ts';
import { publicRoutes } from './routes/publicRoutes.ts';

export function createApp() {
  const db = getDb();
  runMigrations(db);
  seedDemonstrationData(db, false);

  const app = express();
  if (serverConfig.trustProxy) {
    app.set('trust proxy', 1);
  }

  app.use((req, res, next) => {
    const origin = req.headers.origin;
    if (
      origin &&
      (origin === 'https://localhost' ||
        origin === 'http://localhost' ||
        origin === 'capacitor://localhost' ||
        /^https?:\/\/(localhost|127\.0\.0\.1|192\.168\.\d+\.\d+|10\.\d+\.\d+\.\d+)(:\d+)?$/.test(
          origin
        ))
    ) {
      res.setHeader('Access-Control-Allow-Origin', origin);
      res.setHeader('Vary', 'Origin');
      res.setHeader('Access-Control-Allow-Credentials', 'true');
      res.setHeader('Access-Control-Allow-Methods', 'GET,POST,PATCH,DELETE,OPTIONS');
      res.setHeader('Access-Control-Allow-Headers', 'Content-Type, X-CSRF-Token');
    }
    if (req.method === 'OPTIONS') {
      res.status(204).end();
      return;
    }
    next();
  });

  app.use(express.json({ limit: '2mb' }));
  app.use(cookieParser());

  // Public CA certificate download for trusting local HTTPS on Android (public cert ONLY, never keys)
  app.get('/aiet-local-ca.crt', (_req, res) => {
    if (!fs.existsSync(serverConfig.tlsCaPath)) {
      res.status(404).send('Local CA certificate not generated yet.');
      return;
    }
    res.setHeader('Content-Type', 'application/x-x509-ca-cert');
    res.setHeader('Content-Disposition', 'attachment; filename="aiet-local-ca.crt"');
    res.sendFile(serverConfig.tlsCaPath);
  });

  // Public Android APK download over local Wi-Fi
  const apkPath = path.resolve(process.cwd(), 'android/app/build/outputs/apk/debug/app-debug.apk');
  app.get(['/download/aiet-campus-nav.apk', '/aiet-campus-nav.apk'], (_req, res) => {
    if (!fs.existsSync(apkPath)) {
      res.status(404).send('Android APK not built yet. Run npm run android:build first.');
      return;
    }
    res.setHeader('Content-Type', 'application/vnd.android.package-archive');
    res.setHeader('Content-Disposition', 'attachment; filename="AIET-Campus-Navigation.apk"');
    res.sendFile(apkPath);
  });

  // Versioned REST API under /api/v1
  app.use('/api/v1', publicRoutes);
  app.use('/api/v1/auth', authRoutes);
  app.use('/api/v1/admin', adminRoutes);

  // Serve compiled React frontend in production / single-origin mode
  if (fs.existsSync(serverConfig.distDir)) {
    app.use(express.static(serverConfig.distDir));
    app.get(/^(?!\/api\/).*/, (_req, res) => {
      res.sendFile(path.join(serverConfig.distDir, 'index.html'));
    });
  }

  app.use(errorHandler);
  return app;
}

const isMain = process.argv[1] ? import.meta.url === pathToFileURL(process.argv[1]).href : false;
if (isMain) {
  const app = createApp();

  if (
    serverConfig.httpsEnabled &&
    fs.existsSync(serverConfig.tlsCertPath) &&
    fs.existsSync(serverConfig.tlsKeyPath)
  ) {
    const tlsOptions = {
      key: fs.readFileSync(serverConfig.tlsKeyPath),
      cert: fs.readFileSync(serverConfig.tlsCertPath),
    };

    const httpsServer = https.createServer(tlsOptions, app);
    httpsServer.listen(serverConfig.httpsPort, serverConfig.host, () => {
      console.log(
        `[AIET HTTPS Server] Listening on ${serverConfig.publicBaseUrl || `https://${serverConfig.host}:${serverConfig.httpsPort}`} (${serverConfig.nodeEnv})`
      );
    });

    // Lightweight HTTP helper on PORT for CA cert + APK download + redirect to HTTPS
    const redirectApp = express();
    const apkFile = path.resolve(process.cwd(), 'android/app/build/outputs/apk/debug/app-debug.apk');
    redirectApp.get(['/download/aiet-campus-nav.apk', '/aiet-campus-nav.apk'], (_req, res) => {
      if (!fs.existsSync(apkFile)) {
        res.status(404).send('Android APK not built yet.');
        return;
      }
      res.setHeader('Content-Type', 'application/vnd.android.package-archive');
      res.setHeader('Content-Disposition', 'attachment; filename="AIET-Campus-Navigation.apk"');
      res.sendFile(apkFile);
    });
    redirectApp.get('/aiet-local-ca.crt', (_req, res) => {
      if (!fs.existsSync(serverConfig.tlsCaPath)) {
        res.status(404).send('CA certificate not found.');
        return;
      }
      res.setHeader('Content-Type', 'application/x-x509-ca-cert');
      res.setHeader('Content-Disposition', 'attachment; filename="aiet-local-ca.crt"');
      res.sendFile(serverConfig.tlsCaPath);
    });
    redirectApp.get('/api/v1/health', (_req, res) => {
      res.json({ ok: true, https: true, url: serverConfig.publicBaseUrl });
    });
    redirectApp.use((req, res) => {
      const target = serverConfig.publicBaseUrl || `https://${req.hostname}:${serverConfig.httpsPort}`;
      res.redirect(302, `${target}${req.originalUrl}`);
    });
    http.createServer(redirectApp).listen(serverConfig.port, serverConfig.host, () => {
      console.log(
        `[AIET HTTP Helper] CA download & HTTPS redirect on http://${serverConfig.host}:${serverConfig.port}`
      );
    });
  } else {
    app.listen(serverConfig.port, serverConfig.host, () => {
      console.log(
        `[AIET Server] Listening on http://${serverConfig.host}:${serverConfig.port} (${serverConfig.nodeEnv})`
      );
    });
  }
}
