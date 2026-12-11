-- CreateEnum
CREATE TYPE "UserRole" AS ENUM ('ADMIN', 'SALES', 'OPERATIONS', 'ACCOUNTS');

-- CreateEnum
CREATE TYPE "QuotationStatus" AS ENUM ('AI_DRAFTING', 'PENDING_APPROVAL', 'SENT', 'WON', 'LOST');

-- CreateEnum
CREATE TYPE "Channel" AS ENUM ('EMAIL', 'WHATSAPP');

-- CreateEnum
CREATE TYPE "ContainerType" AS ENUM ('FT20', 'FT40', 'FT40_HC');

-- CreateEnum
CREATE TYPE "ShipmentMode" AS ENUM ('SEA', 'AIR', 'ROAD');

-- CreateEnum
CREATE TYPE "ShipmentMilestone" AS ENUM ('BOOKED', 'PICKED_UP', 'CUSTOMS_CLEARED', 'VESSEL_DEPARTED', 'IN_TRANSIT', 'ARRIVED_PORT', 'DELIVERED');

-- CreateEnum
CREATE TYPE "PodStatus" AS ENUM ('AWAITING_PHOTO', 'PROCESSING_OCR', 'NEEDS_RETAKE', 'VERIFIED', 'INVOICED');

-- CreateEnum
CREATE TYPE "DetentionStatus" AS ENUM ('WITHIN_FREE_TIME', 'ALERT_SENT', 'CHARGE_LOGGED', 'CUSTOMER_APPROVED', 'INVOICED', 'DISPUTED');

-- CreateEnum
CREATE TYPE "AuditFlag" AS ENUM ('HANDLING', 'DETENTION', 'PORT_FEE', 'FX', 'NONE');

-- CreateEnum
CREATE TYPE "AuditStatus" AS ENUM ('PENDING_REVIEW', 'APPROVED', 'DISPUTED');

-- CreateEnum
CREATE TYPE "ChurnRisk" AS ENUM ('HEALTHY', 'WATCH', 'AT_RISK', 'CRITICAL');

-- CreateEnum
CREATE TYPE "CustomerTier" AS ENUM ('ENTERPRISE', 'MID_MARKET', 'SMB');

-- CreateEnum
CREATE TYPE "ActivityType" AS ENUM ('QUOTATION', 'POD', 'DETENTION', 'AUDIT', 'TRACKING', 'CHURN');

