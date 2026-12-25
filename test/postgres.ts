import { execFile, exec } from "node:child_process";
import { randomUUID } from "node:crypto";
import { promisify } from "node:util";
import { fileURLToPath } from "node:url";
import { inject } from "vitest";
import { createPrismaClient, type PrismaClient } from "../src/db/client.js";
import "./provided-context.js";

const execFileAsync = promisify(execFile);
const execAsync = promisify(exec);
const projectRoot = fileURLToPath(new URL("..", import.meta.url));
const prismaScript = process.platform === "win32" ? "prisma.cmd" : "prisma";
const prismaBin = fileURLToPath(new URL(`../node_modules/.bin/${prismaScript}`, import.meta.url));

async function runMigrateDeploy(databaseUrl: string): Promise<void> {
  const env = { ...process.env, DATABASE_URL: databaseUrl };
  if (process.platform === "win32") {
    await execAsync("npx prisma migrate deploy", { cwd: projectRoot, env });
    return;
  }
  await execFileAsync(prismaBin, ["migrate", "deploy"], { cwd: projectRoot, env });
}

export type MigratedDatabase = {
  prisma: PrismaClient;
  url: string;
};

export async function createMigratedDatabase(): Promise<MigratedDatabase> {
  const adminUrl = inject("databaseUrl");
  const databaseName = `t_${randomUUID().replaceAll("-", "")}`;
  const admin = createPrismaClient(adminUrl);
  try {
    await admin.$executeRawUnsafe(`CREATE DATABASE "${databaseName}"`);
  } finally {
    await admin.$disconnect();
  }

  const databaseUrl = new URL(adminUrl);
  databaseUrl.pathname = `/${databaseName}`;
  const url = databaseUrl.toString();

  await runMigrateDeploy(url);

  return { prisma: createPrismaClient(url), url };
}
