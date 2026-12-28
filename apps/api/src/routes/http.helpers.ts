import type { NextFunction, Request, Response } from 'express';
import multer from 'multer';
import { AppError } from '../errors/app-error.js';
import type { ImageValidatorService } from '../services/image-validator.service.js';

export const asyncHandler =
  (fn: (req: Request, res: Response, next: NextFunction) => Promise<void>) =>
  (req: Request, res: Response, next: NextFunction) => {
    fn(req, res, next).catch(next);
  };

export function parsePositiveInt(raw: string | string[] | undefined, label: string): number {
  const value = Array.isArray(raw) ? raw[0] : raw;
  const n = Number(value);
  if (!Number.isInteger(n) || n <= 0) {
    throw new AppError(400, 'INVALID_PARAM', `Parâmetro ${label} inválido.`);
  }
  return n;
}

export function createPhotoUploadMiddleware(imageValidator: ImageValidatorService) {
  return multer({
    storage: multer.memoryStorage(),
    limits: {
      fileSize: 10 * 1024 * 1024,
    },
    fileFilter: (_req, file, cb) => {
      if (!imageValidator.isHeaderAllowed(file.originalname, file.mimetype)) {
        console.warn('[FileFilter Rejected]', {
          originalname: file.originalname,
          mimetype: file.mimetype,
        });
        cb(
          new AppError(
            400,
            'FORMATO_NAO_AUTORIZADO',
            'Formato de arquivo não autorizado. Envie apenas imagens JPG, PNG ou WEBP.',
          ),
        );
        return;
      }
      cb(null, true);
    },
  });
}

