import { describe, it, expect, beforeAll, afterAll } from "vitest";
import type { InstanceConfig } from "@huglo/module-sdk";
import { PostgresConfigStore } from "../src/services/config-store.js";
import { createMigratedDatabase, type MigratedDatabase } from "./postgres.js";

function sampleConfig(overrides: Partial<InstanceConfig> = {}): InstanceConfig {
  return {
    instanceId: "inst-test-001",
    subject: "huglo:user:alice",
    directorySubject: "huglo:user:alice",
    values: {
      host: "smtp.example.com",
      port: 587,
      secure: false,
      username: "user@example.com",
      password: "secret",
      fromAddress: "sender@example.com",
    },
    ...overrides,
  };
}

describe("PostgresConfigStore", () => {
  let db: MigratedDatabase;
  let store: PostgresConfigStore;

  beforeAll(async () => {
    db = await createMigratedDatabase();
    store = new PostgresConfigStore(db.prisma);
  });

  afterAll(async () => {
    await db.prisma.$disconnect();
  });

  it("set then get round-trips an identical config", async () => {
    const config = sampleConfig();
    await store.set(config);

    const loaded = await store.get(config.instanceId);
    expect(loaded).toEqual(config);
  });

  it("get returns null when the config does not exist", async () => {
    const loaded = await store.get("inst-missing");
    expect(loaded).toBeNull();
  });

  it("listBySubject returns only configs for that subject", async () => {
    await store.set(sampleConfig({ instanceId: "inst-a", subject: "huglo:user:alice" }));
    await store.set(sampleConfig({ instanceId: "inst-b", subject: "huglo:user:bob" }));

    const aliceConfigs = await store.listBySubject("huglo:user:alice");
    expect(aliceConfigs.map((c) => c.instanceId)).toContain("inst-a");
    expect(aliceConfigs.every((c) => c.subject === "huglo:user:alice")).toBe(true);
  });

  it("delete removes the config", async () => {
    const config = sampleConfig({ instanceId: "inst-del-001" });
    await store.set(config);
    await store.delete("inst-del-001");

    const loaded = await store.get("inst-del-001");
    expect(loaded).toBeNull();
  });

  it("a second store on the same database reads writes from the first", async () => {
    const replica = new PostgresConfigStore(db.prisma);
    const config = sampleConfig({ instanceId: "inst-replica-001" });
    await store.set(config);
    expect(await replica.get("inst-replica-001")).toEqual(config);
  });
});
