import { z } from "zod";
import type { Prisma } from "../generated/prisma/client.js";

const inputJsonSchema: z.ZodType<Prisma.InputJsonValue> = z.lazy(() =>
  z.union([
    z.string(),
    z.number().finite(),
    z.boolean(),
    z.array(inputJsonSchema),
    z.record(z.string(), z.union([inputJsonSchema, z.null()])),
  ]),
);

export function parseInputJson(value: unknown): Prisma.InputJsonValue {
  return inputJsonSchema.parse(value);
}
