import { Router } from "express";
import { asyncHandler } from "@/common/async-handler";
import * as integrationsController from "@/modules/integrations/integrations.controller";

export const integrationsRouter = Router();

integrationsRouter.get("/", asyncHandler(integrationsController.listIntegrations));
integrationsRouter.patch("/:type", asyncHandler(integrationsController.updateIntegration));
