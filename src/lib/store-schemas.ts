import { z } from "zod";

export const InstanceConfigSchema = z.object({
  instanceId: z.string(),
  subject: z.string(),
  directorySubject: z.string(),
  values: z.record(z.string(), z.unknown()),
});

export const GrantRecordSchema = z.object({
  grant_id: z.string(),
  holder: z.string(),
  scope: z.string(),
  subject: z.string(),
  requester: z.string(),
  author: z.string(),
  constraints: z.record(z.string(), z.unknown()),
  issued_at: z.string(),
  expires_at: z.string(),
});

export const SignedGrantSchema = z.object({
  grant: GrantRecordSchema,
  signature: z.string(),
});
