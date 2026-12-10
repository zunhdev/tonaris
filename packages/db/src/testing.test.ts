import { afterEach, beforeEach, expect, test } from "bun:test";

import { createTestDatabase } from "./testing";

let t: Awaited<ReturnType<typeof createTestDatabase>>;
beforeEach(async () => {
  t = await createTestDatabase();
});
afterEach(async () => {
  await t.drop();
});

// A test's tables start empty and fill within seconds, while autovacuum may be busy with the catalogs other tests'
// schemas left behind. A generic plan cached while a table was empty would then outlive it, as the browser tests'
// bootstraps did, taking up to 3 s (TON-330).
test("a test database plans each query for its values, never with a cached generic plan (TON-330)", async () => {
  const connection = await t.db.$client.reserve();
  try {
    for (let run = 0; run < 10; run += 1) {
      const id = Bun.randomUUIDv7();
      // oxlint-disable-next-line no-await-in-loop
      await connection`select id from albums where owner_id = ${id}`;
    }
    const [plans] =
      await connection`select coalesce(sum(generic_plans), 0)::int as generic, coalesce(sum(custom_plans), 0)::int as custom
      from pg_prepared_statements where statement like 'select id from albums where owner_id = %'`;
    expect(plans).toEqual({ generic: 0, custom: 10 });
  } finally {
    await connection.release();
  }
});