-- CreateTable
CREATE TABLE "organizations" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "organizations_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "users" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "username" TEXT NOT NULL,
    "passwordHash" TEXT NOT NULL,
    "fullName" TEXT NOT NULL,
    "role" "UserRole" NOT NULL DEFAULT 'ADMIN',
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "users_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "customers" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "tier" "CustomerTier" NOT NULL DEFAULT 'MID_MARKET',
    "accountOwner" TEXT NOT NULL,
    "baselineVolume" INTEGER NOT NULL,
    "currentVolume" INTEGER NOT NULL,
    "changePercent" INTEGER NOT NULL,
    "risk" "ChurnRisk" NOT NULL DEFAULT 'HEALTHY',
    "lastContact" TIMESTAMP(3) NOT NULL,
    "monthlyRevenue" INTEGER NOT NULL,
    "openComplaints" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "customers_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "weekly_volumes" (
    "id" TEXT NOT NULL,
    "customerId" TEXT NOT NULL,
    "week" TEXT NOT NULL,
    "shipments" INTEGER NOT NULL,

    CONSTRAINT "weekly_volumes_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "quotations" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "customerId" TEXT,
    "enquiryRef" TEXT NOT NULL,
    "customerName" TEXT NOT NULL,
    "channel" "Channel" NOT NULL,
    "origin" TEXT NOT NULL,
    "destination" TEXT NOT NULL,
    "containers" INTEGER NOT NULL,
    "containerType" "ContainerType" NOT NULL,
    "cargo" TEXT NOT NULL,
    "receivedAt" TIMESTAMP(3) NOT NULL,
    "status" "QuotationStatus" NOT NULL DEFAULT 'AI_DRAFTING',
    "aiConfidence" INTEGER NOT NULL,
    "baseRate" INTEGER NOT NULL,
    "fuelSurcharge" INTEGER NOT NULL,
    "portCharges" INTEGER NOT NULL,
    "margin" INTEGER NOT NULL,
    "totalQuote" INTEGER NOT NULL,
    "respondTimeMinutes" INTEGER,
    "competitorBeatUs" BOOLEAN NOT NULL DEFAULT false,
    "salesRep" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "quotations_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "shipments" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "customerId" TEXT,
    "reference" TEXT NOT NULL,
    "customerName" TEXT NOT NULL,
    "origin" TEXT NOT NULL,
    "destination" TEXT NOT NULL,
    "containers" INTEGER NOT NULL,
    "containerType" "ContainerType" NOT NULL,
    "mode" "ShipmentMode" NOT NULL DEFAULT 'SEA',
    "currentMilestone" "ShipmentMilestone" NOT NULL DEFAULT 'BOOKED',
    "eta" TIMESTAMP(3) NOT NULL,
    "hasException" BOOLEAN NOT NULL DEFAULT false,
    "exceptionNote" TEXT,
    "value" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "shipments_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "milestone_events" (
    "id" TEXT NOT NULL,
    "shipmentId" TEXT NOT NULL,
    "milestone" "ShipmentMilestone" NOT NULL,
    "label" TEXT NOT NULL,
    "timestamp" TIMESTAMP(3),
    "completed" BOOLEAN NOT NULL DEFAULT false,
    "exception" TEXT,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "milestone_events_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "pod_records" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "customerId" TEXT,
    "shipmentRef" TEXT NOT NULL,
    "customerName" TEXT NOT NULL,
    "driver" TEXT NOT NULL,
    "route" TEXT NOT NULL,
    "deliveredAt" TIMESTAMP(3) NOT NULL,
    "status" "PodStatus" NOT NULL DEFAULT 'AWAITING_PHOTO',
    "ocrConfidence" INTEGER NOT NULL DEFAULT 0,
    "signaturePresent" BOOLEAN NOT NULL DEFAULT false,
    "stampPresent" BOOLEAN NOT NULL DEFAULT false,
    "invoiceAmount" INTEGER NOT NULL,
    "daysToInvoice" INTEGER NOT NULL DEFAULT 0,
    "photoUrl" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "pod_records_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "detention_cases" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "customerId" TEXT,
    "containerNo" TEXT NOT NULL,
    "customerName" TEXT NOT NULL,
    "port" TEXT NOT NULL,
    "shippingLine" TEXT NOT NULL,
    "gateInDate" TIMESTAMP(3) NOT NULL,
    "freeDays" INTEGER NOT NULL,
    "freeTimeExpiresAt" TIMESTAMP(3) NOT NULL,
    "daysUsed" INTEGER NOT NULL,
    "dailyRate" INTEGER NOT NULL,
    "extraCharge" INTEGER NOT NULL,
    "status" "DetentionStatus" NOT NULL DEFAULT 'WITHIN_FREE_TIME',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "detention_cases_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "carrier_invoice_audits" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "customerId" TEXT,
    "carrier" TEXT NOT NULL,
    "bookingRef" TEXT NOT NULL,
    "customerName" TEXT NOT NULL,
    "quotedAmount" INTEGER NOT NULL,
    "invoicedAmount" INTEGER NOT NULL,
    "difference" INTEGER NOT NULL,
    "flags" "AuditFlag"[],
    "status" "AuditStatus" NOT NULL DEFAULT 'PENDING_REVIEW',
    "receivedAt" TIMESTAMP(3) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "carrier_invoice_audits_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "activity_items" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "type" "ActivityType" NOT NULL,
    "message" TEXT NOT NULL,
    "actor" TEXT,
    "timestamp" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "activity_items_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "users_username_key" ON "users"("username");

-- CreateIndex
CREATE UNIQUE INDEX "quotations_enquiryRef_key" ON "quotations"("enquiryRef");

-- CreateIndex
CREATE UNIQUE INDEX "shipments_reference_key" ON "shipments"("reference");

-- AddForeignKey
ALTER TABLE "users" ADD CONSTRAINT "users_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "customers" ADD CONSTRAINT "customers_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "weekly_volumes" ADD CONSTRAINT "weekly_volumes_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "customers"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "quotations" ADD CONSTRAINT "quotations_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "quotations" ADD CONSTRAINT "quotations_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "customers"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "shipments" ADD CONSTRAINT "shipments_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "shipments" ADD CONSTRAINT "shipments_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "customers"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "milestone_events" ADD CONSTRAINT "milestone_events_shipmentId_fkey" FOREIGN KEY ("shipmentId") REFERENCES "shipments"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pod_records" ADD CONSTRAINT "pod_records_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pod_records" ADD CONSTRAINT "pod_records_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "customers"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "detention_cases" ADD CONSTRAINT "detention_cases_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "detention_cases" ADD CONSTRAINT "detention_cases_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "customers"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "carrier_invoice_audits" ADD CONSTRAINT "carrier_invoice_audits_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "carrier_invoice_audits" ADD CONSTRAINT "carrier_invoice_audits_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "customers"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "activity_items" ADD CONSTRAINT "activity_items_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE;
