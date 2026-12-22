import type { InstanceConfig, SignedGrant } from "@huglo/module-sdk";
import type { Config } from "../generated/prisma/client.js";
import { InstanceConfigSchema, SignedGrantSchema } from "../lib/store-schemas.js";
import type { Db } from "./client.js";
import { parseInputJson } from "./json.js";

function timestampFromIso(value: string, field: string): Date {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    throw new Error(`${field} is not a valid timestamp`);
  }
  return date;
}

export function readConfig(
  row: Pick<Config, "instanceId" | "subject" | "directorySubject" | "configValues">,
): InstanceConfig {
  return InstanceConfigSchema.parse({
    instanceId: row.instanceId,
    subject: row.subject,
    directorySubject: row.directorySubject,
    values: row.configValues,
  });
}

export function readGrant(signed: unknown): SignedGrant {
  return SignedGrantSchema.parse(signed);
}

export async function upsertConfig(db: Db, config: InstanceConfig): Promise<void> {
  const configValues = parseInputJson(config.values);
  await db.config.upsert({
    where: { instanceId: config.instanceId },
    create: {
      instanceId: config.instanceId,
      subject: config.subject,
      directorySubject: config.directorySubject,
      configValues,
    },
    update: {
      subject: config.subject,
      directorySubject: config.directorySubject,
      configValues,
    },
  });
}

export async function upsertGrant(db: Db, signed: SignedGrant): Promise<void> {
  const grant = signed.grant;
  const data = {
    grantId: grant.grant_id,
    issuedAt: timestampFromIso(grant.issued_at, "issued_at"),
    expiresAt: timestampFromIso(grant.expires_at, "expires_at"),
    signed: parseInputJson(signed),
  };
  await db.grant.upsert({
    where: {
      subject_holder_scope_requester: {
        subject: grant.subject,
        holder: grant.holder,
        scope: grant.scope,
        requester: grant.requester,
      },
    },
    create: {
      subject: grant.subject,
      holder: grant.holder,
      scope: grant.scope,
      requester: grant.requester,
      ...data,
    },
    update: data,
  });
}
