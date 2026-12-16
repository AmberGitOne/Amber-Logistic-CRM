import { getGeminiClient, GEMINI_MODEL } from "@/modules/ai-quotation/gemini.client";

/** One inline attachment handed to Gemini for multimodal reading (PDF/image/etc.). */
export interface GeminiAttachmentInput {
  filename: string;
  mimeType: string;
  /** Base64-encoded bytes. */
  data: string;
}

export interface ExtractedQuotationRequirements {
  isQuotationRequest: boolean;
  /** Broader than isQuotationRequest: any prospective-business enquiry. */
  isSalesEnquiry: boolean;
  classificationConfidence: number; // 0-100
  classificationReason: string;

  contactName: string | null;
  contactCompany: string | null;
  contactPhone: string | null;
  contactEmail: string | null;

  origin: string | null;
  destination: string | null;
  containers: number | null;
  containerType: "FT20" | "FT40" | "FT40_HC" | null;
  mode: "SEA" | "AIR" | "ROAD" | null;
  cargo: string | null;
  weight: string | null;
  incoterms: string | null;
  targetShipmentDate: string | null; // ISO date, or null
  specialRequirements: string | null;
  extractionConfidence: number; // 0-100
}

// Gemini's structured-output JSON schema for the classify+extract call —
// one round trip does both jobs since the model needs to read the whole
// email anyway, and splitting into two calls would double latency/cost for
// no accuracy benefit.
const RESPONSE_SCHEMA = {
  type: "object",
  properties: {
    isQuotationRequest: {
      type: "boolean",
      description:
        "True only if the customer is asking for a freight/shipping rate quote or price for moving cargo. False for invoices, payment reminders, tracking/status updates, detention/demurrage notices, general correspondence, spam, etc.",
    },
    isSalesEnquiry: {
      type: "boolean",
      description:
        "True if the sender is a potential or existing customer asking about buying our logistics services — any quotation request, or a general enquiry about services, routes, availability or pricing. False for vendors selling to us, newsletters, marketing, automated notifications, invoices, tracking of existing shipments, complaints, etc.",
    },
    classificationConfidence: { type: "integer", description: "0-100" },
    classificationReason: {
      type: "string",
      description: "One short sentence explaining the classification decision.",
    },
    contactName: { type: ["string", "null"], description: "The sender's full name, e.g. from their signature, or null." },
    contactCompany: { type: ["string", "null"], description: "The sender's company, or null if not stated." },
    contactPhone: {
      type: ["string", "null"],
      description:
        "The sender's own phone/mobile/WhatsApp number exactly as written (prefer mobile if several), including country code if given. Null if not stated. Never use a number belonging to the recipient or found only in quoted earlier messages from someone else.",
    },
    contactEmail: {
      type: ["string", "null"],
      description:
        "An email address the customer gives for themselves in the message text, or null. For emails, null unless it differs from the From address.",
    },
    origin: { type: ["string", "null"], description: "Origin port/city, or null if not stated/not applicable." },
    destination: { type: ["string", "null"], description: "Destination port/city, or null if not stated." },
    containers: { type: ["integer", "null"], description: "Number of containers/shipments requested, or null." },
    containerType: {
      type: ["string", "null"],
      enum: ["FT20", "FT40", "FT40_HC", null],
      description:
        "FT20 for 20ft standard, FT40 for 40ft standard, FT40_HC for 40ft high-cube. Null if not applicable/not stated.",
    },
    mode: {
      type: ["string", "null"],
      enum: ["SEA", "AIR", "ROAD", null],
      description: "Shipping mode. Infer SEA by default for container freight if not explicitly stated.",
    },
    cargo: { type: ["string", "null"], description: "Short description of the cargo/commodity." },
    weight: { type: ["string", "null"], description: "Cargo weight/volume as stated, e.g. '12000 kg' or '28 CBM'." },
    incoterms: { type: ["string", "null"], description: "e.g. FOB, CIF, EXW, DAP, if mentioned." },
    targetShipmentDate: {
      type: ["string", "null"],
      description: "ISO 8601 date (YYYY-MM-DD) the customer wants to ship by, or null if not mentioned.",
    },
    specialRequirements: {
      type: ["string", "null"],
      description: "Temperature control, hazmat, fragile, insurance, or other special handling notes, or null.",
    },
    extractionConfidence: {
      type: "integer",
      description:
        "0-100, how confident the extraction of shipment details is (irrelevant/0 if not a quotation request).",
    },
  },
  required: [
    "isQuotationRequest",
    "isSalesEnquiry",
    "classificationConfidence",
    "classificationReason",
    "contactName",
    "contactCompany",
    "contactPhone",
    "contactEmail",
    "origin",
    "destination",
    "containers",
    "containerType",
    "mode",
    "cargo",
    "weight",
    "incoterms",
    "targetShipmentDate",
    "specialRequirements",
    "extractionConfidence",
  ],
} as const;

