-- AlterTable
ALTER TABLE "organizations" ADD COLUMN     "churnAlertThresholdPercent" INTEGER DEFAULT 20,
ADD COLUMN     "defaultMarginPercent" INTEGER DEFAULT 12,
ADD COLUMN     "detentionAlertHours" INTEGER DEFAULT 24,
ADD COLUMN     "gstin" TEXT,
ADD COLUMN     "primaryPort" TEXT;
