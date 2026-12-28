import { Router } from 'express';
import { importarChecklistSchema } from '@checklist/shared';
import type { RetentionRepository } from '../repositories/contracts.js';
import type { ChecklistImportService } from '../services/checklist-import.service.js';
import type { ChecklistRetentionService } from '../services/checklist-retention.service.js';
import { asyncHandler, parsePositiveInt } from './http.helpers.js';

export function createIntegrationRouter(deps: {
  retentionRepo: RetentionRepository;
  importService: ChecklistImportService;
  retentionService: ChecklistRetentionService;
}): Router {
  const router = Router();

  router.get(
    '/integracao/veiculos/:codVeiculoCliente/checklists-elegiveis',
    asyncHandler(async (req, res) => {
      const codVeiculo = parsePositiveInt(req.params.codVeiculoCliente, 'codVeiculoCliente');
      const elegiveis = await deps.retentionRepo.listarElegiveisImportacao(
        req.codCicom!,
        codVeiculo,
      );
      res.json(elegiveis);
    }),
  );

  router.post(
    '/integracao/checklists/:codChecklist/importar',
    asyncHandler(async (req, res) => {
      const codChecklist = parsePositiveInt(req.params.codChecklist, 'codChecklist');
      const input = importarChecklistSchema.parse(req.body);
      const importado = await deps.importService.importarChecklist(
        req.codCicom!,
        codChecklist,
        input,
      );
      res.json(importado);
    }),
  );

  router.post(
    '/admin/jobs/retencao-limpeza',
    asyncHandler(async (_req, res) => {
      const resultado = await deps.retentionService.executarLimpezaAutomaticaRetencao();
      res.json(resultado);
    }),
  );

  return router;
}

