-- AlterEnum
ALTER TYPE "LeadSource" ADD VALUE 'WHATSAPP';

-- CreateTable
CREATE TABLE "whatsapp_messages" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "waMessageId" TEXT NOT NULL,
    "fromPhone" TEXT NOT NULL,
    "fromName" TEXT,
    "type" TEXT NOT NULL,
    "body" TEXT,
    "mediaId" TEXT,
    "mediaMimeType" TEXT,
    "mediaFilename" TEXT,
    "receivedAt" TIMESTAMP(3) NOT NULL,
    "analyzedAt" TIMESTAMP(3),
    "isEnquiry" BOOLEAN,
    "isQuotationRequest" BOOLEAN,
    "aiResult" JSONB,
    "errorMessage" TEXT,
    "leadId" TEXT,
    "quotationId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "whatsapp_messages_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "whatsapp_messages_waMessageId_key" ON "whatsapp_messages"("waMessageId");

-- CreateIndex
CREATE INDEX "whatsapp_messages_organizationId_fromPhone_receivedAt_idx" ON "whatsapp_messages"("organizationId", "fromPhone", "receivedAt");

-- CreateIndex
CREATE INDEX "whatsapp_messages_organizationId_analyzedAt_idx" ON "whatsapp_messages"("organizationId", "analyzedAt");

-- AddForeignKey
ALTER TABLE "whatsapp_messages" ADD CONSTRAINT "whatsapp_messages_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

