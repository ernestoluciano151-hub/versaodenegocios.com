-- Cursos, infoprodutos e area de membros.
-- So acrescenta tabelas e colunas: a versao anterior da loja continua a funcionar com elas.
-- Correr uma vez, antes de publicar o codigo.

BEGIN;

-- CreateEnum
CREATE TYPE "ProductKind" AS ENUM ('physical', 'course', 'download');

-- CreateEnum
CREATE TYPE "LessonKind" AS ENUM ('video', 'text');

-- CreateEnum
CREATE TYPE "VideoState" AS ENUM ('none', 'uploading', 'processing', 'ready', 'error');

-- AlterTable
ALTER TABLE "products" ADD COLUMN     "kind" "ProductKind" NOT NULL DEFAULT 'physical';

-- AlterTable
ALTER TABLE "stores" ADD COLUMN     "onlyDigital" BOOLEAN NOT NULL DEFAULT false;

-- CreateTable
CREATE TABLE "digital_products" (
    "productId" TEXT NOT NULL,
    "author" TEXT NOT NULL,
    "topic" TEXT NOT NULL,
    "level" TEXT,
    "accessDays" INTEGER,
    "outcomes" TEXT[],
    "certificate" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "digital_products_pkey" PRIMARY KEY ("productId")
);

-- CreateTable
CREATE TABLE "course_modules" (
    "id" TEXT NOT NULL,
    "productId" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "position" INTEGER NOT NULL,

    CONSTRAINT "course_modules_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "course_lessons" (
    "id" TEXT NOT NULL,
    "moduleId" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "kind" "LessonKind" NOT NULL,
    "text" TEXT,
    "preview" BOOLEAN NOT NULL DEFAULT false,
    "position" INTEGER NOT NULL,
    "videoId" TEXT,
    "nextVideoId" TEXT,
    "videoState" "VideoState" NOT NULL DEFAULT 'none',
    "videoHost" TEXT,
    "duration" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "course_lessons_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "digital_files" (
    "id" TEXT NOT NULL,
    "productId" TEXT NOT NULL,
    "lessonId" TEXT,
    "name" TEXT NOT NULL,
    "size" INTEGER NOT NULL,
    "ready" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "digital_files_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "course_accesses" (
    "id" TEXT NOT NULL,
    "customerId" TEXT NOT NULL,
    "productId" TEXT NOT NULL,
    "orderId" TEXT,
    "grantedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "expiresAt" TIMESTAMP(3),
    "revokedAt" TIMESTAMP(3),
    "noticeAt" TIMESTAMP(3),

    CONSTRAINT "course_accesses_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "lesson_progress" (
    "customerId" TEXT NOT NULL,
    "lessonId" TEXT NOT NULL,
    "seconds" INTEGER NOT NULL DEFAULT 0,
    "done" BOOLEAN NOT NULL DEFAULT false,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "lesson_progress_pkey" PRIMARY KEY ("customerId","lessonId")
);

-- CreateTable
CREATE TABLE "certificates" (
    "id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "customerId" TEXT NOT NULL,
    "productId" TEXT NOT NULL,
    "customerName" TEXT NOT NULL,
    "courseName" TEXT NOT NULL,
    "author" TEXT NOT NULL,
    "minutes" INTEGER NOT NULL,
    "issuedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "certificates_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "course_modules_productId_position_idx" ON "course_modules"("productId", "position");

-- CreateIndex
CREATE INDEX "course_lessons_moduleId_position_idx" ON "course_lessons"("moduleId", "position");

-- CreateIndex
CREATE INDEX "digital_files_productId_idx" ON "digital_files"("productId");

-- CreateIndex
CREATE INDEX "digital_files_lessonId_idx" ON "digital_files"("lessonId");

-- CreateIndex
CREATE INDEX "course_accesses_productId_idx" ON "course_accesses"("productId");

-- CreateIndex
CREATE INDEX "course_accesses_orderId_idx" ON "course_accesses"("orderId");

-- CreateIndex
CREATE UNIQUE INDEX "course_accesses_customerId_productId_key" ON "course_accesses"("customerId", "productId");

-- CreateIndex
CREATE UNIQUE INDEX "certificates_code_key" ON "certificates"("code");

-- CreateIndex
CREATE UNIQUE INDEX "certificates_customerId_productId_key" ON "certificates"("customerId", "productId");

-- CreateIndex
CREATE INDEX "products_kind_active_idx" ON "products"("kind", "active");

-- AddForeignKey
ALTER TABLE "digital_products" ADD CONSTRAINT "digital_products_productId_fkey" FOREIGN KEY ("productId") REFERENCES "products"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "course_modules" ADD CONSTRAINT "course_modules_productId_fkey" FOREIGN KEY ("productId") REFERENCES "products"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "course_lessons" ADD CONSTRAINT "course_lessons_moduleId_fkey" FOREIGN KEY ("moduleId") REFERENCES "course_modules"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "digital_files" ADD CONSTRAINT "digital_files_productId_fkey" FOREIGN KEY ("productId") REFERENCES "products"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "digital_files" ADD CONSTRAINT "digital_files_lessonId_fkey" FOREIGN KEY ("lessonId") REFERENCES "course_lessons"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "course_accesses" ADD CONSTRAINT "course_accesses_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "customers"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "course_accesses" ADD CONSTRAINT "course_accesses_productId_fkey" FOREIGN KEY ("productId") REFERENCES "products"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "course_accesses" ADD CONSTRAINT "course_accesses_orderId_fkey" FOREIGN KEY ("orderId") REFERENCES "orders"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "lesson_progress" ADD CONSTRAINT "lesson_progress_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "customers"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "lesson_progress" ADD CONSTRAINT "lesson_progress_lessonId_fkey" FOREIGN KEY ("lessonId") REFERENCES "course_lessons"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "certificates" ADD CONSTRAINT "certificates_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "customers"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "certificates" ADD CONSTRAINT "certificates_productId_fkey" FOREIGN KEY ("productId") REFERENCES "products"("id") ON DELETE RESTRICT ON UPDATE CASCADE;


-- Categoria escondida: todos os produtos precisam de uma. Nao aparece nos menus nem nos filtros.
INSERT INTO "categories" ("id", "name", "slug", "active", "isVisible", "showInMenu", "showInMobileMenu", "updatedAt")
VALUES ('digital', 'Cursos e infoprodutos', 'cursos-e-infoprodutos', false, false, false, false, CURRENT_TIMESTAMP)
ON CONFLICT DO NOTHING;

COMMIT;
