import type Database from 'better-sqlite3';

interface Migration {
  version: number;
  name: string;
  sql: string;
}

const MIGRATIONS: Migration[] = [
  {
    version: 1,
    name: 'initial_campus_schema',
    sql: `
      CREATE TABLE IF NOT EXISTS buildings (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        short_name TEXT NOT NULL,
        code TEXT NOT NULL UNIQUE,
        category TEXT NOT NULL,
        description TEXT NOT NULL,
        lat REAL NOT NULL,
        lng REAL NOT NULL,
        floors_count INTEGER NOT NULL DEFAULT 1,
        has_indoor_map INTEGER NOT NULL DEFAULT 0,
        entry_node_id TEXT NOT NULL,
        accessible_entry INTEGER NOT NULL DEFAULT 1,
        open_hours TEXT NOT NULL,
        tags_json TEXT NOT NULL DEFAULT '[]',
        is_demo_data INTEGER NOT NULL DEFAULT 1,
        created_at TEXT NOT NULL DEFAULT (datetime('now')),
        updated_at TEXT NOT NULL DEFAULT (datetime('now'))
      );

      CREATE TABLE IF NOT EXISTS floors (
        id TEXT PRIMARY KEY,
        building_id TEXT NOT NULL,
        floor_number INTEGER NOT NULL,
        label TEXT NOT NULL,
        view_box TEXT NOT NULL,
        outline_path TEXT NOT NULL,
        features_json TEXT NOT NULL DEFAULT '[]',
        is_demo_data INTEGER NOT NULL DEFAULT 1,
        FOREIGN KEY (building_id) REFERENCES buildings(id) ON DELETE CASCADE,
        UNIQUE (building_id, floor_number)
      );

      CREATE TABLE IF NOT EXISTS nav_nodes (
        id TEXT PRIMARY KEY,
        label TEXT NOT NULL,
        type TEXT NOT NULL,
        environment TEXT NOT NULL CHECK (environment IN ('outdoor', 'indoor')),
        building_id TEXT,
        floor_id TEXT,
        lat REAL,
        lng REAL,
        svg_x REAL,
        svg_y REAL,
        accessible INTEGER NOT NULL DEFAULT 1,
        is_demo_data INTEGER NOT NULL DEFAULT 1,
        FOREIGN KEY (building_id) REFERENCES buildings(id) ON DELETE SET NULL,
        FOREIGN KEY (floor_id) REFERENCES floors(id) ON DELETE SET NULL
      );

      CREATE TABLE IF NOT EXISTS rooms (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        code TEXT NOT NULL UNIQUE,
        building_id TEXT NOT NULL,
        floor_id TEXT NOT NULL,
        floor_number INTEGER NOT NULL,
        category TEXT NOT NULL,
        department TEXT,
        capacity INTEGER,
        description TEXT NOT NULL,
        nav_node_id TEXT NOT NULL,
        accessible INTEGER NOT NULL DEFAULT 1,
        svg_rect_json TEXT NOT NULL,
        is_demo_data INTEGER NOT NULL DEFAULT 1,
        FOREIGN KEY (building_id) REFERENCES buildings(id) ON DELETE CASCADE,
        FOREIGN KEY (floor_id) REFERENCES floors(id) ON DELETE CASCADE,
        FOREIGN KEY (nav_node_id) REFERENCES nav_nodes(id) ON DELETE RESTRICT
      );

      CREATE TABLE IF NOT EXISTS nav_edges (
        id TEXT PRIMARY KEY,
        from_node_id TEXT NOT NULL,
        to_node_id TEXT NOT NULL,
        distance_meters REAL NOT NULL CHECK (distance_meters >= 0),
        accessible INTEGER NOT NULL DEFAULT 1,
        kind TEXT NOT NULL,
        bidirectional INTEGER NOT NULL DEFAULT 1,
        is_closed INTEGER NOT NULL DEFAULT 0,
        is_demo_data INTEGER NOT NULL DEFAULT 1,
        FOREIGN KEY (from_node_id) REFERENCES nav_nodes(id) ON DELETE CASCADE,
        FOREIGN KEY (to_node_id) REFERENCES nav_nodes(id) ON DELETE CASCADE
      );

      CREATE TABLE IF NOT EXISTS qr_anchors (
        id TEXT PRIMARY KEY,
        code TEXT NOT NULL UNIQUE,
        title TEXT NOT NULL,
        location_description TEXT NOT NULL,
        environment TEXT NOT NULL CHECK (environment IN ('outdoor', 'indoor')),
        building_id TEXT NOT NULL,
        floor_id TEXT,
        nav_node_id TEXT NOT NULL UNIQUE,
        is_demo_data INTEGER NOT NULL DEFAULT 1,
        FOREIGN KEY (building_id) REFERENCES buildings(id) ON DELETE CASCADE,
        FOREIGN KEY (floor_id) REFERENCES floors(id) ON DELETE SET NULL,
        FOREIGN KEY (nav_node_id) REFERENCES nav_nodes(id) ON DELETE CASCADE
      );

      CREATE TABLE IF NOT EXISTS events (
        id TEXT PRIMARY KEY,
        title TEXT NOT NULL,
        organizer TEXT NOT NULL,
        category TEXT NOT NULL,
        start_iso TEXT NOT NULL,
        end_iso TEXT NOT NULL,
        date_label TEXT NOT NULL,
        time_label TEXT NOT NULL,
        building_id TEXT NOT NULL,
        room_id TEXT,
        venue_name TEXT NOT NULL,
        description TEXT NOT NULL,
        is_featured INTEGER NOT NULL DEFAULT 0,
        is_demo_data INTEGER NOT NULL DEFAULT 1,
        created_at TEXT NOT NULL DEFAULT (datetime('now')),
        updated_at TEXT NOT NULL DEFAULT (datetime('now')),
        FOREIGN KEY (building_id) REFERENCES buildings(id) ON DELETE CASCADE,
        FOREIGN KEY (room_id) REFERENCES rooms(id) ON DELETE SET NULL
      );

      CREATE TABLE IF NOT EXISTS announcements (
        id TEXT PRIMARY KEY,
        title TEXT NOT NULL,
        summary TEXT NOT NULL,
        category TEXT NOT NULL,
        priority TEXT NOT NULL,
        published_at TEXT NOT NULL,
        publish_date_iso TEXT NOT NULL,
        expire_date_iso TEXT NOT NULL,
        building_id TEXT,
        closure_edge_ids_json TEXT NOT NULL DEFAULT '[]',
        is_demo_data INTEGER NOT NULL DEFAULT 1,
        created_at TEXT NOT NULL DEFAULT (datetime('now')),
        updated_at TEXT NOT NULL DEFAULT (datetime('now')),
        FOREIGN KEY (building_id) REFERENCES buildings(id) ON DELETE SET NULL
      );

      CREATE TABLE IF NOT EXISTS administrators (
        id TEXT PRIMARY KEY,
        username TEXT NOT NULL UNIQUE,
        display_name TEXT NOT NULL,
        password_hash TEXT NOT NULL,
        role TEXT NOT NULL DEFAULT 'admin',
        created_at TEXT NOT NULL DEFAULT (datetime('now'))
      );

      CREATE TABLE IF NOT EXISTS sessions (
        id TEXT PRIMARY KEY,
        admin_id TEXT NOT NULL,
        csrf_token TEXT NOT NULL,
        expires_at TEXT NOT NULL,
        created_at TEXT NOT NULL DEFAULT (datetime('now')),
        FOREIGN KEY (admin_id) REFERENCES administrators(id) ON DELETE CASCADE
      );

      CREATE TABLE IF NOT EXISTS audit_logs (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        admin_id TEXT,
        admin_username TEXT NOT NULL,
        action TEXT NOT NULL,
        entity_type TEXT NOT NULL,
        entity_id TEXT,
        details TEXT,
        created_at TEXT NOT NULL DEFAULT (datetime('now')),
        FOREIGN KEY (admin_id) REFERENCES administrators(id) ON DELETE SET NULL
      );

      CREATE INDEX IF NOT EXISTS idx_sessions_admin ON sessions(admin_id);
      CREATE INDEX IF NOT EXISTS idx_sessions_expires ON sessions(expires_at);
      CREATE INDEX IF NOT EXISTS idx_audit_created ON audit_logs(created_at DESC);
    `,
  },
  {
    version: 2,
    name: 'add_gis_polygons_and_verification',
    sql: `
      ALTER TABLE buildings ADD COLUMN polygon_json TEXT;
      ALTER TABLE buildings ADD COLUMN osm_id TEXT;
      ALTER TABLE buildings ADD COLUMN verification_status TEXT NOT NULL DEFAULT 'demonstration_only';
      ALTER TABLE nav_nodes ADD COLUMN verification_status TEXT NOT NULL DEFAULT 'demonstration_only';
      ALTER TABLE nav_edges ADD COLUMN verification_status TEXT NOT NULL DEFAULT 'demonstration_only';
    `,
  },
  {
    version: 3,
    name: 'add_survey_room_floor_verification',
    sql: `
      ALTER TABLE floors ADD COLUMN verification_status TEXT NOT NULL DEFAULT 'demonstration_only';
      ALTER TABLE rooms ADD COLUMN verification_status TEXT NOT NULL DEFAULT 'demonstration_only';
    `,
  },
];

export function runMigrations(db: Database.Database): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS schema_migrations (
      version INTEGER PRIMARY KEY,
      name TEXT NOT NULL,
      applied_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
  `);

  const appliedRows = db
    .prepare('SELECT version FROM schema_migrations')
    .all() as Array<{ version: number }>;
  const applied = new Set(appliedRows.map((r) => r.version));

  const insertMig = db.prepare(
    'INSERT INTO schema_migrations (version, name) VALUES (?, ?)'
  );

  for (const mig of MIGRATIONS) {
    if (applied.has(mig.version)) continue;
    const tx = db.transaction(() => {
      db.exec(mig.sql);
      insertMig.run(mig.version, mig.name);
    });
    tx();
  }
}
