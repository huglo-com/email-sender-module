# Email Sender

Huglo module that sends email using saved SMTP configuration.

## Setup

```bash
npm install
npx prisma generate
```

`@huglo/module-sdk` (^1.6.0) is a normal dependency in `package.json`.

Generate a module keypair:

```bash
npx @huglo/module-sdk generate-keypair --out private.pem
```

Copy `.env.example` to `.env` and set `DATABASE_URL`, `MODULE_ENDPOINT`, and the config OAuth variables.

Apply migrations:

```bash
npx prisma migrate deploy
```

## Run

```bash
npm run dev
npm start
npm run build && npm run start:prod
```

## Test

```bash
npm test
npm run build
```

Tests start PostgreSQL 18.6 with Testcontainers and run `prisma migrate deploy`.

## Persistence

Instance config and grants are stored in PostgreSQL. Two processes can share the same database.

## email:send scope

[src/scopes/email.send.ts](src/scopes/email.send.ts)

Protected scope handler. Combines saved SMTP settings from invoke context with the email payload from invoke input, then previews the send or delivers through nodemailer.
