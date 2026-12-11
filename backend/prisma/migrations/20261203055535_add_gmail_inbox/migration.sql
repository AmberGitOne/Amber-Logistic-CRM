-- CreateEnum
CREATE TYPE "EmailTag" AS ENUM ('NEW', 'UNANSWERED');

-- CreateEnum
CREATE TYPE "EmailStatus" AS ENUM ('OPEN', 'ANSWERED', 'QUOTATION_SENT', 'FOLLOW_UP');

-- CreateTable
CREATE TABLE "gmail_accounts" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "emailAddress" TEXT NOT NULL,
    "accessToken" TEXT NOT NULL,
    "refreshToken" TEXT NOT NULL,
    "tokenExpiry" TIMESTAMP(3) NOT NULL,
    "lastHistoryId" TEXT,
    "connectedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "connectedBy" TEXT,

    CONSTRAINT "gmail_accounts_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "email_threads" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "customerId" TEXT,
    "gmailThreadId" TEXT NOT NULL,
    "subject" TEXT NOT NULL,
    "fromName" TEXT,
    "fromEmail" TEXT NOT NULL,
    "snippet" TEXT NOT NULL,
    "lastMessageAt" TIMESTAMP(3) NOT NULL,
    "tag" "EmailTag" NOT NULL DEFAULT 'NEW',
    "status" "EmailStatus" NOT NULL DEFAULT 'OPEN',
    "remark" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "email_threads_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "gmail_accounts_organizationId_key" ON "gmail_accounts"("organizationId");

-- CreateIndex
CREATE UNIQUE INDEX "email_threads_gmailThreadId_key" ON "email_threads"("gmailThreadId");

-- CreateIndex
CREATE INDEX "email_threads_organizationId_lastMessageAt_idx" ON "email_threads"("organizationId", "lastMessageAt");

-- AddForeignKey
ALTER TABLE "gmail_accounts" ADD CONSTRAINT "gmail_accounts_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "email_threads" ADD CONSTRAINT "email_threads_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "email_threads" ADD CONSTRAINT "email_threads_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "customers"("id") ON DELETE SET NULL ON UPDATE CASCADE;
