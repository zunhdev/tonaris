// Integration-test databases: each test gets a fresh schema with every migration applied, in the test database
// on the local Postgres (TS-121). Import from `@tonaris/db/testing`; never from production code.

import { closeDatabase, createDatabase, openConnection, type Database } from "./client";
import { redact, testDatabaseUrl } from "./config";
import { ensureDatabase } from "./create-database";
import { migrateDatabase } from "./migrations";
import { sqlState } from "./postgres-errors";
import { passkeys } from "./schema";

export { ensureDatabase };

// Raw reads for tests to check against. Apps ask the domain's rules instead, so they stay out of the package's entry
// (DRIFT-060), as the access checks that led to DRIFT-019 did.
export { canReadContainer } from "./access";
export { provenanceOf } from "./provenance";

/**
 * Creates pg_trgm in the test database's `public` before any schema migrates (TS-50): tests run in parallel, and
 * two migrations creating it at once would collide. One that loses a race finds it made.
 */
async function ensureExtensions(url: string): Promise<void> {
  const admin = openConnection(url, { max: 1 });
  try {
    await admin`create extension if not exists pg_trgm with schema public`;
  } catch (error) {
    // A concurrent create: the extension's name or type is already taken.
    if (!["23505", "42710"].includes(sqlState(error) ?? "")) throw error;
  } finally {
    await admin.end();
  }
}

export type TestDatabase = {
  db: Database;
  /** The schema the tables live in; it is the connections' `search_path`. */
  schema: string;
  /** Closes the connections and drops the schema. */
  drop(): Promise<void>;
};

/** A passkey for `userId`, as Better Auth's passkey plugin would add one (TON-143). Returns its id. */
export async function insertPasskey(db: Database, userId: string): Promise<string> {
  const id = Bun.randomUUIDv7();
  await db.insert(passkeys).values({
    id,
    userId,
    name: "Passkey",
    publicKey: "key",
    credentialID: id,
    counter: 0,
    deviceType: "multiDevice",
    backedUp: true,
  });
  return id;
}

/** Creates a migrated schema of its own. Call `drop()` when the test is done, for example in `afterEach`. */
export async function createTestDatabase(): Promise<TestDatabase> {
  const url = testDatabaseUrl();
  try {
    await ensureDatabase(url);
    await ensureExtensions(url);
  } catch (error) {
    throw new Error(
      `Integration tests need Postgres 18 at ${redact(url)}: start it (README, Running locally) or set TEST_DATABASE_URL.`,
      { cause: error },
    );
  }

  const schema = `test_${Bun.randomUUIDv7().replaceAll("-", "")}`;
  const admin = openConnection(url, { max: 1 });
  await admin`create schema ${admin(schema)}`;
  // Each query is planned for its values. A test's tables start empty and fill within seconds, and autovacuum, busy
  // with the catalogs other tests' schemas leave behind, may not analyze them in time. A generic plan cached while
  // a table was empty would then outlive it: browser-test bootstraps took up to 3 s that way (TON-330).
  const db = createDatabase(url, {
    max: 4,
    connection: { search_path: schema, plan_cache_mode: "force_custom_plan" },
  });
  const drop = async () => {
    await closeDatabase(db);
    await admin`drop schema if exists ${admin(schema)} cascade`;
    await admin.end();
  };

  try {
    await migrateDatabase(db, { schema });
  } catch (error) {
    await drop();
    throw error;
  }
  return { db, schema, drop };
}
