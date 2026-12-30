import readline from 'node:readline/promises';
import { stdin as input, stdout as output } from 'node:process';
import { closeDb, getDb } from '../db/database.ts';
import { runMigrations } from '../db/migrations.ts';
import { createAdministrator } from '../services/authService.ts';

function getArg(name: string): string | undefined {
  const idx = process.argv.indexOf(`--${name}`);
  if (idx !== -1 && process.argv[idx + 1]) {
    return process.argv[idx + 1];
  }
  return undefined;
}

async function main() {
  const db = getDb();
  runMigrations(db);

  let username = getArg('username') || process.env.ADMIN_USERNAME;
  let displayName = getArg('name') || process.env.ADMIN_DISPLAY_NAME;
  let password = getArg('password') || process.env.ADMIN_PASSWORD;

  if (!username || !password) {
    const rl = readline.createInterface({ input, output });
    try {
      if (!username) {
        username = await rl.question('Admin username: ');
      }
      if (!displayName) {
        displayName = await rl.question('Admin display name: ');
      }
      if (!password) {
        password = await rl.question('Admin password (min 8 chars): ');
      }
    } finally {
      rl.close();
    }
  }

  if (!username?.trim() || !password || password.length < 8) {
    console.error('[Admin Setup] Username and a password of at least 8 characters are required.');
    process.exitCode = 1;
    closeDb();
    return;
  }

  try {
    const admin = await createAdministrator({
      username: username.trim(),
      displayName: displayName?.trim() || username.trim(),
      password,
    });
    console.log(`[Admin Setup] Created administrator "${admin.username}" (${admin.id}).`);
  } catch (err) {
    console.error('[Admin Setup] Failed:', err instanceof Error ? err.message : err);
    process.exitCode = 1;
  } finally {
    closeDb();
  }
}

main();
