/*
  Warnings:

  - The values [due] on the enum `PaymentMethod` will be removed. If these variants are still used in the database, this will fail.

*/
-- AlterEnum
BEGIN;
CREATE TYPE "PaymentMethod_new" AS ENUM ('CASH', 'CARD', 'MOBILE_BANKING', 'DUE');
ALTER TABLE "public"."orders" ALTER COLUMN "payment_method" DROP DEFAULT;
ALTER TABLE "orders" ALTER COLUMN "payment_method" TYPE "PaymentMethod_new" USING ("payment_method"::text::"PaymentMethod_new");
ALTER TYPE "PaymentMethod" RENAME TO "PaymentMethod_old";
ALTER TYPE "PaymentMethod_new" RENAME TO "PaymentMethod";
DROP TYPE "public"."PaymentMethod_old";
ALTER TABLE "orders" ALTER COLUMN "payment_method" SET DEFAULT 'CASH';
COMMIT;

-- CreateIndex
CREATE INDEX "users_storeId_idx" ON "users"("storeId");
