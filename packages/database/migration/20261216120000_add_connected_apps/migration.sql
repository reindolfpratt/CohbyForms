-- "salesforce" was added to the schema without a migration, so it may or may not exist already
ALTER TYPE "public"."IntegrationType" ADD VALUE IF NOT EXISTS 'salesforce';
ALTER TYPE "public"."IntegrationType" ADD VALUE IF NOT EXISTS 'hubspot';
ALTER TYPE "public"."IntegrationType" ADD VALUE IF NOT EXISTS 'zoho';

-- CreateEnum
CREATE TYPE "public"."IntegrationDeliveryStatus" AS ENUM ('pending', 'success', 'failed');

-- CreateTable
CREATE TABLE "public"."IntegrationDelivery" (
    "id" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "integrationId" TEXT NOT NULL,
    "mappingId" TEXT NOT NULL,
    "surveyId" TEXT NOT NULL,
    "responseId" TEXT NOT NULL,
    "status" "public"."IntegrationDeliveryStatus" NOT NULL DEFAULT 'pending',
    "message" TEXT,
    "recordId" TEXT,
    "attempts" INTEGER NOT NULL DEFAULT 1,

    CONSTRAINT "IntegrationDelivery_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "IntegrationDelivery_mappingId_responseId_key" ON "public"."IntegrationDelivery"("mappingId", "responseId");

-- CreateIndex
CREATE INDEX "IntegrationDelivery_integrationId_updated_at_idx" ON "public"."IntegrationDelivery"("integrationId", "updated_at");

-- CreateIndex
CREATE INDEX "IntegrationDelivery_responseId_idx" ON "public"."IntegrationDelivery"("responseId");

-- AddForeignKey
ALTER TABLE "public"."IntegrationDelivery" ADD CONSTRAINT "IntegrationDelivery_integrationId_fkey" FOREIGN KEY ("integrationId") REFERENCES "public"."Integration"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."IntegrationDelivery" ADD CONSTRAINT "IntegrationDelivery_responseId_fkey" FOREIGN KEY ("responseId") REFERENCES "public"."Response"("id") ON DELETE CASCADE ON UPDATE CASCADE;
