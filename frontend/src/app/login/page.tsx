import type { Metadata } from "next";
import { Suspense } from "react";
import { LoginForm } from "@/components/auth/login-form";
import { BrandPanel } from "@/components/auth/brand-panel";

export const metadata: Metadata = {
  title: "Sign in | FreightPilot AI-CRM",
};

export default function LoginPage() {
  return (
    <div className="flex min-h-screen w-full bg-background">
      <BrandPanel />
      <div className="flex w-full flex-1 items-center justify-center px-6 py-12 lg:w-[480px] lg:flex-none lg:px-10">
        <Suspense fallback={null}>
          <LoginForm />
        </Suspense>
      </div>
    </div>
  );
}
