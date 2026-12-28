import type { NextFunction, Request, RequestHandler, Response } from 'express';
import type { ModuloChecklistAcesso } from '@checklist/shared';
import { AppError } from '../errors/app-error.js';
import type { LicenseRepository } from '../repositories/contracts.js';

declare global {
  namespace Express {
    interface Request {
      codCicom?: number;
      moduloAcesso?: ModuloChecklistAcesso;
    }
  }
}

/**
 * Factory com injeção de dependência (ISP + DIP): depende apenas de LicenseRepository.
 */
export function createModuleAccessMiddleware(licenseRepo: LicenseRepository): RequestHandler {
  return async (req: Request, _res: Response, next: NextFunction): Promise<void> => {
    try {
      const rawHeader = req.header('x-cod-cicom');
      const codCicom = Number(rawHeader);

      if (!rawHeader || !Number.isInteger(codCicom) || codCicom <= 0) {
        throw new AppError(
          400,
          'COD_CICOM_OBRIGATORIO',
          'Header x-cod-cicom inválido ou ausente.',
        );
      }

      const licenca = await licenseRepo.obterLicencaModulo(codCicom);
      if (!licenca || !licenca.modulo_checklist_ativo || licenca.sistemas_ativos.length === 0) {
        throw new AppError(
          403,
          'MODULO_INATIVO',
          `O módulo Checklist Veicular não está ativo para o Código CICOM ${codCicom}.`,
        );
      }

      req.codCicom = codCicom;
      req.moduloAcesso = licenca;
      next();
    } catch (err) {
      next(err);
    }
  };
}
