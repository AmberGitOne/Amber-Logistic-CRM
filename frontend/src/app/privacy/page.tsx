import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Privacy Policy | FreightPilot AI-CRM",
  description: "How FreightPilot AI-CRM collects, uses and protects data.",
};

const COMPANY = "Amber Life Sciences";
const CONTACT_EMAIL = "info@amberlife.in";
const LAST_UPDATED = "16 December 2026";

function Section({ id, title, children }: { id?: string; title: string; children: React.ReactNode }) {
  return (
    <section id={id} className="space-y-3 scroll-mt-6">
      <h2 className="text-lg font-semibold text-foreground">{title}</h2>
      <div className="space-y-3 text-sm leading-relaxed text-muted-foreground">{children}</div>
    </section>
  );
}

/** Public privacy policy, linked from the Meta (WhatsApp) and Google (Gmail) app settings. */
export default function PrivacyPolicyPage() {
  return (
    <main className="mx-auto w-full max-w-3xl space-y-8 px-6 py-12">
      <header className="space-y-2">
        <h1 className="text-2xl font-bold text-foreground">Privacy Policy</h1>
        <p className="text-sm text-muted-foreground">
          FreightPilot AI-CRM, provided by {COMPANY} · Last updated {LAST_UPDATED}
        </p>
      </header>

      <Section title="1. Who we are">
        <p>
          FreightPilot AI-CRM (&quot;the CRM&quot;) is customer-relationship software that {COMPANY}{" "}
          (&quot;we&quot;, &quot;us&quot;) provides to logistics and freight-forwarding companies (&quot;our
          clients&quot;). Each client gets its own CRM, and its data is kept separate from other clients.
        </p>
        <p>
          For the business data a client puts into its CRM — including messages from its own customers — the
          client decides how it is used, and we process it on the client&apos;s behalf.
        </p>
      </Section>

      <Section title="2. Data we process">
        <ul className="list-disc space-y-1.5 pl-5">
          <li>
            <strong>CRM users:</strong> name, username, role and login activity of our clients&apos; staff.
          </li>
          <li>
            <strong>Business contacts:</strong> names, company names, email addresses, phone numbers and shipment
            details of our clients&apos; customers and prospects (leads), entered by staff or captured from
            messages.
          </li>
          <li>
            <strong>Email (Gmail):</strong> when a client connects its Gmail account, the CRM reads, sends and
            organises that mailbox&apos;s messages and attachments to show them in the CRM and find enquiries.
          </li>
          <li>
            <strong>WhatsApp:</strong> when a client connects its WhatsApp Business number, the CRM receives
            messages that customers send to that number (text, images, documents and voice notes), and can
            send messages such as shipment updates.
          </li>
          <li>
            <strong>Quotations, shipments, invoices and related records</strong> created in the CRM.
          </li>
        </ul>
      </Section>

      <Section title="3. How we use it">
        <ul className="list-disc space-y-1.5 pl-5">
          <li>To provide the CRM: inbox, leads, quotations, shipment tracking and the other features clients use.</li>
          <li>
            To find enquiries automatically: incoming emails and WhatsApp messages are analysed by an AI service
            to recognise quotation requests, extract shipment details and contact details, add the sender to the
            client&apos;s leads, and draft quotations for the client&apos;s staff to review.
          </li>
          <li>To keep the service secure, fix problems and support our clients.</li>
        </ul>
        <p>
          We do not sell personal data, and we do not use it for advertising. Data from Google and Meta APIs is
          used only to provide these features to the client that connected the account.
        </p>
      </Section>

      <Section title="4. Service providers">
        <p>We use these providers to run the CRM, each only for the purpose stated:</p>
        <ul className="list-disc space-y-1.5 pl-5">
          <li>Google (Gmail API) — connecting a client&apos;s mailbox.</li>
          <li>Meta (WhatsApp Business Platform) — connecting a client&apos;s WhatsApp number.</li>
          <li>Google (Gemini API) — AI analysis of incoming enquiries.</li>
          <li>Supabase — database hosting.</li>
          <li>Render — application hosting.</li>
        </ul>
      </Section>

      <Section title="5. Storage, security and retention">
        <p>
          Data is stored in secured, access-controlled databases and sent over encrypted (HTTPS) connections.
          Access tokens for Gmail and WhatsApp are stored securely and never shown back in full. Only a
          client&apos;s own authorised staff can see that client&apos;s data.
        </p>
        <p>
          We keep data for as long as the client uses the CRM, or until the client or the person concerned
          asks us to delete it. When a client disconnects Gmail or WhatsApp, the CRM stops receiving new
          messages from it.
        </p>
      </Section>

      <Section id="data-deletion" title="6. Your rights and data deletion">
        <p>
          You can ask to see, correct or delete personal data held about you. If you contacted one of our
          clients (for example, by email or WhatsApp), you can ask that company directly, or email us at{" "}
          <a href={`mailto:${CONTACT_EMAIL}`} className="text-primary hover:underline">
            {CONTACT_EMAIL}
          </a>{" "}
          with the subject &quot;Data deletion request&quot;, including your phone number or email address. We
          will confirm and complete the deletion within 30 days.
        </p>
        <p>
          A client can also disconnect Gmail or WhatsApp at any time from Settings → Integrations, and revoke
          the CRM&apos;s access from its Google or Meta account settings.
        </p>
      </Section>

      <Section title="7. Changes and contact">
        <p>
          We may update this policy; the date above shows the latest version. For any privacy question, contact{" "}
          <a href={`mailto:${CONTACT_EMAIL}`} className="text-primary hover:underline">
            {CONTACT_EMAIL}
          </a>
          .
        </p>
      </Section>
    </main>
  );
}
