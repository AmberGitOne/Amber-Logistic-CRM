-- CreateEnum
CREATE TYPE "AiQuotationStatus" AS ENUM ('PENDING', 'NOT_A_QUOTATION', 'EXTRACTED', 'QUOTED', 'NEEDS_RATE_CARD', 'FAILED');

-- CreateTable
CREATE TABLE "rate_cards" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "origin" TEXT NOT NULL,
    "destination" TEXT NOT NULL,
    "mode" "ShipmentMode" NOT NULL DEFAULT 'SEA',
    "containerType" "ContainerType",
    "carrier" TEXT,
    "baseRate" INTEGER NOT NULL,
    "fuelSurchargePercent" INTEGER NOT NULL DEFAULT 10,
    "portCharges" INTEGER NOT NULL DEFAULT 0,
    "marginPercent" INTEGER NOT NULL DEFAULT 12,
    "currency" TEXT NOT NULL DEFAULT 'INR',
    "minUnits" INTEGER,
    "maxUnits" INTEGER,
    "transitDays" INTEGER,
    "validFrom" TIMESTAMP(3),
    "validTo" TIMESTAMP(3),
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "notes" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "rate_cards_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ai_quotation_requests" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "emailThreadId" TEXT NOT NULL,
    "status" "AiQuotationStatus" NOT NULL DEFAULT 'PENDING',
    "isQuotationRequest" BOOLEAN,
    "classificationConfidence" INTEGER,
    "classificationReason" TEXT,
    "extractedOrigin" TEXT,
    "extractedDestination" TEXT,
    "extractedContainers" INTEGER,
    "extractedContainerType" "ContainerType",
    "extractedMode" "ShipmentMode",
    "extractedCargo" TEXT,
    "extractedWeight" TEXT,
    "extractedIncoterms" TEXT,
    "extractedTargetShipmentDate" TIMESTAMP(3),
    "extractedSpecialRequirements" TEXT,
    "extractionConfidence" INTEGER,
    "rawAiResponse" JSONB,
    "attachmentsAnalyzed" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "matchedRateCardId" TEXT,
    "quotedBaseRate" INTEGER,
    "quotedFuelSurcharge" INTEGER,
    "quotedPortCharges" INTEGER,
    "quotedMargin" INTEGER,
    "quotedTotal" INTEGER,
    "pricingNote" TEXT,
    "quotationId" TEXT,
    "errorMessage" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ai_quotation_requests_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "rate_cards_organizationId_origin_destination_mode_idx" ON "rate_cards"("organizationId", "origin", "destination", "mode");

-- CreateIndex
CREATE UNIQUE INDEX "ai_quotation_requests_emailThreadId_key" ON "ai_quotation_requests"("emailThreadId");

-- CreateIndex
CREATE UNIQUE INDEX "ai_quotation_requests_quotationId_key" ON "ai_quotation_requests"("quotationId");

-- CreateIndex
CREATE INDEX "ai_quotation_requests_organizationId_status_idx" ON "ai_quotation_requests"("organizationId", "status");

-- AddForeignKey
ALTER TABLE "rate_cards" ADD CONSTRAINT "rate_cards_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ai_quotation_requests" ADD CONSTRAINT "ai_quotation_requests_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ai_quotation_requests" ADD CONSTRAINT "ai_quotation_requests_emailThreadId_fkey" FOREIGN KEY ("emailThreadId") REFERENCES "email_threads"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ai_quotation_requests" ADD CONSTRAINT "ai_quotation_requests_matchedRateCardId_fkey" FOREIGN KEY ("matchedRateCardId") REFERENCES "rate_cards"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ai_quotation_requests" ADD CONSTRAINT "ai_quotation_requests_quotationId_fkey" FOREIGN KEY ("quotationId") REFERENCES "quotations"("id") ON DELETE SET NULL ON UPDATE CASCADE;
