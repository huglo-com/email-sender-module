-- CreateTable
CREATE TABLE "configs" (
    "instance_id" TEXT NOT NULL,
    "subject" TEXT NOT NULL,
    "directory_subject" TEXT NOT NULL,
    "config_values" JSONB NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "configs_pkey" PRIMARY KEY ("instance_id")
);

-- CreateTable
CREATE TABLE "grants" (
    "subject" TEXT NOT NULL,
    "holder" TEXT NOT NULL,
    "scope" TEXT NOT NULL,
    "requester" TEXT NOT NULL,
    "grant_id" TEXT NOT NULL,
    "issued_at" TIMESTAMPTZ(3) NOT NULL,
    "expires_at" TIMESTAMPTZ(3) NOT NULL,
    "signed" JSONB NOT NULL,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "grants_pkey" PRIMARY KEY ("subject","holder","scope","requester")
);

-- CreateIndex
CREATE INDEX "configs_subject_idx" ON "configs"("subject");

-- CreateIndex
CREATE UNIQUE INDEX "grants_grant_id_key" ON "grants"("grant_id");

-- CreateIndex
CREATE INDEX "grants_requester_subject_idx" ON "grants"("requester", "subject");
