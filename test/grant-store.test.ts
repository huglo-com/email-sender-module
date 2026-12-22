import { describe, it, expect, beforeAll, afterAll } from "vitest";
import { signObject, generateKeyPair } from "@huglo/module-sdk";
import type { SignedGrant } from "@huglo/module-sdk";
import { PostgresGrantStore } from "../src/services/grant-store.js";
import { createPrismaClient } from "../src/db/client.js";
import { createMigratedDatabase, type MigratedDatabase } from "./postgres.js";

function sampleGrant(
  authorKeys: ReturnType<typeof generateKeyPair>,
  overrides: Partial<SignedGrant["grant"]> = {},
): SignedGrant {
  const grant = {
    grant_id: "g-test-001",
    holder: "email-sender",
    scope: "email:send",
    subject: "huglo:user:alice",
    requester: "requester",
    author: "huglo:user:alice",
    constraints: {},
    issued_at: new Date(Date.now() - 60_000).toISOString(),
    expires_at: new Date(Date.now() + 3600_000).toISOString(),
    ...overrides,
  };
  return {
    grant,
    signature: signObject(grant, authorKeys.privateKey),
  };
}

describe("PostgresGrantStore", () => {
  let db: MigratedDatabase;
  let store: PostgresGrantStore;
  const authorKeys = generateKeyPair();

  beforeAll(async () => {
    db = await createMigratedDatabase();
    store = new PostgresGrantStore(db.prisma);
  });

  afterAll(async () => {
    await db.prisma.$disconnect();
  });

  it("save then find returns the same grant", async () => {
    const grant = sampleGrant(authorKeys);
    await store.save(grant);

    const found = await store.find({
      subject: grant.grant.subject,
      holder: grant.grant.holder,
      scope: grant.grant.scope,
      requester: grant.grant.requester,
    });

    expect(found).toEqual(grant);
  });

  it("find returns null when no matching grant exists", async () => {
    const found = await store.find({
      subject: "huglo:user:missing",
      holder: "email-sender",
      scope: "email:send",
      requester: "requester",
    });
    expect(found).toBeNull();
  });

  it("list returns grants filtered by subject", async () => {
    await store.save(sampleGrant(authorKeys, { grant_id: "g-a", subject: "huglo:user:alice" }));
    await store.save(sampleGrant(authorKeys, { grant_id: "g-b", subject: "huglo:user:bob" }));

    const aliceGrants = await store.list({ subject: "huglo:user:alice" });
    expect(aliceGrants.some((g) => g.grant.grant_id === "g-a")).toBe(true);
    expect(aliceGrants.every((g) => g.grant.subject === "huglo:user:alice")).toBe(true);
  });

  it("delete removes the grant", async () => {
    const grant = sampleGrant(authorKeys, { grant_id: "g-del-001", subject: "huglo:user:del" });
    await store.save(grant);
    await store.delete("g-del-001");

    const found = await store.find({
      subject: grant.grant.subject,
      holder: grant.grant.holder,
      scope: grant.grant.scope,
      requester: grant.grant.requester,
    });
    expect(found).toBeNull();
  });

  it("two Prisma clients on the same database share grant rows", async () => {
    const replicaPrisma = createPrismaClient(db.url);
    const replica = new PostgresGrantStore(replicaPrisma);
    try {
      const grant = sampleGrant(authorKeys, {
        grant_id: "g-replica-001",
        subject: "huglo:user:replica",
      });
      await store.save(grant);
      const found = await replica.find({
        subject: grant.grant.subject,
        holder: grant.grant.holder,
        scope: grant.grant.scope,
        requester: grant.grant.requester,
      });
      expect(found).toEqual(grant);
    } finally {
      await replicaPrisma.$disconnect();
    }
  });

  it("serializes concurrent tuple locks across two clients", async () => {
    const replicaPrisma = createPrismaClient(db.url);
    const replica = new PostgresGrantStore(replicaPrisma);
    const key = {
      subject: "huglo:user:lock",
      holder: "email-sender",
      scope: "email:send",
      requester: "requester",
    };
    const grant = sampleGrant(authorKeys, { grant_id: "g-lock-001", subject: key.subject });
    await store.save(grant);

    const order: string[] = [];
    try {
      const first = store.withTupleLock(key, async (lockedStore) => {
        order.push("first-start");
        await new Promise((resolve) => setTimeout(resolve, 200));
        const current = await lockedStore.find(key);
        order.push("first-end");
        return current?.grant.grant_id;
      });
      await new Promise((resolve) => setTimeout(resolve, 50));
      const second = replica.withTupleLock(key, async (lockedStore) => {
        order.push("second-start");
        const current = await lockedStore.find(key);
        order.push("second-end");
        return current?.grant.grant_id;
      });

      expect(await Promise.all([first, second])).toEqual(["g-lock-001", "g-lock-001"]);
      expect(order).toEqual(["first-start", "first-end", "second-start", "second-end"]);
    } finally {
      await replicaPrisma.$disconnect();
    }
  });
});
