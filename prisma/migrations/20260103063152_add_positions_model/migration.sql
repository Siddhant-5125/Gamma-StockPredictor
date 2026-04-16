-- CreateTable
CREATE TABLE "Positions" (
    "id" TEXT NOT NULL,
    "modelId" TEXT NOT NULL,
    "symbol" TEXT NOT NULL,
    "quantity" INTEGER NOT NULL,
    "averagePrice" DOUBLE PRECISION NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Positions_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "Positions_modelId_idx" ON "Positions"("modelId");

-- CreateIndex
CREATE UNIQUE INDEX "Positions_modelId_symbol_key" ON "Positions"("modelId", "symbol");

-- AddForeignKey
ALTER TABLE "Positions" ADD CONSTRAINT "Positions_modelId_fkey" FOREIGN KEY ("modelId") REFERENCES "Models"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
