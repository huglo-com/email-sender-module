# syntax=docker/dockerfile:1

FROM node:22 AS build

WORKDIR /app

COPY package.json package-lock.json ./

RUN npm ci --ignore-scripts

COPY tsconfig.json prisma.config.ts ./
COPY prisma ./prisma
COPY src ./src

# prisma generate loads prisma.config.ts, which requires DATABASE_URL. It does not connect.
ARG DATABASE_URL=postgresql://prisma:prisma@127.0.0.1:5432/prisma
ENV DATABASE_URL=$DATABASE_URL

RUN npx prisma generate
RUN npm run build

FROM node:22 AS run

WORKDIR /app

ENV NODE_ENV=production

COPY package.json package-lock.json ./

RUN npm ci --omit=dev --ignore-scripts

COPY prisma.config.ts ./
COPY prisma ./prisma
COPY --from=build /app/dist ./dist

EXPOSE 3200

CMD ["sh", "-c", "./node_modules/.bin/prisma migrate deploy && node dist/index.js"]