const SYSTEM_PROMPT = `You are an AI assistant for a freight forwarding / logistics company's inbox, which receives both emails and WhatsApp chats.
For every incoming email or WhatsApp conversation, you do two things in one pass:

1. CLASSIFY: Decide whether the sender is requesting a freight/shipping quotation (asking "what's your rate", "please quote", "send me a price for shipping X containers from A to B", etc.). Emails about invoices, payments, container tracking, detention/demurrage, POD, complaints, or general chit-chat are NOT quotation requests. Separately decide whether it is a sales enquiry: every quotation request is one, and so is a customer's general question about our services, routes or pricing, even without a specific quote request.

2. EXTRACT (only meaningful if it IS a quotation request or sales enquiry): Pull out the sender's contact details (name, company, phone number — often in the signature) and the shipment requirements — origin, destination, container count/type or cargo weight, mode of transport, cargo description, incoterms, target ship date, and any special handling requirements. Read any attached documents (rate request forms, packing lists, cargo manifests, etc.) as part of this — attachments often contain the actual shipment specs referenced only briefly in the email body.

For a WhatsApp conversation you get the customer's recent messages, oldest first. Judge the conversation as a whole (details are often spread over several short messages), giving most weight to the newest messages. Attachments may include images, PDFs and voice notes — listen to voice notes too. On WhatsApp the sender's phone number is given separately, so contactPhone is only needed if they share a different number.

Be conservative: if information isn't stated or reasonably inferable, use null rather than guessing. Respond ONLY with the JSON object matching the provided schema.`;

/**
 * Sends an email's subject + body (+ any attachments, read natively by
 * Gemini's multimodal input) to Gemini and gets back a structured
 * classification + requirement extraction in a single call.
 *
 * Returns null if Gemini isn't configured (no API key) so callers can
 * leave the AiQuotationRequest row in PENDING rather than crashing sync.
 */
export async function classifyAndExtract(params: {
  channel: "email" | "whatsapp";
  /** Email subject; not used for WhatsApp. */
  subject?: string;
  /** Email body, or the WhatsApp conversation transcript. */
  bodyText: string;
  /** Sender's email address, or "Name (+phone)" for WhatsApp. */
  from: string;
  attachments?: GeminiAttachmentInput[];
}): Promise<ExtractedQuotationRequirements | null> {
  const ai = getGeminiClient();
  if (!ai) return null;

  const parts: Array<{ text: string } | { inlineData: { data: string; mimeType: string } }> = [
    {
      text:
        params.channel === "whatsapp"
          ? [
              "Channel: WhatsApp",
              `From: ${params.from}`,
              "",
              "Conversation (oldest first):",
              params.bodyText || "(no text)",
            ].join("\n")
          : [
              "Channel: Email",
              `From: ${params.from}`,
              `Subject: ${params.subject ?? ""}`,
              "",
              "Body:",
              params.bodyText || "(empty body)",
            ].join("\n"),
    },
  ];

  // Only forward types Gemini can actually read natively (documents, images,
  // voice notes) — skip anything else (e.g. .zip, .exe) rather than sending
  // unusable bytes.
  const READABLE_MIME_PREFIXES = ["application/pdf", "image/", "text/", "audio/"];
  for (const att of params.attachments ?? []) {
    if (!READABLE_MIME_PREFIXES.some((p) => att.mimeType.startsWith(p))) continue;
    parts.push({ inlineData: { data: att.data, mimeType: att.mimeType } });
  }

  let response;
  try {
    response = await ai.models.generateContent({
      model: GEMINI_MODEL,
      contents: [{ role: "user", parts }],
      config: {
        systemInstruction: SYSTEM_PROMPT,
        responseMimeType: "application/json",
        responseSchema: RESPONSE_SCHEMA as never,
        temperature: 0.1,
      },
    });
  } catch (err) {
    throw new Error(friendlyGeminiError(err));
  }

  const text = response.text;
  if (!text) throw new Error("Gemini returned an empty response");

  return JSON.parse(text) as ExtractedQuotationRequirements;
}

/**
 * Gemini's SDK throws errors whose message is often a raw JSON blob from
 * the API (status code + nested `error.message`/`retryDelay` fields) —
 * fine for logs, but unreadable when surfaced directly in the inbox UI.
 * This extracts a short, human sentence for the common cases (quota
 * exhausted being the most frequent on the free tier) and falls back to
 * the raw message otherwise.
 */
function friendlyGeminiError(err: unknown): string {
  const raw = err instanceof Error ? err.message : String(err);

  let parsed: { error?: { code?: number; message?: string; status?: string } } | null = null;
  try {
    // The SDK sometimes prefixes the JSON with "got status: 429 ..." —
    // isolate the {...} payload before parsing.
    const jsonStart = raw.indexOf("{");
    parsed = jsonStart >= 0 ? JSON.parse(raw.slice(jsonStart)) : null;
  } catch {
    parsed = null;
  }

  const code = parsed?.error?.code;
  const status = parsed?.error?.status;

  if (code === 429 || status === "RESOURCE_EXHAUSTED") {
    const retryText = raw.match(/retry in [^."]+/i)?.[0];
    return `Gemini's free-tier daily quota has been used up for today${
      retryText ? ` — ${retryText}` : ""
    }. Either wait for the quota to reset, or upgrade the Gemini API plan. This thread will stay in "Analysis failed" until you click Re-analyze after the quota resets.`;
  }

  if (code === 503 || status === "UNAVAILABLE") {
    return "Gemini's servers are temporarily overloaded — please click Re-analyze in a minute.";
  }

  return parsed?.error?.message ?? raw;
}
