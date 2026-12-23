#!/usr/bin/env node
import { readFileSync, writeFileSync, copyFileSync, existsSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { parseK8sEnvFile, parseK8sEnvEntries } from "./parse-k8s-env.mjs";

const __dirname = dirname(fileURLToPath(import.meta.url));
const repoRoot = join(__dirname, "..");

const { name: packageName } = JSON.parse(
  readFileSync(join(repoRoot, "package.json"), "utf8"),
);
if (typeof packageName !== "string" || packageName.length === 0) {
  throw new Error("package.json must define a non-empty \"name\"");
}
const packageBaseName = packageName.includes("/")
  ? packageName.slice(packageName.indexOf("/") + 1)
  : packageName;
const SECRET_ENV_NAME = `${packageBaseName}-env`;

const ENVIRONMENTS = ["staging", "production"];
const SECRETS_EXAMPLE = ".env.k8s.secrets.example";
const SECRETS_FILE = ".env.{env}.secrets";
const OVERLAY_DIR = "k8s/overlays/{env}";
const SEALED_SECRET_FILE = "env.sealed.yaml";
const SEALED_SECRETS_CERT = "k8s/sealed-secrets-public.pem";

function expand(template, env) {
  return template.replaceAll("{env}", env);
}

function usage() {
  console.error(`Usage:
  node scripts/k8s-materialize.mjs example [--force]
  node scripts/k8s-materialize.mjs seal [staging|production]

With no environment, seal runs for staging and production.`);
  process.exit(1);
}

function parseArgs() {
  const cmd = process.argv[2];
  const force = process.argv.includes("--force");
  const envArg = process.argv.find(
    (a) => a !== cmd && a !== "--force" && ENVIRONMENTS.includes(a),
  );

  if (cmd === "example") {
    return { cmd, force, envs: ENVIRONMENTS };
  }
  if (cmd === "seal") {
    const envs = envArg ? [envArg] : ENVIRONMENTS;
    return { cmd, force, envs };
  }
  usage();
}

function loadEnvFile(relativePath) {
  const path = join(repoRoot, relativePath);
  let content;
  try {
    content = readFileSync(path, "utf8");
  } catch {
    throw new Error(`Missing ${relativePath} — run: npm run k8s:example`);
  }
  return parseK8sEnvFile(content);
}

function requireKeys(record, keys, sourceLabel) {
  for (const key of keys) {
    const value = record[key];
    if (value === undefined || value === "") {
      throw new Error(`Missing ${key} in ${sourceLabel}`);
    }
  }
}

function secretKeys() {
  const examplePath = join(repoRoot, SECRETS_EXAMPLE);
  return parseK8sEnvEntries(readFileSync(examplePath, "utf8")).map((e) => e.key);
}

/** @param {Record<string, string>} vars */
function secretManifestYaml(env, vars, keys) {
  const dataLines = keys.map((key) => {
    const encoded = Buffer.from(vars[key], "utf8").toString("base64");
    return `  ${key}: ${encoded}`;
  });
  return [
    "apiVersion: v1",
    "kind: Secret",
    "metadata:",
    `  name: ${SECRET_ENV_NAME}`,
    `  namespace: ${env}`,
    "type: Opaque",
    "data:",
    ...dataLines,
    "",
  ].join("\n");
}

function writeSealed(env, vars) {
  const keys = secretKeys();
  requireKeys(vars, keys, expand(SECRETS_FILE, env));

  const certPath = join(repoRoot, SEALED_SECRETS_CERT);
  const secretYaml = secretManifestYaml(env, vars, keys);

  const kubeseal = spawnSync(
    "kubeseal",
    ["--cert", certPath, "--format", "yaml"],
    { input: secretYaml, encoding: "utf8" },
  );
  if (kubeseal.status !== 0) {
    throw new Error(kubeseal.stderr || kubeseal.stdout || "kubeseal failed");
  }

  const out = join(repoRoot, expand(OVERLAY_DIR, env), SEALED_SECRET_FILE);
  const body = kubeseal.stdout.startsWith("---") ? kubeseal.stdout : `---\n${kubeseal.stdout}`;
  writeFileSync(out, body.endsWith("\n") ? body : `${body}\n`, "utf8");
  console.log(`Wrote ${out}`);
}

function copyExamples(force) {
  for (const env of ENVIRONMENTS) {
    const from = SECRETS_EXAMPLE;
    const to = expand(SECRETS_FILE, env);
    const dest = join(repoRoot, to);
    if (existsSync(dest) && !force) {
      console.log(`Skip ${to} (exists; use --force to overwrite)`);
      continue;
    }
    copyFileSync(join(repoRoot, from), dest);
    console.log(`Copied ${from} → ${to}`);
  }
}

const { cmd, force, envs } = parseArgs();

if (cmd === "example") {
  copyExamples(force);
} else if (cmd === "seal") {
  for (const env of envs) {
    writeSealed(env, loadEnvFile(expand(SECRETS_FILE, env)));
  }
}
