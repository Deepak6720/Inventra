-- AlterTable
ALTER TABLE "InventoryItem" ADD COLUMN     "nivItemId" INTEGER;

-- CreateTable
CREATE TABLE "NivItem" (
    "id" SERIAL NOT NULL,
    "nivNumber" TEXT NOT NULL,
    "itemName" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "NivItem_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "NivItem_nivNumber_itemName_key" ON "NivItem"("nivNumber", "itemName");

-- AddForeignKey
ALTER TABLE "InventoryItem" ADD CONSTRAINT "InventoryItem_nivItemId_fkey" FOREIGN KEY ("nivItemId") REFERENCES "NivItem"("id") ON DELETE SET NULL ON UPDATE CASCADE;
