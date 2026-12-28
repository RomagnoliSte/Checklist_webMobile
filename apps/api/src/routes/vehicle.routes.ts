import { Router } from 'express';
import { resolverVeiculoClienteSchema } from '@checklist/shared';
import { AppError } from '../errors/app-error.js';
import type { VehicleRepository } from '../repositories/contracts.js';
import { asyncHandler } from './http.helpers.js';

export function createVehicleRouter(vehicles: VehicleRepository): Router {
  const router = Router();

  router.get(
    '/veiculos/buscar',
    asyncHandler(async (req, res) => {
      const placa = String(req.query.placa ?? '').trim();
      if (!placa) {
        throw new AppError(400, 'PLACA_OBRIGATORIA', 'Informe a placa para busca.');
      }
      const found = await vehicles.buscarVeiculoPorPlaca(req.codCicom!, placa);
      if (!found) {
        throw new AppError(
          404,
          'VEICULO_NAO_ENCONTRADO',
          `Nenhum veículo encontrado para a placa ${placa.toUpperCase()}.`,
        );
      }
      res.json(found);
    }),
  );

  router.post(
    '/veiculos/resolver',
    asyncHandler(async (req, res) => {
      const input = resolverVeiculoClienteSchema.parse(req.body);
      const cadastro = await vehicles.resolverOuCadastrarVeiculo(req.codCicom!, input);
      res.status(200).json(cadastro);
    }),
  );

  return router;
}

