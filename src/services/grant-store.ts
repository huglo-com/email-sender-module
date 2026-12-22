import type { GrantStore, SignedGrant } from "@huglo/module-sdk";
import { Prisma, type PrismaClient } from "../generated/prisma/client.js";
import { readGrant, upsertGrant } from "../db/records.js";

/** Hold the grant tuple lock across a concurrent replica write. */
const GRANT_TUPLE_LOCK_TIMEOUT_MS = 15_000;

export class PostgresGrantStore implements GrantStore {
  private readonly prisma: PrismaClient;

  constructor(prisma: PrismaClient) {
    this.prisma = prisma;
  }

  async save(grant: SignedGrant): Promise<void> {
    await upsertGrant(this.prisma, grant);
  }

  async find(key: {
    subject: string;
    holder: string;
    scope: string;
    requester: string;
  }): Promise<SignedGrant | null> {
    const row = await this.prisma.grant.findUnique({
      where: { subject_holder_scope_requester: key },
    });
    if (row === null) return null;
    return readGrant(row.signed);
  }

  async list(filter: { subject?: string } = {}): Promise<SignedGrant[]> {
    const rows = await this.prisma.grant.findMany({
      where: filter.subject === undefined ? {} : { subject: filter.subject },
      orderBy: [{ issuedAt: "asc" }, { grantId: "asc" }],
    });
    return rows.map((row) => readGrant(row.signed));
  }

  async delete(grantId: string): Promise<void> {
    await this.prisma.grant.deleteMany({ where: { grantId } });
  }

  /**
   * Lock the grant tuple, then run `fn` against a store bound to that transaction.
   * Concurrent replicas wait here and re-read the row after the lock is acquired.
   */
  async withTupleLock<T>(
    key: {
      subject: string;
      holder: string;
      scope: string;
      requester: string;
    },
    fn: (lockedStore: GrantStore) => Promise<T>,
  ): Promise<T> {
    return this.prisma.$transaction(
      async (tx) => {
        await tx.$queryRaw(
          Prisma.sql`
            SELECT grant_id
            FROM grants
            WHERE subject = ${key.subject}
              AND holder = ${key.holder}
              AND scope = ${key.scope}
              AND requester = ${key.requester}
            FOR UPDATE
          `,
        );
        const lockedStore: GrantStore = {
          save: (grant) => upsertGrant(tx, grant),
          find: async (lookup) => {
            const row = await tx.grant.findUnique({
              where: { subject_holder_scope_requester: lookup },
            });
            if (row === null) return null;
            return readGrant(row.signed);
          },
          delete: async (grantId) => {
            await tx.grant.deleteMany({ where: { grantId } });
          },
        };
        return fn(lockedStore);
      },
      { timeout: GRANT_TUPLE_LOCK_TIMEOUT_MS },
    );
  }
}
