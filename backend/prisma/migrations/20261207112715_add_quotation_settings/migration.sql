-- CreateTable
CREATE TABLE "quotation_settings" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "logoDataUrl" TEXT,
    "tagline" TEXT,
    "addressLines" TEXT,
    "phone" TEXT,
    "email" TEXT,
    "website" TEXT,
    "quotePrefix" TEXT NOT NULL DEFAULT 'Q',
    "validityDays" INTEGER NOT NULL DEFAULT 15,
    "gstPercent" INTEGER NOT NULL DEFAULT 0,
    "taxLabel" TEXT NOT NULL DEFAULT 'GST',
    "signatoryName" TEXT,
    "signatoryTitle" TEXT,
    "accentColor" TEXT NOT NULL DEFAULT '#E8772E',
    "bankDetails" TEXT,
    "termsText" TEXT,
    "notesText" TEXT,
    "footerText" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "quotation_settings_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "quotation_settings_organizationId_key" ON "quotation_settings"("organizationId");

-- AddForeignKey
ALTER TABLE "quotation_settings" ADD CONSTRAINT "quotation_settings_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE;
