import { Router } from 'express';
import type { AppContainer } from '../container.js';
import { createChecklistRouter } from './checklist.routes.js';
import { createIntegrationRouter } from './integration.routes.js';
import { createPublicChecklistRouter } from './public-checklist.routes.js';
import { createTemplateRouter } from './template.routes.js';
import { createVehicleRouter } from './vehicle.routes.js';

/**
 * Agregador de rotas v1 (SRP + DIP): delega cada subdomínio ao seu router dedicado.
 */
export function createV1Router(container: AppContainer): Router {
  const v1Router = Router();

  // Rotas públicas do cliente final (autenticadas exclusivamente pelo token da URL)
  v1Router.use(
    createPublicChecklistRouter(
      container.services.publicChecklist,
      container.imageValidator,
    ),
  );

  // Rotas autenticadas da oficina (isoladas por cod_cicom)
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
