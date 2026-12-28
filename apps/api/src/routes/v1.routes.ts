import { Router } from 'express';
import type { AppContainer } from '../container.js';
import { createChecklistRouter } from './checklist.routes.js';
import { createIntegrationRouter } from './integration.routes.js';
import { createPublicChecklistRouter } from './public-checklist.routes.js';
import { createTemplateRouter } from './template.routes.js';
import { createVehicleRouter } from './vehicle.routes.js';

export function createV1Router(container: AppContainer): Router {
  const v1Router = Router();

  v1Router.use(
    createPublicChecklistRouter(
      container.services.publicChecklist,
      container.imageValidator,
    ),
  );

  const workshopRouter = Router();
  workshopRouter.use(container.middlewares.moduleAccess);

  workshopRouter.get('/acesso/modulo-checklist', (req, res) => {
    res.json(req.moduloAcesso);
  });

  workshopRouter.use(createVehicleRouter(container.repositories.vehicles));
  workshopRouter.use(createTemplateRouter(container.repositories.templates));
  workshopRouter.use(
    createChecklistRouter({
      executions: container.repositories.executions,
      executionService: container.services.execution,
      photoService: container.services.photos,
      publicChecklistService: container.services.publicChecklist,
      imageValidator: container.imageValidator,
    }),
  );
  workshopRouter.use(
    createIntegrationRouter({
      retentionRepo: container.repositories.retention,
      importService: container.services.importChecklist,
      retentionService: container.services.retention,
    }),
  );

  v1Router.use(workshopRouter);
  return v1Router;
}
