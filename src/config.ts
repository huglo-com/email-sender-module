// Environment configuration for the module.
//
// This is the ONE place that reads from process.env. Everything else imports
// these constants instead of touching process.env directly.

import { requiredEnv } from "./env.js";

export const PORT = Number(process.env["PORT"] ?? 3200);

export const MODULE_ENDPOINT = process.env["MODULE_ENDPOINT"] ?? `http://localhost:${PORT}`;

export const DATABASE_URL = requiredEnv("DATABASE_URL");
