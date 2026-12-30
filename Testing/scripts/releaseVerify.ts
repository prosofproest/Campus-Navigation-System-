import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import bcrypt from 'bcryptjs';

const TEMP_DB = `/tmp/aiet-release-verify-${Date.now()}.db`;
process.env.DB_PATH = TEMP_DB;
process.env.HTTPS_ENABLED = 'false';
process.env.COOKIE_SECURE = 'false';
process.env.NODE_ENV = 'test';

import { findRoute, haversineMeters } from '../../src/engine/astar.ts';
import realBuildings from '../../src/data/realBuildings.json' with { type: 'json' };
import realGraph from '../../src/data/realNavigationGraph.json' with { type: 'json' };
import demoGraph from '../../src/data/navigationGraph.json' with { type: 'json' };
import facilityDirectory from '../../src/data/facilityDirectory.json' with { type: 'json' };
import demoEvents from '../../src/data/events.json' with { type: 'json' };
import demoAnnouncements from '../../src/data/announcements.json' with { type: 'json' };
import type { NavEdge, NavNode, NavigationGraph } from '../../src/types/campus.ts';
import { createApp } from '../../server/index.ts';
import { closeDb, getDb } from '../../server/db/database.ts';

interface CheckResult {
  name: string;
  passed: boolean;
  details: string;
}

const results: CheckResult[] = [];
function record(name: string, fn: () => void | Promise<void>) {
  return (async () => {
    try {
      await fn();
      results.push({ name, passed: true, details: 'OK' });
    } catch (err) {
      results.push({
        name,
        passed: false,
        details: err instanceof Error ? err.message : String(err),
      });
    }
  })();
}

function dijkstraDistance(
  graph: NavigationGraph,
  startId: string,
  endId: string,
  accessibleOnly: boolean,
  blockedEdgeIds: string[] = []
): number | null {
  const blocked = new Set(blockedEdgeIds);
  const nodeMap = new Map(graph.nodes.map((n) => [n.id, n]));
  const adj = new Map<string, Array<{ to: string; w: number }>>();
  for (const n of graph.nodes) adj.set(n.id, []);
  for (const e of graph.edges) {
    if (blocked.has(e.id)) continue;
    if (accessibleOnly && !e.accessible) continue;
    const fromN = nodeMap.get(e.from);
    const toN = nodeMap.get(e.to);
    let w = e.distanceMeters;
    if (
      fromN?.environment === 'outdoor' &&
      toN?.environment === 'outdoor' &&
      fromN.lat !== undefined &&
      fromN.lng !== undefined &&
      toN.lat !== undefined &&
      toN.lng !== undefined
    ) {
      w = Math.max(w, Math.round(haversineMeters(fromN.lat, fromN.lng, toN.lat, toN.lng)));
    }
    adj.get(e.from)?.push({ to: e.to, w });
    if (e.bidirectional) adj.get(e.to)?.push({ to: e.from, w });
  }
  const dist = new Map<string, number>([[startId, 0]]);
  const visited = new Set<string>();
  while (true) {
    let best: string | null = null;
    let bestD = Infinity;
    for (const [id, d] of dist) {
      if (!visited.has(id) && d < bestD) {
        best = id;
        bestD = d;
      }
    }
    if (best === null || best === endId) break;
    visited.add(best);
    for (const edge of adj.get(best) ?? []) {
      const targetNode = nodeMap.get(edge.to);
      if (accessibleOnly && targetNode && !targetNode.accessible && edge.to !== endId) continue;
      const nd = bestD + edge.w;
      if (nd < (dist.get(edge.to) ?? Infinity)) dist.set(edge.to, nd);
    }
  }
  const finalD = dist.get(endId);
  return finalD === undefined ? null : finalD;
}

