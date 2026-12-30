import { closeDb, getDb } from '../db/database.ts';
import { runMigrations } from '../db/migrations.ts';

const db = getDb();
runMigrations(db);
console.log('[DB Migrate] Migrations applied successfully.');
closeDb();
