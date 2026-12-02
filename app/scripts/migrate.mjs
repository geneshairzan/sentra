import { randomBytes, scryptSync } from "node:crypto";
import path from "node:path";
import { drizzle } from "drizzle-orm/node-postgres";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import { Pool } from "pg";

try {
  process.loadEnvFile?.(".env");
} catch {
  // .env is optional when env vars are injected by the runtime (e.g., Dokploy)
}

function cleanEnv(value) {
  const trimmed = (value || "").trim();
  if (
    (trimmed.startsWith('"') && trimmed.endsWith('"')) ||
    (trimmed.startsWith("'") && trimmed.endsWith("'"))
  ) {
    return trimmed.slice(1, -1).trim();
  }
  return trimmed;
}

function hashPassword(secret) {
  const salt = randomBytes(16).toString("hex");
  const derived = scryptSync(secret, salt, 64).toString("hex");
  return `${salt}:${derived}`;
}

function describeDatabaseTarget(connectionString) {
  try {
    const u = new URL(connectionString);
    return `${u.hostname}:${u.port || "5432"}/${u.pathname.replace(/^\//, "")}`;
  } catch {
    return "<unparseable DATABASE_URL>";
  }
}

async function waitForDatabase(pool, target) {
  const maxAttempts = 10;
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      await pool.query("SELECT 1");
      return;
    } catch (err) {
      if (attempt === maxAttempts) throw err;
      console.warn(
        `[migrate] Waiting for PostgreSQL (${target}) [attempt ${attempt}/${maxAttempts}]: ${err.code || err.message}`,
      );
      await new Promise((r) => setTimeout(r, 2000));
    }
  }
}

async function seedDefaultAdmin(pool) {
  const username = (process.env.DEFAULT_ADMIN_USERNAME || "admin").trim().toLowerCase();
  const password = process.env.DEFAULT_ADMIN_PASSWORD || "password";
  const email = (process.env.DEFAULT_ADMIN_EMAIL || `${username}@sentra.local`).trim().toLowerCase();

  const existingAdmin = await pool.query(
    "SELECT 1 FROM users WHERE is_admin = true LIMIT 1",
  );
  if (existingAdmin.rowCount && existingAdmin.rowCount > 0) {
    return;
  }

  const id = `usr_${randomBytes(12).toString("hex")}`;
  const passwordHash = hashPassword(password);

  await pool.query(
    `INSERT INTO users (id, username, password_hash, email, name, is_admin, is_default_bootstrap, is_banned)
     VALUES ($1, $2, $3, $4, $5, true, true, false)
     ON CONFLICT (username) DO NOTHING`,
    [id, username, passwordHash, email, "Administrator"],
  );
  console.log(`[seed] Created default admin user "${username}".`);
}

async function main() {
  const connectionString = cleanEnv(process.env.DATABASE_URL);
  if (!connectionString) {
    throw new Error("DATABASE_URL environment variable is required");
  }

  const target = describeDatabaseTarget(connectionString);
  const pool = new Pool({ connectionString });
  try {
    await waitForDatabase(pool, target);
    const db = drizzle(pool);
    const migrationsFolder = path.resolve(process.cwd(), "drizzle");
    console.log(`[migrate] Applying Drizzle migrations from ${migrationsFolder} to ${target}...`);
    await migrate(db, { migrationsFolder });
    console.log("[migrate] Migrations applied successfully.");
    await seedDefaultAdmin(pool);
  } finally {
    await pool.end();
  }
}

main().catch((error) => {
  console.error("[migrate] Failed:", error);
  process.exit(1);
});
