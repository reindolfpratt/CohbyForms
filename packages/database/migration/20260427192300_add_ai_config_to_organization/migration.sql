-- AlterTable
ALTER TABLE "public"."Organization" ADD COLUMN IF NOT EXISTS "aiConfig" JSONB DEFAULT '{}';
ALTER TABLE "public"."Organization" ADD COLUMN IF NOT EXISTS "isAIEnabled" BOOLEAN DEFAULT false;
