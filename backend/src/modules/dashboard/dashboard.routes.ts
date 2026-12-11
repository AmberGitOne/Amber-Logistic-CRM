import { Router } from "express";
import { prisma } from "@/config/prisma";
import { asyncHandler } from "@/common/async-handler";

export const dashboardRouter = Router();

const WEEKDAY = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

function dayKey(d: Date): string {
  return d.toISOString().slice(0, 10);
}

/** GET /api/dashboard — aggregated KPIs + trend + activity feed for the current org */
dashboardRouter.get(
  "/",
  asyncHandler(async (req, res) => {
    const organizationId = req.session!.organizationId;

    const [quotations, podRecords, detentionCases, carrierAudits, customers, activity] =
      await Promise.all([
        prisma.quotation.findMany({ where: { organizationId } }),
        prisma.podRecord.findMany({ where: { organizationId } }),
        prisma.detentionCase.findMany({ where: { organizationId } }),
        prisma.carrierInvoiceAudit.findMany({ where: { organizationId } }),
        prisma.customer.findMany({ where: { organizationId } }),
        prisma.activityItem.findMany({
          where: { organizationId },
          orderBy: { timestamp: "desc" },
          take: 10,
        }),
      ]);

    const won = quotations.filter((q) => q.status === "WON").length;
    const respondTimes = quotations
      .map((q) => q.respondTimeMinutes)
      .filter((v): v is number => typeof v === "number");
    const avgResponseMinutes = respondTimes.length
      ? Math.round(respondTimes.reduce((a, b) => a + b, 0) / respondTimes.length)
      : 0;

    const cashUnlocked = podRecords
      .filter((p) => p.status === "INVOICED")
      .reduce((sum, p) => sum + p.invoiceAmount, 0);

    const detentionRecovered = detentionCases
      .filter((d) => d.status === "INVOICED" || d.status === "CUSTOMER_APPROVED")
      .reduce((sum, d) => sum + d.extraCharge, 0);

    const overpaymentsPrevented = carrierAudits.reduce((sum, a) => sum + a.difference, 0);

    const criticalAccounts = customers.filter((c) => c.risk === "CRITICAL").length;
    const watchAccounts = customers.filter((c) => c.risk === "WATCH").length;
    const atRiskCustomers = customers.filter(
      (c) => c.risk === "CRITICAL" || c.risk === "AT_RISK"
    );
    const revenueAtRisk = atRiskCustomers.reduce((sum, c) => sum + c.monthlyRevenue, 0);

    const topRiskCustomer = [...atRiskCustomers].sort(
      (a, b) => a.changePercent - b.changePercent
    )[0];

    const byDay = new Map<string, { quotes: number; revenue: number; recovered: number }>();
    const touch = (d: Date) => {
      const key = dayKey(d);
      if (!byDay.has(key)) byDay.set(key, { quotes: 0, revenue: 0, recovered: 0 });
      return byDay.get(key)!;
    };
    for (const q of quotations) {
      const bucket = touch(q.receivedAt);
      bucket.quotes += 1;
      bucket.revenue += q.totalQuote;
    }
    for (const d of detentionCases) {
      if (d.status === "INVOICED" || d.status === "CUSTOMER_APPROVED") {
        touch(d.gateInDate).recovered += d.extraCharge;
      }
    }
    for (const a of carrierAudits) {
      touch(a.receivedAt).recovered += a.difference;
    }

    const trend = [...byDay.entries()]
      .sort(([a], [b]) => a.localeCompare(b))
      .slice(-7)
      .map(([key, v]) => ({
        label: WEEKDAY[new Date(key).getUTCDay()],
        ...v,
      }));

    res.json({
      kpis: {
        avgResponseMinutes,
        cashUnlocked,
        detentionRecovered,
        quotesWon: won,
        overpaymentsPrevented,
      },
      churn: {
        criticalAccounts,
        watchAccounts,
        revenueAtRisk,
        topRiskCustomer: topRiskCustomer
          ? {
              name: topRiskCustomer.name,
              baselineVolume: topRiskCustomer.baselineVolume,
              currentVolume: topRiskCustomer.currentVolume,
              changePercent: topRiskCustomer.changePercent,
              monthlyRevenue: topRiskCustomer.monthlyRevenue,
            }
          : null,
      },
      trend,
      activity,
    });
  })
);
