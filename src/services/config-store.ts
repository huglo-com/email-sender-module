import type { ConfigStore, InstanceConfig } from "@huglo/module-sdk";
import type { PrismaClient } from "../generated/prisma/client.js";
import { readConfig, upsertConfig } from "../db/records.js";

export class PostgresConfigStore implements ConfigStore {
  private readonly prisma: PrismaClient;

  constructor(prisma: PrismaClient) {
    this.prisma = prisma;
  }

  async get(instanceId: string): Promise<InstanceConfig | null> {
    const row = await this.prisma.config.findUnique({ where: { instanceId } });
    if (row === null) return null;
    return readConfig(row);
  }

  async set(config: InstanceConfig): Promise<void> {
    await upsertConfig(this.prisma, config);
  }

  async listBySubject(subject: string): Promise<InstanceConfig[]> {
    const rows = await this.prisma.config.findMany({
      where: { subject },
      orderBy: { instanceId: "asc" },
    });
    return rows.map(readConfig);
  }

  async delete(instanceId: string): Promise<void> {
    await this.prisma.config.deleteMany({ where: { instanceId } });
  }
}
