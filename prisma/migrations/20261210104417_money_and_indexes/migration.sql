/*
  Warnings:

  - You are about to alter the column `amount` on the `transactions` table. The data in that column could be lost. The data in that column will be cast from `DoublePrecision` to `Decimal(18,2)`.
  - A unique constraint covering the columns `[idempotency_key]` on the table `transactions` will be added. If there are existing duplicate values, this will fail.

*/
-- AlterTable
ALTER TABLE "transactions" ADD COLUMN     "idempotency_key" TEXT,
ALTER COLUMN "amount" SET DATA TYPE DECIMAL(18,2);

-- CreateIndex
CREATE UNIQUE INDEX "transactions_idempotency_key_key" ON "transactions"("idempotency_key");

-- CreateIndex
CREATE INDEX "transactions_account_from_idx" ON "transactions"("account_from");

-- CreateIndex
CREATE INDEX "transactions_account_to_idx" ON "transactions"("account_to");

-- CreateIndex
CREATE INDEX "transactions_parent_id_idx" ON "transactions"("parent_id");

-- CreateIndex
CREATE INDEX "transactions_created_at_idx" ON "transactions"("created_at");

-- Amounts must be positive
ALTER TABLE "transactions"
    ADD CONSTRAINT "transactions_amount_positive" CHECK ("amount" > 0);

-- Move id sequences past seeded ids
SELECT setval(pg_get_serial_sequence('"users"', 'id'), COALESCE(MAX("id"), 1), MAX("id") IS NOT NULL) FROM "users";
SELECT setval(pg_get_serial_sequence('"accounts"', 'id'), COALESCE(MAX("id"), 1), MAX("id") IS NOT NULL) FROM "accounts";
SELECT setval(pg_get_serial_sequence('"transactions"', 'id'), COALESCE(MAX("id"), 1), MAX("id") IS NOT NULL) FROM "transactions";
