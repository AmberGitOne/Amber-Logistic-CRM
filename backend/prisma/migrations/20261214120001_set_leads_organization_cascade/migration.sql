-- DropForeignKey
ALTER TABLE "leads" DROP CONSTRAINT "leads_organizationId_fkey";

-- AddForeignKey
ALTER TABLE "leads" ADD CONSTRAINT "leads_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE;
