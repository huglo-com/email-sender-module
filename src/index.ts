import "dotenv/config";
import { Module, fileType, loadKeyPair } from "@huglo/module-sdk";
import { PORT, MODULE_ENDPOINT, DATABASE_URL } from "./config.js";
import { createPrismaClient } from "./db/client.js";
import { emailConfigDefinition, EmailInputSchema, EmailResultSchema } from "./lib/schemas.js";
import { sendEmail } from "./scopes/email.send.js";
import { PostgresConfigStore } from "./services/config-store.js";
import { PostgresGrantStore } from "./services/grant-store.js";

const prisma = createPrismaClient(DATABASE_URL);
const grantStore = new PostgresGrantStore(prisma);
const configStore = new PostgresConfigStore(prisma);

const module = new Module({
  id: "email-sender",
  name: "Email Sender",
  description: "Send email via per-subject SMTP configuration",
  version: "0.1.0",
  keyPair: loadKeyPair(),
  grantStore,
  configStore,
  endpoint: MODULE_ENDPOINT,
});

module.config(emailConfigDefinition);
module.registerType(fileType);

module.scope("email:send", {
  description: "Send an email to a recipient",
  input: EmailInputSchema,
  output: EmailResultSchema,
  handler: sendEmail,
});

const logger = module.getLogger();
if (logger === undefined) {
  throw new Error("Module logger is required; set logging: false is not supported for this service");
}

await module.listen(PORT);

logger.info(
  {
    port: PORT,
    routes: [
      "GET /health",
      "GET /manifest",
      "GET /config",
      "GET /config/login",
      "GET /grant/callback",
    ],
  },
  "Email Sender listening",
);

async function shutdown(): Promise<void> {
  await prisma.$disconnect();
  process.exit(0);
}

process.on("SIGTERM", () => {
  void shutdown();
});
process.on("SIGINT", () => {
  void shutdown();
});
