import { closeDb, getDb } from '../db/database.ts';
import { runMigrations } from '../db/migrations.ts';
import { seedDemonstrationData } from '../db/seed.ts';

const force = process.argv.includes('--force');
const db = getDb();
runMigrations(db);
const seeded = seedDemonstrationData(db, force);
console.log(
  seeded
    ? `[DB Seed] Demonstration campus data seeded (force=${force}).`
    : '[DB Seed] Database already contains campus data (pass --force to reseed).'
);
closeDb();
