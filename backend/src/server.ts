import { app } from "@/app";
import { env } from "@/config/env";

app.listen(env.port, () => {
  // eslint-disable-next-line no-console
  console.log(`🚚 Logistics AI-CRM backend listening on http://localhost:${env.port}`);
});
