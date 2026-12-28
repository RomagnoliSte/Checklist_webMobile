import { Router } from 'express';
import {
  atualizarFotoChecklistSchema,
  finalizarPublicoSchema,
  registrarFotoChecklistSchema,
} from '@checklist/shared';
import { AppError } from '../errors/app-error.js';
import type { ImageValidatorService } from '../services/image-validator.service.js';
import type { PublicChecklistService } from '../services/public-checklist.service.js';
import {
  asyncHandler,
  createPhotoUploadMiddleware,
  parsePositiveInt,
} from './http.helpers.js';

export function createPublicChecklistRouter(
  publicChecklistService: PublicChecklistService,
  imageValidator: ImageValidatorService,
): Router {
  const router = Router();
  const upload = createPhotoUploadMiddleware(imageValidator);

  router.get(
    '/public/checklists/:token',
    asyncHandler(async (req, res) => {
      const token = String(req.params.token ?? '');
      const view = await publicChecklistService.obterPublicoPorToken(token);
      res.json(view);
    }),
  );

  router.post(
    '/public/checklists/:token/fotos',
    upload.single('foto'),
    asyncHandler(async (req, res) => {
      const token = String(req.params.token ?? '');
      if (!req.file) {
        throw new AppError(400, 'ARQUIVO_OBRIGATORIO', 'Envie o arquivo no campo "foto".');
      }
      const validatedImage = imageValidator.validateBuffer(req.file);
      const meta = registrarFotoChecklistSchema.parse({
        cod_item_categoria: req.body.cod_item_categoria,
        descricao: req.body.descricao,
        extensao: validatedImage.ext,
      });
      const foto = await publicChecklistService.adicionarFotoPublica(token, {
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
    '/public/checklists/:token/fotos/:codFoto',
    asyncHandler(async (req, res) => {
      const token = String(req.params.token ?? '');
      const codFoto = parsePositiveInt(req.params.codFoto, 'codFoto');
      const body = atualizarFotoChecklistSchema.parse(req.body);
      const foto = await publicChecklistService.atualizarFotoPublica(
        token,
        codFoto,
        body.descricao,
      );
      res.json(foto);
    }),
  );

  router.delete(
    '/public/checklists/:token/fotos/:codFoto',
    asyncHandler(async (req, res) => {
      const token = String(req.params.token ?? '');
      const codFoto = parsePositiveInt(req.params.codFoto, 'codFoto');
      await publicChecklistService.removerFotoPublica(token, codFoto);
      res.status(204).send();
    }),
  );

  router.post(
    '/public/checklists/:token/finalizar',
    asyncHandler(async (req, res) => {
      const token = String(req.params.token ?? '');
      const body = finalizarPublicoSchema.parse(req.body ?? {});
      const view = await publicChecklistService.finalizarPublico(token, body);
      res.json(view);
    }),
  );

  return router;
}

