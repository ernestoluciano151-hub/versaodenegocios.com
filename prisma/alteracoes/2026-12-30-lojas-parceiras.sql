-- Lojas parceiras: pedido de abertura, taxa, saldo, vendas e pagamentos.
-- So acrescenta tabelas e colunas: a versao anterior da loja continua a funcionar com elas.
-- Correr uma vez, antes de publicar o codigo.

BEGIN;

-- CreateEnum
CREATE TYPE "StoreStatus" AS ENUM ('pending', 'active', 'rejected', 'suspended');

-- CreateEnum
CREATE TYPE "ProductReviewStatus" AS ENUM ('pending', 'approved', 'rejected');

-- AlterTable
ALTER TABLE "products" ADD COLUMN     "paused" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "reviewReason" TEXT,
ADD COLUMN     "reviewStatus" "ProductReviewStatus";

-- AlterTable
ALTER TABLE "stores" ADD COLUMN     "address" TEXT,
ADD COLUMN     "balance" DECIMAL(12,2) NOT NULL DEFAULT 0,
ADD COLUMN     "decidedAt" TIMESTAMP(3),
ADD COLUMN     "decidedBy" TEXT,
ADD COLUMN     "feeRate" DECIMAL(5,2) NOT NULL DEFAULT 10,
ADD COLUMN     "logo" TEXT,
ADD COLUMN     "nif" TEXT,
ADD COLUMN     "ownerId" TEXT,
ADD COLUMN     "paymentDetails" JSONB,
ADD COLUMN     "pendingBalance" DECIMAL(12,2) NOT NULL DEFAULT 0,
ADD COLUMN     "phone" TEXT,
ADD COLUMN     "reason" TEXT,
ADD COLUMN     "status" "StoreStatus" NOT NULL DEFAULT 'pending',
ADD COLUMN     "termsAcceptedAt" TIMESTAMP(3),
ADD COLUMN     "totalEarned" DECIMAL(12,2) NOT NULL DEFAULT 0,
ADD COLUMN     "totalPaid" DECIMAL(12,2) NOT NULL DEFAULT 0;

-- CreateTable
CREATE TABLE "store_sales" (
    "id" TEXT NOT NULL,
    "storeId" TEXT NOT NULL,
    "orderId" TEXT NOT NULL,
    "gross" DECIMAL(12,2) NOT NULL,
    "feeRate" DECIMAL(5,2) NOT NULL,
    "fee" DECIMAL(12,2) NOT NULL,
    "affiliateAmount" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "net" DECIMAL(12,2) NOT NULL,
    "items" JSONB NOT NULL,
    "status" "CommissionStatus" NOT NULL DEFAULT 'pending',
    "preparedAt" TIMESTAMP(3),
    "readyNoticeAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "store_sales_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "store_payouts" (
    "id" TEXT NOT NULL,
    "storeId" TEXT NOT NULL,
    "amount" DECIMAL(12,2) NOT NULL,
    "method" TEXT NOT NULL,
    "details" JSONB,
    "status" "PayoutRequestStatus" NOT NULL DEFAULT 'pending',
    "notes" TEXT,
    "processedAt" TIMESTAMP(3),
    "processedBy" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "store_payouts_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "store_sales_storeId_status_idx" ON "store_sales"("storeId", "status");

-- CreateIndex
CREATE UNIQUE INDEX "store_sales_orderId_storeId_key" ON "store_sales"("orderId", "storeId");

-- CreateIndex
CREATE INDEX "store_payouts_storeId_createdAt_idx" ON "store_payouts"("storeId", "createdAt");

-- CreateIndex
CREATE INDEX "store_payouts_status_idx" ON "store_payouts"("status");

-- CreateIndex
CREATE INDEX "products_storeId_reviewStatus_idx" ON "products"("storeId", "reviewStatus");

-- CreateIndex
CREATE UNIQUE INDEX "stores_ownerId_key" ON "stores"("ownerId");

-- CreateIndex
CREATE INDEX "stores_status_idx" ON "stores"("status");

-- AddForeignKey
ALTER TABLE "stores" ADD CONSTRAINT "stores_ownerId_fkey" FOREIGN KEY ("ownerId") REFERENCES "customers"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "store_sales" ADD CONSTRAINT "store_sales_storeId_fkey" FOREIGN KEY ("storeId") REFERENCES "stores"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "store_sales" ADD CONSTRAINT "store_sales_orderId_fkey" FOREIGN KEY ("orderId") REFERENCES "orders"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "store_payouts" ADD CONSTRAINT "store_payouts_storeId_fkey" FOREIGN KEY ("storeId") REFERENCES "stores"("id") ON DELETE RESTRICT ON UPDATE CASCADE;


-- A loja principal ja esta aberta.
UPDATE "stores" SET "status" = 'active' WHERE "id" = 'vn-commerce';

COMMIT;
