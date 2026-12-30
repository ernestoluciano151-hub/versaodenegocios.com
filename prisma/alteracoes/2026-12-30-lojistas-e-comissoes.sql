-- Lojistas, afiliacoes e comissao por produto.
-- So acrescenta tabelas e colunas: a versao anterior da loja continua a funcionar com elas.
-- Correr uma vez, antes de publicar o codigo.

BEGIN;

-- AlterTable
ALTER TABLE "products" ADD COLUMN     "commissionRate" DECIMAL(5,2),
ADD COLUMN     "storeId" TEXT;

-- AlterTable
ALTER TABLE "affiliate_commissions" ADD COLUMN     "items" JSONB,
ADD COLUMN     "storeId" TEXT;

-- CreateTable
CREATE TABLE "stores" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "description" TEXT,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "affiliatesOpen" BOOLEAN NOT NULL DEFAULT true,
    "minCommission" DECIMAL(5,2) NOT NULL DEFAULT 0.5,
    "maxCommission" DECIMAL(5,2) NOT NULL DEFAULT 15,
    "maxMarginShare" DECIMAL(5,2) NOT NULL DEFAULT 40,
    "maxWithoutCost" DECIMAL(5,2) NOT NULL DEFAULT 3,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "stores_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "affiliate_stores" (
    "id" TEXT NOT NULL,
    "affiliateId" TEXT NOT NULL,
    "storeId" TEXT NOT NULL,
    "status" "AffiliateStatus" NOT NULL DEFAULT 'pending',
    "message" TEXT,
    "reason" TEXT,
    "decidedAt" TIMESTAMP(3),
    "decidedBy" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "affiliate_stores_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "stores_slug_key" ON "stores"("slug");

-- CreateIndex
CREATE INDEX "affiliate_stores_storeId_status_idx" ON "affiliate_stores"("storeId", "status");

-- CreateIndex
CREATE UNIQUE INDEX "affiliate_stores_affiliateId_storeId_key" ON "affiliate_stores"("affiliateId", "storeId");

-- AddForeignKey
ALTER TABLE "products" ADD CONSTRAINT "products_storeId_fkey" FOREIGN KEY ("storeId") REFERENCES "stores"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "affiliate_stores" ADD CONSTRAINT "affiliate_stores_affiliateId_fkey" FOREIGN KEY ("affiliateId") REFERENCES "affiliates"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "affiliate_stores" ADD CONSTRAINT "affiliate_stores_storeId_fkey" FOREIGN KEY ("storeId") REFERENCES "stores"("id") ON DELETE RESTRICT ON UPDATE CASCADE;


-- A loja principal. Os produtos sem "storeId" sao dela.
INSERT INTO "stores" ("id", "name", "slug", "description", "updatedAt")
VALUES ('vn-commerce', 'VN Commerce', 'vn-commerce', 'Produtos electrónicos importados, com entrega em Luanda.', now());

-- Quem ja era afiliado ou candidato passa a ter o mesmo estado na VN Commerce.
INSERT INTO "affiliate_stores" ("id", "affiliateId", "storeId", "status", "createdAt", "updatedAt")
SELECT 'vn-' || "id", "id", 'vn-commerce', "status", "createdAt", now() FROM "affiliates";

COMMIT;
