-- The column was added as optional, but the schema has always described it as required
UPDATE "public"."Organization" SET "aiConfig" = '{}' WHERE "aiConfig" IS NULL;

-- AlterTable
ALTER TABLE "public"."Organization" ALTER COLUMN "aiConfig" SET NOT NULL;
