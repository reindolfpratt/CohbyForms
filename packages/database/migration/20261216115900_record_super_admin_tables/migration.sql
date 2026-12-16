-- These were added to the schema without a migration. Databases that already have them stay as they are.

-- CreateEnum
DO $$ BEGIN
    CREATE TYPE "public"."UserRole" AS ENUM ('user', 'admin', 'super_admin');
EXCEPTION
    WHEN duplicate_object THEN NULL;
END $$;

-- AlterTable
ALTER TABLE "public"."User" ADD COLUMN IF NOT EXISTS "role" "public"."UserRole" NOT NULL DEFAULT 'user';

-- CreateTable
CREATE TABLE IF NOT EXISTS "public"."GlobalIntegrationSettings" (
    "id" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "isEnabled" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "GlobalIntegrationSettings_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX IF NOT EXISTS "GlobalIntegrationSettings_type_key" ON "public"."GlobalIntegrationSettings"("type");
