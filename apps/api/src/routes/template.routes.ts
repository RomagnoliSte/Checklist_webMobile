import { Router } from 'express';
import { criarModeloChecklistSchema } from '@checklist/shared';
import { AppError } from '../errors/app-error.js';
import type { TemplateRepository } from '../repositories/contracts.js';
import { asyncHandler, parsePositiveInt } from './http.helpers.js';

export function createTemplateRouter(templates: TemplateRepository): Router {
  const router = Router();

  router.get(
    '/modelos',
    asyncHandler(async (req, res) => {
      const modelos = await templates.listarModelos(req.codCicom!);
      res.json(modelos);
    }),
  );

  router.get(
    '/modelos/:codModelo',
    asyncHandler(async (req, res) => {
      const codModelo = parsePositiveInt(req.params.codModelo, 'codModelo');
      const modelo = await templates.obterModelo(req.codCicom!, codModelo);
      if (!modelo) {
        throw new AppError(404, 'MODELO_NAO_ENCONTRADO', 'Modelo de checklist não encontrado.');
      }
      res.json(modelo);
    }),
  );

  router.post(
    '/modelos',
    asyncHandler(async (req, res) => {
      const input = criarModeloChecklistSchema.parse(req.body);
      const created = await templates.criarModelo(req.codCicom!, input);
      res.status(201).json(created);
    }),
  );

  router.put(
    '/modelos/:codModelo',
    asyncHandler(async (req, res) => {
      const codModelo = parsePositiveInt(req.params.codModelo, 'codModelo');
      const input = criarModeloChecklistSchema.parse(req.body);
      const updated = await templates.atualizarModelo(req.codCicom!, codModelo, input);
      if (!updated) {
        throw new AppError(404, 'MODELO_NAO_ENCONTRADO', 'Modelo de checklist não encontrado.');
      }
      res.json(updated);
    }),
  );

  router.delete(
    '/modelos/:codModelo',
    asyncHandler(async (req, res) => {
      const codModelo = parsePositiveInt(req.params.codModelo, 'codModelo');
      const result = await templates.excluirModelo(req.codCicom!, codModelo);
      if (result.inUse) {
        throw new AppError(
          409,
          'MODELO_EM_USO',
          'Este modelo já possui checklists vinculados e não pode ser excluído.',
        );
      }
      if (!result.deleted) {
        throw new AppError(404, 'MODELO_NAO_ENCONTRADO', 'Modelo de checklist não encontrado.');
      }
      res.status(204).send();
    }),
  );

  return router;
}

