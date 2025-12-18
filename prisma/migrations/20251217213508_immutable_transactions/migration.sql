/*
  Warnings:

  - You are about to drop the column `status` on the `transactions` table. All the data in the column will be lost.

*/
-- AlterTable
ALTER TABLE "transactions" DROP COLUMN "status";

-- Create function to prevent updates and deletes on transactions
CREATE OR REPLACE FUNCTION prevent_transaction_modification()
RETURNS TRIGGER AS $$
BEGIN
    RAISE EXCEPTION 'Transactions are immutable and cannot be modified or deleted';
END;
$$ LANGUAGE plpgsql;

-- Create trigger to prevent UPDATE on transactions
CREATE TRIGGER prevent_transaction_update
BEFORE UPDATE ON "transactions"
FOR EACH ROW
EXECUTE FUNCTION prevent_transaction_modification();

-- Create trigger to prevent DELETE on transactions
CREATE TRIGGER prevent_transaction_delete
BEFORE DELETE ON "transactions"
FOR EACH ROW
EXECUTE FUNCTION prevent_transaction_modification();
