"use client";

import { useEffect, useState } from "react";
import { CheckCircle2, Loader2, MessageCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { IntegrationConfig } from "@/lib/integration-types";

const GRAPH_VERSION = "v21.0";
const SDK_URL = "https://connect.facebook.net/en_US/sdk.js";

interface FacebookSdk {
  init(options: { appId: string; autoLogAppEvents: boolean; xfbml: boolean; version: string }): void;
  login(
    callback: (response: { authResponse?: { code?: string } | null }) => void,
    options: Record<string, unknown>
  ): void;
}

declare global {
  interface Window {
    FB?: FacebookSdk;
    fbAsyncInit?: () => void;
  }
}

let sdkPromise: Promise<FacebookSdk> | null = null;

/** Loads and initializes Facebook's JS SDK once per page. */
function loadFacebookSdk(appId: string): Promise<FacebookSdk> {
  sdkPromise ??= new Promise((resolve, reject) => {
    window.fbAsyncInit = () => {
      window.FB!.init({ appId, autoLogAppEvents: true, xfbml: false, version: GRAPH_VERSION });
      resolve(window.FB!);
    };
    const script = document.createElement("script");
    script.src = SDK_URL;
    script.async = true;
    script.defer = true;
    script.crossOrigin = "anonymous";
    script.onerror = () => {
      sdkPromise = null;
      reject(new Error("Could not load Facebook. Check your connection or ad blocker and try again."));
    };
    document.body.appendChild(script);
  });
  return sdkPromise;
}

interface SignupSession {
  phoneNumberId: string;
  wabaId: string;
}

/**
 * Listens for the account Meta's pop-up reports when signup finishes
 * (Embedded Signup "session info"). Resolves null if the user cancels.
 */
function waitForSignupSession(): { promise: Promise<SignupSession | null>; stop: () => void } {
  let onMessage: (event: MessageEvent) => void = () => {};
  const promise = new Promise<SignupSession | null>((resolve) => {
    onMessage = (event: MessageEvent) => {
      if (!/(^|\.)facebook\.com$/.test(new URL(event.origin).hostname)) return;
      let data: { type?: string; event?: string; data?: { phone_number_id?: string; waba_id?: string } };
      try {
        data = typeof event.data === "string" ? JSON.parse(event.data) : event.data;
      } catch {
        return;
      }
      if (data?.type !== "WA_EMBEDDED_SIGNUP") return;
      if (data.event?.startsWith("FINISH") && data.data?.phone_number_id && data.data.waba_id) {
        resolve({ phoneNumberId: data.data.phone_number_id, wabaId: data.data.waba_id });
      } else if (data.event === "CANCEL" || data.event === "ERROR") {
        resolve(null);
      }
    };
    window.addEventListener("message", onMessage);
  });
  return { promise, stop: () => window.removeEventListener("message", onMessage) };
}

/**
 * "Connect WhatsApp" for Settings → Integrations: opens Meta's Embedded
 * Signup pop-up, where the business logs in with Facebook and picks or
 * adds its number. The CRM's backend finishes the setup.
 */
export function WhatsappConnect({
  integration,
  canEdit,
  onUpdated,
}: {
  integration: IntegrationConfig;
  canEdit: boolean;
  onUpdated: (updated: IntegrationConfig) => void;
}) {
  const signup = integration.embeddedSignup;
  const [busy, setBusy] = useState<"connecting" | "disconnecting" | null>(null);
  const [error, setError] = useState<string | null>(null);

  const number = integration.config.displayPhoneNumber as string | undefined;
  const name = integration.config.verifiedName as string | undefined;
  const connected = integration.enabled && Boolean(integration.config.phoneNumberId);

  // Loaded ahead of the click, since browsers block pop-ups opened after a delay.
  useEffect(() => {
    if (signup && canEdit) loadFacebookSdk(signup.appId).catch(() => {});
  }, [signup, canEdit]);

  async function finish(code: string, session: SignupSession) {
    const res = await fetch("/api/whatsapp/connection", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ code, ...session }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error ?? "Could not connect WhatsApp.");
    onUpdated(data.integration as IntegrationConfig);
  }

  async function handleConnect() {
    if (!signup) return;
    setError(null);
    let FB: FacebookSdk;
    try {
      FB = await loadFacebookSdk(signup.appId);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load Facebook.");
      return;
    }

    setBusy("connecting");
    const session = waitForSignupSession();
    FB.login(
      (response) => {
        const code = response.authResponse?.code;
        if (!code) {
          session.stop();
          setBusy(null);
          return; // closed or cancelled
        }
        // The account details can arrive just after the login callback.
        Promise.race([
          session.promise,
          new Promise<null>((resolve) => setTimeout(() => resolve(null), 10_000)),
        ])
          .then((info) => {
            if (!info) throw new Error("Meta didn't report which number was chosen. Please try again.");
            return finish(code, info);
          })
          .catch((err) => setError(err instanceof Error ? err.message : "Could not connect WhatsApp."))
          .finally(() => {
            session.stop();
            setBusy(null);
          });
      },
      {
        config_id: signup.configId,
        response_type: "code",
        override_default_response_type: true,
        extras: { setup: {}, featureType: "", sessionInfoVersion: "3" },
      }
    );
  }

  async function handleDisconnect() {
    if (!window.confirm("Disconnect WhatsApp? New messages will stop reaching the CRM.")) return;
    setBusy("disconnecting");
    setError(null);
    try {
      const res = await fetch("/api/whatsapp/connection", { method: "DELETE" });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error ?? "Could not disconnect.");
      onUpdated(data.integration as IntegrationConfig);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not disconnect.");
    } finally {
      setBusy(null);
    }
  }

  if (!signup && !connected) return null;

  return (
    <div className="space-y-2 rounded-lg border border-border bg-muted/40 p-4 sm:col-span-2">
      {connected ? (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="flex items-center gap-2 text-sm text-foreground">
            <CheckCircle2 className="h-4 w-4 text-success" />
            Connected{number ? <strong>{number}</strong> : null}
            {name ? <span className="text-muted-foreground">({name})</span> : null}
          </p>
          {canEdit && (
            <Button size="sm" variant="outline" onClick={handleDisconnect} disabled={busy !== null}>
              {busy === "disconnecting" ? <Loader2 className="animate-spin" /> : "Disconnect"}
            </Button>
          )}
        </div>
      ) : (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-sm text-muted-foreground">
            Log in with Facebook and choose your business number — takes about 2 minutes.
          </p>
          {canEdit ? (
            <Button onClick={handleConnect} disabled={busy !== null}>
              {busy === "connecting" ? <Loader2 className="animate-spin" /> : <MessageCircle />}
              Connect WhatsApp
            </Button>
          ) : (
            <p className="text-xs text-muted-foreground">Ask an admin to connect WhatsApp.</p>
          )}
        </div>
      )}
      {error && (
        <p role="alert" className="text-sm text-danger">
          {error}
        </p>
      )}
    </div>
  );
}
