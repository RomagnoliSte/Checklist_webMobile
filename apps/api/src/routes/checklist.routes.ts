import { Router } from 'express';
import {
  atualizarCategoriaExecucaoSchema,
  atualizarChecklistCabecalhoSchema,
  atualizarFotoChecklistSchema,
  atualizarItemExecucaoConfigSchema,
  criarCategoriaExecucaoSchema,
  criarChecklistSchema,
  criarItemExecucaoSchema,
  listarChecklistsQuerySchema,
  registrarFotoChecklistSchema,
  responderItemChecklistSchema,
} from '@checklist/shared';
import { AppError } from '../errors/app-error.js';
import type { ChecklistExecutionRepository } from '../repositories/contracts.js';
import type { ChecklistExecutionService } from '../services/checklist-execution.service.js';
import type { ChecklistPhotoService } from '../services/checklist-photo.service.js';
import type { ImageValidatorService } from '../services/image-validator.service.js';
import type { PublicChecklistService } from '../services/public-checklist.service.js';
import {
  asyncHandler,
  createPhotoUploadMiddleware,
  parsePositiveInt,
} from './http.helpers.js';

export function createChecklistRouter(deps: {
  executions: ChecklistExecutionRepository;
  executionService: ChecklistExecutionService;
  photoService: ChecklistPhotoService;
  publicChecklistService: PublicChecklistService;
  imageValidator: ImageValidatorService;
}): Router {
  const router = Router();
  const upload = createPhotoUploadMiddleware(deps.imageValidator);

  router.get(
    '/checklists',
    asyncHandler(async (req, res) => {
      const query = listarChecklistsQuerySchema.parse(req.query);
      const result = await deps.executions.listarChecklists(req.codCicom!, query);
      res.json(result);
    }),
  );

  router.post(
    '/checklists',
    asyncHandler(async (req, res) => {
      const input = criarChecklistSchema.parse(req.body);
      const result = await deps.executionService.criarChecklist(req.codCicom!, input);
      res.status(201).json(result);
    }),
  );

  router.get(
    '/checklists/:codChecklist',
    asyncHandler(async (req, res) => {
      const codChecklist = parsePositiveInt(req.params.codChecklist, 'codChecklist');
      const checklist = await deps.executions.obterChecklistDetalhado(req.codCicom!, codChecklist);
      if (!checklist) {
        throw new AppError(404, 'CHECKLIST_NAO_ENCONTRADO', 'Checklist não encontrado.');
      }
      res.json(checklist);
    }),
  );

  router.patch(
    '/checklists/:codChecklist',
    asyncHandler(async (req, res) => {
      const codChecklist = parsePositiveInt(req.params.codChecklist, 'codChecklist');
      if (req.body && 'finalidade' in req.body) {
        throw new AppError(
          400,
          'FINALIDADE_IMUTAVEL',
          'A finalidade do checklist (ENTRADA/SAIDA) não pode ser alterada após a criação.',
        );
      }
      const input = atualizarChecklistCabecalhoSchema.parse(req.body);
      const updated = await deps.executionService.atualizarCabecalho(
        req.codCicom!,
        codChecklist,
        input,
      );
      res.json(updated);
    }),
  );

  // Categorias e itens manuais durante a execução
  router.post(
    '/checklists/:codChecklist/categorias',
    asyncHandler(async (req, res) => {
      const codChecklist = parsePositiveInt(req.params.codChecklist, 'codChecklist');
      const input = criarCategoriaExecucaoSchema.parse(req.body);
      const cat = await deps.executionService.adicionarCategoriaExecucao(
        req.codCicom!,
        codChecklist,
        input,
      );
      res.status(201).json(cat);
    }),
  );

  router.patch(
    '/checklists/:codChecklist/categorias/:codCategoria',
    asyncHandler(async (req, res) => {
      const codChecklist = parsePositiveInt(req.params.codChecklist, 'codChecklist');
      const codCategoria = parsePositiveInt(req.params.codCategoria, 'codCategoria');
      const input = atualizarCategoriaExecucaoSchema.parse(req.body);
      const cat = await deps.executionService.atualizarCategoriaExecucao(
        req.codCicom!,
        codChecklist,
        codCategoria,
        input,
      );
      res.json(cat);
    }),
  );

  router.delete(
    '/checklists/:codChecklist/categorias/:codCategoria',
    asyncHandler(async (req, res) => {
      const codChecklist = parsePositiveInt(req.params.codChecklist, 'codChecklist');
      const codCategoria = parsePositiveInt(req.params.codCategoria, 'codCategoria');
      await deps.executionService.excluirCategoriaExecucao(
        req.codCicom!,
        codChecklist,
        codCategoria,
      );
      res.status(204).send();
    }),
  );

  router.post(
    '/checklists/:codChecklist/categorias/:codCategoria/itens',
    asyncHandler(async (req, res) => {
      const codChecklist = parsePositiveInt(req.params.codChecklist, 'codChecklist');
      const codCategoria = parsePositiveInt(req.params.codCategoria, 'codCategoria');
      const input = criarItemExecucaoSchema.parse(req.body);
      const item = await deps.executionService.adicionarItemExecucao(
        req.codCicom!,
        codChecklist,
        codCategoria,
        input,
      );
      res.status(201).json(item);
    }),
  );

  router.patch(
    '/checklists/:codChecklist/itens/:codItem/config',
    asyncHandler(async (req, res) => {
      const codChecklist = parsePositiveInt(req.params.codChecklist, 'codChecklist');
      const codItem = parsePositiveInt(req.params.codItem, 'codItem');
      const input = atualizarItemExecucaoConfigSchema.parse(req.body);
      const item = await deps.executionService.atualizarItemExecucaoConfig(
        req.codCicom!,
        codChecklist,
        codItem,
        input,
      );
      res.json(item);
    }),
  );

  router.delete(
    '/checklists/:codChecklist/itens/:codItem',
    asyncHandler(async (req, res) => {
      const codChecklist = parsePositiveInt(req.params.codChecklist, 'codChecklist');
      const codItem = parsePositiveInt(req.params.codItem, 'codItem');
      await deps.executionService.excluirItemExecucao(req.codCicom!, codChecklist, codItem);
      res.status(204).send();
    }),
  );

  router.patch(
    '/checklists/:codChecklist/itens/:codItem',
    asyncHandler(async (req, res) => {
      const codChecklist = parsePositiveInt(req.params.codChecklist, 'codChecklist');
      const codItem = parsePositiveInt(req.params.codItem, 'codItem');
      const input = responderItemChecklistSchema.parse(req.body);
      const item = await deps.executionService.responderItem(
        req.codCicom!,
        codChecklist,
        codItem,
        input,
      );
      res.json(item);
    }),
  );

  // Fotos
  router.post(
    '/checklists/:codChecklist/fotos',
    upload.single('foto'),
    asyncHandler(async (req, res) => {
      const codChecklist = parsePositiveInt(req.params.codChecklist, 'codChecklist');
      if (!req.file) {
        throw new AppError(400, 'ARQUIVO_OBRIGATORIO', 'Envie o arquivo no campo "foto".');
      }
      const validatedImage = deps.imageValidator.validateBuffer(req.file);
      const meta = registrarFotoChecklistSchema.parse({
        cod_item_categoria: req.body.cod_item_categoria,
        descricao: req.body.descricao,
        extensao: validatedImage.ext,
      });
      const foto = await deps.photoService.adicionarFoto(req.codCicom!, codChecklist, {
        buffer: req.file.buffer,
        extensao: meta.extensao,
        contentType: validatedImage.mime,
        cod_item_categoria: meta.cod_item_categoria ?? null,
        descricao: meta.descricao ?? null,
      });
      res.status(201).json(foto);
    }),
  );

  router.patch(
    '/checklists/:codChecklist/fotos/:codFoto',
    asyncHandler(async (req, res) => {
      const codChecklist = parsePositiveInt(req.params.codChecklist, 'codChecklist');
      const codFoto = parsePositiveInt(req.params.codFoto, 'codFoto');
      const body = atualizarFotoChecklistSchema.parse(req.body);
      const foto = await deps.photoService.atualizarFoto(
        req.codCicom!,
        codChecklist,
        codFoto,
        body.descricao,
      );
      res.json(foto);
    }),
  );

  router.delete(
    '/checklists/:codChecklist/fotos/:codFoto',
    asyncHandler(async (req, res) => {
      const codChecklist = parsePositiveInt(req.params.codChecklist, 'codChecklist');
      const codFoto = parsePositiveInt(req.params.codFoto, 'codFoto');
      await deps.photoService.removerFoto(req.codCicom!, codChecklist, codFoto);
      res.status(204).send();
    }),
  );

  // Finalização, cancelamento e gestão do link externo
  router.post(
    '/checklists/:codChecklist/concluir',
    asyncHandler(async (req, res) => {
      const codChecklist = parsePositiveInt(req.params.codChecklist, 'codChecklist');
      const concluido = await deps.executionService.concluirChecklist(req.codCicom!, codChecklist);
      res.json(concluido);
    }),
  );

  router.post(
    '/checklists/:codChecklist/cancelar',
    asyncHandler(async (req, res) => {
      const codChecklist = parsePositiveInt(req.params.codChecklist, 'codChecklist');
      const cancelado = await deps.executionService.cancelarChecklist(req.codCicom!, codChecklist);
      res.json(cancelado);
    }),
  );

  router.post(
    '/checklists/:codChecklist/link-cliente',
    asyncHandler(async (req, res) => {
      const codChecklist = parsePositiveInt(req.params.codChecklist, 'codChecklist');
      const expiraEmHoras = Number(req.body?.expira_em_horas ?? 72);
      const link = await deps.publicChecklistService.gerarNovoLinkCliente(
        req.codCicom!,
        codChecklist,
        Number.isFinite(expiraEmHoras) ? expiraEmHoras : 72,
      );
      res.json(link);
    }),
  );

  router.delete(
    '/checklists/:codChecklist/link-cliente',
    asyncHandler(async (req, res) => {
      const codChecklist = parsePositiveInt(req.params.codChecklist, 'codChecklist');
      await deps.publicChecklistService.revogarLinkCliente(req.codCicom!, codChecklist);
      res.status(204).send();
    }),
  );

  return router;
}

