-- AlterTable
ALTER TABLE "email_threads" ADD COLUMN     "labelIds" TEXT[] DEFAULT ARRAY[]::TEXT[];
