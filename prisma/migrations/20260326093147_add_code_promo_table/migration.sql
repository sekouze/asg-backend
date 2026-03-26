-- AlterTable
ALTER TABLE `Order` ADD COLUMN `codePromoId` VARCHAR(191) NULL;

-- CreateTable
CREATE TABLE `CodePromo` (
    `id` VARCHAR(191) NOT NULL,
    `code` VARCHAR(191) NOT NULL,
    `discount` INTEGER NOT NULL,
    `minimumOrderAmount` DOUBLE NULL,
    `expiresAt` DATETIME(3) NOT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `userId` VARCHAR(191) NULL,

    UNIQUE INDEX `CodePromo_code_key`(`code`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `CodePromo` ADD CONSTRAINT `CodePromo_userId_fkey` FOREIGN KEY (`userId`) REFERENCES `User`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `Order` ADD CONSTRAINT `Order_codePromoId_fkey` FOREIGN KEY (`codePromoId`) REFERENCES `CodePromo`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;
