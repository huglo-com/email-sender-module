import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient, type Prisma } from "../generated/prisma/client.js";

export function createPrismaClient(databaseUrl: string): PrismaClient {
  if (databaseUrl === "") {
    throw new Error("DATABASE_URL is required");
  }
  const adapter = new PrismaPg({ connectionString: databaseUrl });
  return new PrismaClient({ adapter });
}

/** Root client or the client passed into an interactive `$transaction` callback. */
export type Db = PrismaClient | Prisma.TransactionClient;
