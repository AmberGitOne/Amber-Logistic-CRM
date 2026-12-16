import "dotenv/config";

function required(name: string): string {
  const value = process.env[name];
  if (!value) {
    throw new Error(`Missing required environment variable: ${name}`);
  }
  return value;
}

export const env = {
  nodeEnv: process.env.NODE_ENV ?? "development",
  port: Number(process.env.PORT ?? 4000),
  frontendOrigin: process.env.FRONTEND_ORIGIN ?? "http://localhost:3000",
  databaseUrl: required("DATABASE_URL"),
  jwtSecret: required("JWT_SECRET"),
  jwtExpiresIn: process.env.JWT_EXPIRES_IN ?? "12h",
  cookieName: process.env.COOKIE_NAME ?? "freightpilot_session",

  // --- Gmail OAuth2 (Email Inbox module) ---
  // Optional at boot: the /api/gmail routes return a clear "not configured"
  // error until these are set, rather than crashing the whole server.
  googleClientId: process.env.GOOGLE_CLIENT_ID ?? "",
  googleClientSecret: process.env.GOOGLE_CLIENT_SECRET ?? "",
  googleRedirectUri:
    process.env.GOOGLE_REDIRECT_URI ?? "http://localhost:4000/api/gmail/oauth/callback",
  /** Minutes between background mailbox checks; 0 turns them off. */
  gmailPollMinutes: Number(process.env.GMAIL_POLL_MINUTES || 2),
  /**
   * Public address of this backend, shown in Settings as the WhatsApp
   * webhook URL. Render provides RENDER_EXTERNAL_URL automatically.
   */
  publicApiUrl: (
    process.env.PUBLIC_API_URL ??
    process.env.RENDER_EXTERNAL_URL ??
    `http://localhost:${process.env.PORT ?? 4000}`
  ).replace(/\/+$/, ""),
  // --- Meta app behind the "Connect WhatsApp" button (Embedded Signup) ---
  // The same three values work for every CRM deployment.
  metaAppId: process.env.META_APP_ID ?? "",
  metaAppSecret: process.env.META_APP_SECRET ?? "",
  metaWhatsappConfigId: process.env.META_WHATSAPP_CONFIG_ID ?? "",
  get isWhatsappSignupConfigured() {
    return Boolean(this.metaAppId && this.metaAppSecret && this.metaWhatsappConfigId);
  },
  get isGmailConfigured() {
    return Boolean(this.googleClientId && this.googleClientSecret);
  },

  // --- Gemini AI (Email -> Quotation pipeline) ---
  // Optional: the pipeline silently no-ops (threads stay PENDING) until
  // this is set, rather than crashing the whole server.
  //
  // Default model is the "flash-lite" variant: same native PDF/image
  // multimodal reading as the full flash models, but a much higher free-tier
  // daily quota (500 req/day vs. 20 req/day on gemini-3.8-flash), so the
  // quota-exhaustion bug class is far less likely to recur in fresh setups.
  geminiApiKey: process.env.GEMINI_API_KEY ?? "",
  geminiModel: process.env.GEMINI_MODEL ?? "gemini-3.5-flash-lite",
  get isGeminiConfigured() {
    return Boolean(this.geminiApiKey);
  },
};
