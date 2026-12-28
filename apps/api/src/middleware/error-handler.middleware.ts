import type { NextFunction, Request, Response } from 'express';
import { ZodError } from 'zod';
import { AppError } from '../errors/app-error.js';

export function errorHandlerMiddleware(
  err: unknown,
  req: Request,
  res: Response,
  _next: NextFunction,
): void {
  if (err instanceof AppError) {
    console.warn('[API AppError]', req.method, req.originalUrl, err.status, err.code, err.message);
    res.status(err.status).json({
      code: err.code,
      message: err.message,
      details: err.details,
    });
    return;
  }

  if (err instanceof ZodError) {
    console.warn('[API ZodError]', req.method, req.originalUrl, err.flatten());
    res.status(400).json({
      code: 'VALIDATION_ERROR',
      message: 'Dados inválidos na requisição.',
      details: err.flatten(),
    });
    return;
  }

  console.error('[API Error]', req.method, req.originalUrl, err);
  res.status(500).json({
    code: 'INTERNAL_SERVER_ERROR',
    message: 'Erro interno no servidor.',
  });
}

