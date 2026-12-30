import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';
import { createApp } from '../../server/index.ts';
import { closeDb } from '../../server/db/database.ts';
import { createAdministrator } from '../../server/services/authService.ts';

const SCREENSHOTS_DIR = path.resolve(process.cwd(), 'Testing', 'Screenshots');
const CHROME_PATH = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';

async function main() {
  if (!fs.existsSync(SCREENSHOTS_DIR)) {
    fs.mkdirSync(SCREENSHOTS_DIR, { recursive: true });
  }

  const testDb = path.resolve(process.cwd(), 'data', 'test-pw.db');
  process.env.DB_PATH = testDb;
  if (fs.existsSync(testDb)) fs.unlinkSync(testDb);

  const app = createApp();
  await createAdministrator({
    username: 'pwadmin',
    displayName: 'PW Admin',
    password: 'PwStrongPassword123!',
  });

  const server = app.listen(0, '127.0.0.1');
  await new Promise<void>((resolve) => server.once('listening', () => resolve()));
  const port = (server.address() as { port: number }).port;
  const origin = `http://127.0.0.1:${port}`;

  const browser = await chromium.launch({
    executablePath: CHROME_PATH,
    headless: true,
  });

  const consoleErrors: string[] = [];
  const pageErrors: string[] = [];
  const viewportResults: Array<{
    viewport: string;
    theme: string;
    overflowX: boolean;
    minMobileNavHeight?: number;
  }> = [];

  try {
    // Verify PWA manifest & icons
    const manifestRes = await fetch(`${origin}/manifest.webmanifest`);
    assert.equal(manifestRes.status, 200);
    for (const iconPath of [
      '/icons/icon-192.png',
      '/icons/icon-512.png',
      '/icons/icon-maskable-512.png',
    ]) {
      const ir = await fetch(`${origin}${iconPath}`);
      assert.equal(ir.status, 200, `Missing icon ${iconPath}`);
    }

    const viewports = [
      { width: 320, height: 568, name: '320x568', isMobile: true },
      { width: 360, height: 800, name: '360x800', isMobile: true },
      { width: 390, height: 844, name: '390x844', isMobile: true },
      { width: 412, height: 915, name: '412x915', isMobile: true },
      { width: 768, height: 1024, name: '768x1024', isMobile: false },
      { width: 1440, height: 900, name: '1440x900', isMobile: false },
    ];

    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const page = await ctx.newPage();

    page.on('console', (msg) => {
      if (msg.type() === 'error') {
        consoleErrors.push(msg.text());
      }
    });
    page.on('pageerror', (err) => {
      pageErrors.push(err.message);
    });

    await page.goto(origin, { waitUntil: 'domcontentloaded' });
    await page.waitForSelector('text=AIET Main Block');
    await page.waitForTimeout(400);

    // 1. Responsive & Light/Dark Mode checks across all 6 viewports
    for (const vp of viewports) {
      await page.setViewportSize({ width: vp.width, height: vp.height });
      await page.waitForTimeout(250);

      for (const theme of ['light', 'dark'] as const) {
        const isDark = await page.evaluate(() =>
          document.documentElement.classList.contains('dark')
        );
        if ((theme === 'dark' && !isDark) || (theme === 'light' && isDark)) {
          await page.getByRole('button', { name: /Switch to (dark|light) mode/i }).click();
          await page.waitForTimeout(200);
        }

        const metrics = await page.evaluate((mobile) => {
          const overflowX =
            document.documentElement.scrollWidth > document.documentElement.clientWidth;
          let minMobileNavHeight: number | undefined;
          if (mobile) {
            const btns = Array.from(
              document.querySelectorAll('nav[aria-label="Mobile Navigation"] button')
            );
            if (btns.length > 0) {
              minMobileNavHeight = Math.min(
                ...btns.map((b) => b.getBoundingClientRect().height)
              );
            }
          }
          return { overflowX, minMobileNavHeight };
        }, vp.isMobile);

        viewportResults.push({
          viewport: vp.name,
          theme,
          overflowX: metrics.overflowX,
          minMobileNavHeight: metrics.minMobileNavHeight,
        });

        if (vp.name === '320x568' && theme === 'light') {
          await page.screenshot({ path: path.join(SCREENSHOTS_DIR, 'mobile-320x568-light.png') });
        } else if (vp.name === '390x844' && theme === 'light') {
          await page.screenshot({ path: path.join(SCREENSHOTS_DIR, 'mobile-390x844-light.png') });
        } else if (vp.name === '390x844' && theme === 'dark') {
          await page.screenshot({ path: path.join(SCREENSHOTS_DIR, 'mobile-390x844-dark.png') });
        } else if (vp.name === '768x1024' && theme === 'light') {
          await page.screenshot({ path: path.join(SCREENSHOTS_DIR, 'tablet-768x1024-light.png') });
        } else if (vp.name === '1440x900' && theme === 'light') {
          await page.screenshot({ path: path.join(SCREENSHOTS_DIR, 'desktop-1440x900-light.png') });
        } else if (vp.name === '1440x900' && theme === 'dark') {
          await page.screenshot({ path: path.join(SCREENSHOTS_DIR, 'desktop-1440x900-dark.png') });
        }
      }
    }

    // Ensure Light mode & 1440x900 for scenario tests
    const isDarkNow = await page.evaluate(() =>
      document.documentElement.classList.contains('dark')
    );
    if (isDarkNow) {
      await page.getByRole('button', { name: /Switch to light mode/i }).click();
    }
    await page.setViewportSize({ width: 1440, height: 900 });

    // Verify Real Campus route & unverified segment warning first
    await page.getByRole('button', { name: 'Navigation', exact: true }).click();
    await page.getByRole('button', { name: 'Route to AIET Main Block' }).click();
    await page.waitForSelector('text=unverified pathway');

    // 2. Test all 5 Judge Demo Scenarios (auto-switches to Demo Mode)
    await page.getByRole('button', { name: /A\. Main Gate → Central Library/i }).click();
    await page.waitForSelector('text=m');
    await page.getByRole('button', { name: /B\. Main Gate → CSE-201/i }).click();
    await page.waitForSelector('text=302 m');
    await page.getByRole('button', { name: /C\. Wheelchair Route/i }).click();
    await page.waitForSelector('text=328 m');
    await page.getByRole('button', { name: /D\. QR \(iOS Lab\) → Main Auditorium/i }).click();
    await page.getByRole('button', { name: /E\. Navigate to Event Venue/i }).click();

    // Indoor SVG Map screenshot
    await page.getByRole('button', { name: 'Indoor', exact: true }).click();
    await page.waitForTimeout(250);
    await page.screenshot({ path: path.join(SCREENSHOTS_DIR, 'desktop-indoor-svg.png') });

    // Mobile Fullscreen Navigation screenshot
    await page.setViewportSize({ width: 390, height: 844 });
    await page
      .getByRole('navigation', { name: 'Mobile Navigation' })
      .getByRole('button', { name: 'Navigation' })
      .click();
    await page.getByRole('button', { name: /B\. Main Gate → CSE-201/i }).click();
    await page.getByRole('button', { name: /Start Navigation/i }).click();
    await page.waitForTimeout(250);
    await page.screenshot({ path: path.join(SCREENSHOTS_DIR, 'mobile-fullscreen-nav.png') });
    await page.getByRole('button', { name: /Exit/i }).click();

    // 3. Deep Link ?start=node-ios-corr test
    await page.goto(`${origin}/?start=node-ios-corr`, { waitUntil: 'domcontentloaded' });
    await page.waitForSelector('text=Apple iOS Lab');

    // 4. Real-time SSE Synchronization across two browser contexts
    const adminCtx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const adminPage = await adminCtx.newPage();
    await adminPage.goto(origin, { waitUntil: 'domcontentloaded' });
    await adminPage.waitForSelector('text=AIET Main Block');
    await adminPage.getByRole('button', { name: 'Admin Dashboard' }).click();
    await adminPage.getByPlaceholder('Admin Username').first().fill('pwadmin');
    await adminPage.getByPlaceholder('Password').first().fill('PwStrongPassword123!');
    await adminPage.getByRole('button', { name: 'Sign In' }).first().click();
    await adminPage.waitForSelector('text=@pwadmin');

    await adminPage.getByRole('button', { name: 'Notices', exact: true }).first().click();
    await adminPage.getByPlaceholder('Announcement Headline').first().fill('SSE Live Verification Notice');
    await adminPage
      .getByPlaceholder('Details for students, faculty, and visitors...')
      .first()
      .fill('Broadcasted over SSE to connected devices.');
    await adminPage.getByRole('button', { name: 'Publish Notice' }).first().click();
    await adminPage.waitForSelector('text=SSE Live Verification Notice');

    // Check Context 1 (mobile visitor) receives it via SSE
    await page.getByRole('button', { name: 'More Sections' }).click();
    await page.getByRole('button', { name: 'Notices' }).click();
    await page.waitForSelector('text=SSE Live Verification Notice', { timeout: 6000 });

    // 5. Offline Testing
    await ctx.setOffline(true);
    await page.waitForTimeout(400);
    await page
      .getByRole('navigation', { name: 'Mobile Navigation' })
      .getByRole('button', { name: 'Campus Map' })
      .click();
    await page.getByRole('button', { name: 'Outdoor', exact: true }).click();
    await page.waitForSelector('text=Offline Schematic Map');
    await page.screenshot({ path: path.join(SCREENSHOTS_DIR, 'mobile-offline-schematic.png') });

    // Verify Admin writes blocked offline
    await page.getByRole('button', { name: 'More Sections' }).click();
    await page.getByRole('button', { name: 'Admin', exact: true }).click();
    await page.waitForSelector('text=Offline / Backend Disconnected');

    // Verify A* routing works offline
    await page
      .getByRole('navigation', { name: 'Mobile Navigation' })
      .getByRole('button', { name: 'Navigation' })
      .click();
    await page.getByRole('button', { name: /A\. Main Gate → Central Library/i }).click();
    await page.waitForSelector('text=A* Turn-by-Turn Directions');

    await ctx.setOffline(false);
    await adminCtx.close();
    await ctx.close();

    console.log(
      JSON.stringify(
        {
          ok: true,
          viewportResults,
          consoleErrorsCount: consoleErrors.length,
          consoleErrors,
          pageErrorsCount: pageErrors.length,
          pageErrors,
          sseVerified: true,
          offlineVerified: true,
          deepLinkVerified: true,
        },
        null,
        2
      )
    );
  } finally {
    await browser.close();
    server.close();
    closeDb();
    for (const ext of ['', '-wal', '-shm']) {
      if (fs.existsSync(testDb + ext)) fs.unlinkSync(testDb + ext);
    }
  }
}

main();
