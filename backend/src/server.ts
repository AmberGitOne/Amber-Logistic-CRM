require('tsconfig-paths/register');
import { app } from "@/app";
import { env } from "@/config/env";
import { startGmailPoller } from "@/modules/gmail/gmail.poller";

app.listen(env.port, () => {
  // eslint-disable-next-line no-console
  console.log(`🚚 Logistics AI-CRM backend listening on http://localhost:${env.port}`);
  startGmailPoller();
});
