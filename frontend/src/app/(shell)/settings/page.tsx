import { SettingsSections } from "@/components/settings/settings-sections";
import { getCurrentUser } from "@/lib/session";
import { getSettings } from "@/lib/api/settings";
import { getIntegrations } from "@/lib/api/integrations";
import { getRateCards } from "@/lib/api/rate-cards";
import { getQuotationTemplate } from "@/lib/api/quotation-settings";

export default async function SettingsPage() {
  const [user, settingsResult, integrationsResult, rateCardsResult, templateResult] = await Promise.all([
    getCurrentUser(),
    getSettings(),
    getIntegrations(),
    getRateCards(),
    getQuotationTemplate(),
  ]);

  const canEdit = user?.role === "ADMIN" || user?.role === "DEVELOPER_ADMIN";

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
      <SettingsSections
        settings={settingsResult.settings}
        settingsError={settingsResult.isError}
        settingsErrorMessage={settingsResult.errorMessage}
        integrations={integrationsResult.integrations}
        integrationsError={integrationsResult.isError}
        integrationsErrorMessage={integrationsResult.errorMessage}
        rateCards={rateCardsResult.rateCards}
        rateCardsError={rateCardsResult.isError}
        rateCardsErrorMessage={rateCardsResult.errorMessage}
        quotationTemplate={templateResult.template}
        canEdit={canEdit}
      />
    </div>
  );
}
