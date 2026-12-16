import express from "express";
import cors from "cors";
import cookieParser from "cookie-parser";
import { env } from "@/config/env";
import { authRouter } from "@/modules/auth/auth.routes";
import { dashboardRouter } from "@/modules/dashboard/dashboard.routes";
import { quotationsRouter } from "@/modules/quotations/quotations.routes";
import { podRouter } from "@/modules/pod/pod.routes";
import { detentionRouter } from "@/modules/detention/detention.routes";
import { invoiceAuditRouter } from "@/modules/invoice-audit/invoice-audit.routes";
import { trackingRouter } from "@/modules/tracking/tracking.routes";
import { customersRouter } from "@/modules/customers/customers.routes";
import { leadsRouter } from "@/modules/leads/leads.routes";
import { settingsRouter } from "@/modules/settings/settings.routes";
import { notificationsRouter } from "@/modules/notifications/notifications.routes";
import { searchRouter } from "@/modules/search/search.routes";
import { integrationsRouter } from "@/modules/integrations/integrations.routes";
import { gmailRouter } from "@/modules/gmail/gmail.routes";
import { rateCardsRouter } from "@/modules/rate-cards/rate-cards.routes";
import { aiQuotationRouter } from "@/modules/ai-quotation/ai-quotation.routes";
import { quotationSettingsRouter } from "@/modules/quotations/quotation-settings.routes";
import { whatsappWebhookRouter } from "@/modules/whatsapp/whatsapp.webhook";
import { whatsappConnectionRouter } from "@/modules/whatsapp/whatsapp.connection";
import { requireAuth } from "@/middleware/auth";
import { notFoundHandler, errorHandler } from "@/middleware/error-handler";

export const app = express();

app.use(
  cors({
    origin: env.frontendOrigin,
    credentials: true,
  })
);
// Default express.json() limit is ~100 KB, too small for base64 logo/signature
// images (max ~500 KB and ~300 KB of image data, which become ~1.3x larger).
app.use(
  express.json({
    limit: "2mb",
    // WhatsApp webhooks are signed over the exact bytes Meta sent.
    verify: (req, _res, buf) => {
      const request = req as express.Request;
      if (request.originalUrl?.startsWith("/api/whatsapp/")) request.rawBody = buf;
    },
  })
);
app.use(cookieParser());

app.get("/api/health", (_req, res) => {
  res.json({ status: "ok", service: "logistics-ai-crm-backend" });
});

// Public: login/logout/me (me requires a valid session itself)
app.use("/api/auth", authRouter);
// Public: Meta's WhatsApp webhook (checked by signature instead of login)
app.use("/api/whatsapp", whatsappWebhookRouter);

// Protected: everything else requires a valid session cookie
app.use("/api/dashboard", requireAuth, dashboardRouter);
app.use("/api/quotations", requireAuth, quotationsRouter);
app.use("/api/pod", requireAuth, podRouter);
app.use("/api/detention", requireAuth, detentionRouter);
app.use("/api/invoice-audit", requireAuth, invoiceAuditRouter);
app.use("/api/tracking", requireAuth, trackingRouter);
app.use("/api/customers", requireAuth, customersRouter);
app.use("/api/leads", requireAuth, leadsRouter);
app.use("/api/settings", requireAuth, settingsRouter);
app.use("/api/notifications", requireAuth, notificationsRouter);
app.use("/api/search", requireAuth, searchRouter);
app.use("/api/integrations", requireAuth, integrationsRouter);
app.use("/api/rate-cards", requireAuth, rateCardsRouter);
app.use("/api/ai-quotation", requireAuth, aiQuotationRouter);
app.use("/api/quotation-settings", requireAuth, quotationSettingsRouter);
app.use("/api/whatsapp/connection", requireAuth, whatsappConnectionRouter);
// gmailRouter applies requireAuth itself to all routes EXCEPT the OAuth
// callback (which Google redirects the browser to directly, with no
// Authorization header available).
app.use("/api/gmail", gmailRouter);

app.use(notFoundHandler);
app.use(errorHandler);
