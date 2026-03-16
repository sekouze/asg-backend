/*
  Warnings:

  - You are about to drop the column `colorId` on the `Product` table. All the data in the column will be lost.
  - You are about to drop the column `sizeId` on the `Product` table. All the data in the column will be lost.
  - You are about to drop the `Color` table. If the table is not empty, all the data it contains will be lost.
  - You are about to drop the `Size` table. If the table is not empty, all the data it contains will be lost.
  - Added the required column `categoryId` to the `Product` table without a default value. This is not possible if the table is not empty.

*/
-- DropForeignKey
ALTER TABLE `Product` DROP FOREIGN KEY `Product_colorId_fkey`;

-- DropForeignKey
ALTER TABLE `Product` DROP FOREIGN KEY `Product_sizeId_fkey`;

-- DropIndex
DROP INDEX `Product_colorId_fkey` ON `Product`;

-- DropIndex
DROP INDEX `Product_sizeId_fkey` ON `Product`;

-- AlterTable
ALTER TABLE `Product` DROP COLUMN `colorId`,
    DROP COLUMN `sizeId`,
    ADD COLUMN `categoryId` VARCHAR(191) NOT NULL,
    ADD COLUMN `color` VARCHAR(191) NULL,
    ADD COLUMN `size` VARCHAR(191) NULL;

-- DropTable
DROP TABLE `Color`;

-- DropTable
DROP TABLE `Size`;

-- AddForeignKey
ALTER TABLE `Product` ADD CONSTRAINT `Product_categoryId_fkey` FOREIGN KEY (`categoryId`) REFERENCES `Category`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;