async function main() {
  // 1. Campus Scope & Data Integrity
  await record('Scope: Excluded buildings absent from Real dataset & directory', () => {
    const forbidden = ['cauvery a', 'cauvery b', "girls' hostel"];
    const texts = [
      ...realBuildings.map((b) => b.name.toLowerCase()),
      ...(realGraph.nodes as NavNode[]).map((n) => n.label.toLowerCase()),
      ...facilityDirectory.map((f) => f.name.toLowerCase()),
    ];
    for (const term of forbidden) {
      for (const t of texts) {
        assert(!t.includes(term), `Found forbidden term "${term}" in "${t}"`);
      }
    }
    const geo = fs.readFileSync(path.resolve('public/CampusData.geojson'), 'utf8').toLowerCase();
    for (const term of forbidden) {
      assert(!geo.includes(term), `Found forbidden term "${term}" in CampusData.geojson`);
    }
  });

  await record("Scope: Boys' Hostel present in directory without fabricated coordinates", () => {
    const bh = facilityDirectory.find((f) => f.name === "Boys' Hostel");
    assert(bh, "Boys' Hostel missing from facilityDirectory.json");
    assert.equal(bh.hasCoordinates, false);
    assert.equal(bh.buildingId, null);
  });

  await record('Demo data labeling: Real buildings isDemoData=false; Demo events/notices isDemoData=true', () => {
    assert(realBuildings.every((b) => b.isDemoData === false));
    assert(demoEvents.every((e) => e.isDemoData === true));
    assert(demoAnnouncements.every((a) => a.isDemoData === true));
  });

  // 2. Routing Engine: All reachable pairs A* vs Dijkstra
  await record('Routing: Real Campus all pairs A* matches Dijkstra', () => {
    const g = realGraph as NavigationGraph;
    let checked = 0;
    for (const s of g.nodes) {
      for (const t of g.nodes) {
        if (s.id === t.id) continue;
        const expected = dijkstraDistance(g, s.id, t.id, false);
        const res = findRoute(g, s.id, t.id);
        if (expected === null) {
          assert.equal(res.found, false);
        } else {
          assert.equal(res.found, true);
          assert(Math.abs(res.totalDistanceMeters - expected) < 0.01, `Mismatch ${s.id}->${t.id}`);
          checked++;
        }
      }
    }
    assert(checked > 0, 'No reachable pairs checked in real graph');
  });

  await record('Routing: Demo Campus all pairs A* matches Dijkstra & accessible-only excludes stairs', () => {
    const g = demoGraph as NavigationGraph;
    let checked = 0;
    for (const s of g.nodes) {
      for (const t of g.nodes) {
        if (s.id === t.id) continue;
        for (const acc of [false, true]) {
          const expected = dijkstraDistance(g, s.id, t.id, acc);
          const res = findRoute(g, s.id, t.id, { accessibleOnly: acc });
          if (expected === null) {
            assert.equal(res.found, false);
          } else {
            assert.equal(res.found, true);
            assert(
            Math.abs(res.totalDistanceMeters - expected) <= 1,
            `Mismatch ${s.id}->${t.id} (acc=${acc}): astar=${res.totalDistanceMeters}, dijkstra=${expected}`
          );
            if (acc) {
              assert(res.steps.every((st) => st.kind !== 'stairs'));
            }
            checked++;
          }
        }
      }
    }
    assert(checked > 100, `Expected >100 demo pair checks, got ${checked}`);
  });

  await record('Routing: Closures, invalid destination, and unverified segment warning', () => {
    const g = demoGraph as NavigationGraph;
    const closed = findRoute(g, 'node-main-gate', 'node-cse-201', {
      blockedEdgeIds: ['e-cse-up-stairs'],
    });
    assert.equal(closed.found, true);
    assert(closed.steps.some((st) => st.kind === 'elevator' || st.nodeId.includes('elev')));

    const isolated = findRoute(g, 'node-main-gate', 'node-lib-entry', {
      blockedEdgeIds: ['e1'],
    });
    assert.equal(isolated.found, false);

    const invalid = findRoute(g, 'node-main-gate', 'nonexistent-node');
    assert.equal(invalid.found, false);

    const realRes = findRoute(realGraph as NavigationGraph, 'real-node-nh169-entry', 'real-node-main-block');
    assert.equal(realRes.found, true);
    assert.equal(realRes.hasUnverifiedSegments, true);

    const verifiedGraph: NavigationGraph = {
      ...(realGraph as NavigationGraph),
      edges: (realGraph.edges as NavEdge[]).map((e) => ({
        ...e,
        verificationStatus: 'physically_verified',
      })),
    };
    const verifiedRes = findRoute(verifiedGraph, 'real-node-nh169-entry', 'real-node-main-block');
    assert.equal(verifiedRes.found, true);
    assert.equal(verifiedRes.hasUnverifiedSegments, false);
  });

  // 3. Isolated Express + SQLite + Security + Survey + SSE
  const app = createApp();
  const db = getDb();
  const passwordHash = await bcrypt.hash('TestAdminPass#2026', 10);
  db.prepare(
    `INSERT OR REPLACE INTO administrators (id, username, password_hash, display_name) VALUES (?, ?, ?, ?)`
  ).run('admin-test-1', 'qa_admin', passwordHash, 'QA Admin');

  const server = http.createServer(app);
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const addr = server.address();
  assert(addr && typeof addr === 'object');
  const baseUrl = `http://127.0.0.1:${addr.port}`;

  let sessionCookie = '';
  let csrfToken = '';

  try {
    await record('Backend: Health & public campus dataset', async () => {
      const h = await fetch(`${baseUrl}/api/v1/health`);
      assert.equal(h.status, 200);
      const hj = (await h.json()) as { ok: boolean };
      assert.equal(hj.ok, true);

      const c = await fetch(`${baseUrl}/api/v1/campus`);
      assert.equal(c.status, 200);
      const cj = (await c.json()) as { buildings: unknown[]; events: unknown[] };
      assert(cj.buildings.length > 0 && cj.events.length > 0);
    });

    await record('Security: Unauthenticated admin requests rejected (401)', async () => {
      const r1 = await fetch(`${baseUrl}/api/v1/admin/buildings`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: 'Hack', code: 'HACK' }),
      });
      assert.equal(r1.status, 401);

      const r2 = await fetch(`${baseUrl}/api/v1/admin/audit-logs`);
      assert.equal(r2.status, 401);
    });

    await record('Security: Login, HTTP-only cookie, CSRF cookie, no-store headers', async () => {
      const bad = await fetch(`${baseUrl}/api/v1/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username: 'qa_admin', password: 'wrong' }),
      });
      assert.equal(bad.status, 401);

      const ok = await fetch(`${baseUrl}/api/v1/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username: 'qa_admin', password: 'TestAdminPass#2026' }),
      });
      assert.equal(ok.status, 200);
      const setCookies = ok.headers.getSetCookie();
      assert(setCookies.some((c) => c.includes('aiet_admin_session=') && c.includes('HttpOnly')));
      const csrfLine = setCookies.find((c) => c.includes('aiet_csrf_token='));
      assert(csrfLine);
      csrfToken = csrfLine.split(';')[0].split('=')[1];
      sessionCookie = setCookies.map((c) => c.split(';')[0]).join('; ');

      const me = await fetch(`${baseUrl}/api/v1/auth/me`, {
        headers: { Cookie: sessionCookie },
      });
      assert.equal(me.status, 200);
      assert.match(me.headers.get('cache-control') ?? '', /no-store/i);
    });

    await record('Security: CSRF missing rejected (403) & invalid payload rejected (400)', async () => {
      const noCsrf = await fetch(`${baseUrl}/api/v1/admin/events`, {
        method: 'POST',
        headers: { Cookie: sessionCookie, 'Content-Type': 'application/json' },
        body: JSON.stringify({ title: 'No CSRF' }),
      });
      assert.equal(noCsrf.status, 403);

      const badPayload = await fetch(`${baseUrl}/api/v1/admin/events`, {
        method: 'POST',
        headers: {
          Cookie: sessionCookie,
          'X-CSRF-Token': csrfToken,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ title: '' }),
      });
      assert.equal(badPayload.status, 400);
    });

    await record('Admin & SSE: Event CRUD, persistence, and real-time SSE broadcast', async () => {
      const sseController = new AbortController();
      const sseRes = await fetch(`${baseUrl}/api/v1/stream`, { signal: sseController.signal });
      assert.equal(sseRes.status, 200);
      const reader = sseRes.body!.getReader();

      const created = await fetch(`${baseUrl}/api/v1/admin/events`, {
        method: 'POST',
        headers: {
          Cookie: sessionCookie,
          'X-CSRF-Token': csrfToken,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          title: 'QA Test Event',
          organizer: 'QA Team',
          category: 'technical',
          startISO: '2026-12-30T10:00:00+05:30',
          endISO: '2026-12-30T12:00:00+05:30',
          dateLabel: 'Dec 30, 2026',
          timeLabel: '10:00 AM',
          buildingId: 'bldg-cse',
          venueName: 'CSE Department',
          description: 'Temporary QA test event',
        }),
      });
      assert.equal(created.status, 201);
      const createdJson = (await created.json()) as { id: string };

      let sseText = '';
      for (let i = 0; i < 3; i++) {
        const chunk = await Promise.race([
          reader.read(),
          new Promise<{ value?: Uint8Array; done: boolean }>((r) =>
            setTimeout(() => r({ done: true }), 1000)
          ),
        ]);
        if (chunk.value) sseText += new TextDecoder().decode(chunk.value);
        if (sseText.includes('events_update')) break;
      }
      sseController.abort();
      assert(sseText.includes('events_update'), `Expected SSE events_update, got: ${sseText}`);

      const del = await fetch(`${baseUrl}/api/v1/admin/events/${createdJson.id}`, {
        method: 'DELETE',
        headers: { Cookie: sessionCookie, 'X-CSRF-Token': csrfToken },
      });
      assert.equal(del.status, 200);
    });

    await record('Admin Survey: Record entrance, approve, persist, and clean up', async () => {
      const sRes = await fetch(`${baseUrl}/api/v1/admin/survey/building-entrance`, {
        method: 'POST',
        headers: {
          Cookie: sessionCookie,
          'X-CSRF-Token': csrfToken,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          name: 'QA Survey Building',
          code: 'QASURV',
          lat: 13.0238,
          lng: 74.9678,
          accuracyMeters: 5,
          accessibleEntry: true,
        }),
      });
      assert.equal(sRes.status, 201);
      const sj = (await sRes.json()) as { buildingId: string; nodeId: string };

      const verifyRes = await fetch(`${baseUrl}/api/v1/admin/survey/verify`, {
        method: 'PATCH',
        headers: {
          Cookie: sessionCookie,
          'X-CSRF-Token': csrfToken,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          entityType: 'building',
          id: sj.buildingId,
          verificationStatus: 'physically_verified',
        }),
      });
      assert.equal(verifyRes.status, 200);

      // Clean up temporary survey records
      db.prepare('DELETE FROM nav_nodes WHERE id = ?').run(sj.nodeId);
      db.prepare('DELETE FROM buildings WHERE id = ?').run(sj.buildingId);
    });

    await record('Security: Logout invalidates session & rate limiting triggers 429', async () => {
      const lo = await fetch(`${baseUrl}/api/v1/auth/logout`, {
        method: 'POST',
        headers: { Cookie: sessionCookie, 'X-CSRF-Token': csrfToken },
      });
      assert.equal(lo.status, 200);

      const meAfter = await fetch(`${baseUrl}/api/v1/auth/me`, {
        headers: { Cookie: sessionCookie },
      });
      assert.equal(meAfter.status, 200);
      const meJson = (await meAfter.json()) as { authenticated: boolean };
      assert.equal(meJson.authenticated, false);

      let got429 = false;
      for (let i = 0; i < 15; i++) {
        const r = await fetch(`${baseUrl}/api/v1/auth/login`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ username: 'qa_admin', password: 'bad' }),
        });
        if (r.status === 429) {
          got429 = true;
          break;
        }
      }
      assert(got429, 'Expected 429 rate limit on repeated failed logins');
    });
  } finally {
    server.close();
    closeDb();
    for (const f of [TEMP_DB, `${TEMP_DB}-wal`, `${TEMP_DB}-shm`]) {
      if (fs.existsSync(f)) fs.unlinkSync(f);
    }
  }

  console.log('\n=== RELEASE VERIFICATION SUMMARY ===');
  let passed = 0;
  let failed = 0;
  for (const r of results) {
    if (r.passed) passed++;
    else failed++;
    console.log(`${r.passed ? 'PASS' : 'FAIL'} | ${r.name} | ${r.details}`);
  }
  console.log(`Total: ${results.length}, Passed: ${passed}, Failed: ${failed}`);
  if (failed > 0) process.exit(1);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
