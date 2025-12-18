/*
  Warnings:

  - You are about to drop the column `from_wallet_id` on the `transactions` table. All the data in the column will be lost.
  - You are about to drop the column `to_wallet_id` on the `transactions` table. All the data in the column will be lost.
  - Added the required column `wallet_id` to the `transactions` table without a default value. This is not possible if the table is not empty.
  - Changed the type of `type` on the `transactions` table. No cast exists, the column would be dropped and recreated, which cannot be done if there is data, since the column is required.

*/
-- CreateEnum
CREATE TYPE "TransactionType" AS ENUM ('credit', 'debit');

-- DropForeignKey
ALTER TABLE "public"."transactions" DROP CONSTRAINT "transactions_from_wallet_id_fkey";

-- DropForeignKey
ALTER TABLE "public"."transactions" DROP CONSTRAINT "transactions_to_wallet_id_fkey";

-- DropIndex
DROP INDEX "public"."transactions_reference_key";

-- AlterTable
ALTER TABLE "transactions" DROP COLUMN "from_wallet_id",
DROP COLUMN "to_wallet_id",
ADD COLUMN     "related_wallet_id" UUID,
ADD COLUMN     "wallet_id" UUID NOT NULL,
DROP COLUMN "type",
ADD COLUMN     "type" "TransactionType" NOT NULL;

-- CreateIndex
CREATE INDEX "transactions_reference_idx" ON "transactions"("reference");

-- AddForeignKey
ALTER TABLE "transactions" ADD CONSTRAINT "transactions_wallet_id_fkey" FOREIGN KEY ("wallet_id") REFERENCES "wallets"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "transactions" ADD CONSTRAINT "transactions_related_wallet_id_fkey" FOREIGN KEY ("related_wallet_id") REFERENCES "wallets"("id") ON DELETE SET NULL ON UPDATE CASCADE;
