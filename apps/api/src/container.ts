import type { RequestHandler } from 'express';
import { env } from './config/env.js';
import { createModuleAccessMiddleware } from './middleware/module-access.middleware.js';
import { InMemoryChecklistRepository } from './repositories/checklist.repository.js';
import type {
  ChecklistExecutionRepository,
  ChecklistRepository,
  LicenseRepository,
  PhotoRepository,
  RetentionRepository,
  TemplateRepository,
  VehicleRepository,
} from './repositories/contracts.js';
import { MySqlChecklistRepository } from './repositories/mysql-checklist.repository.js';
import { ChecklistExecutionService } from './services/checklist-execution.service.js';
import { ChecklistImportService } from './services/checklist-import.service.js';
import { ChecklistPhotoService } from './services/checklist-photo.service.js';
import { ChecklistRetentionService } from './services/checklist-retention.service.js';
import {
  MagicBytesImageValidator,
  type ImageValidatorService,
} from './services/image-validator.service.js';
import { PublicChecklistService } from './services/public-checklist.service.js';
import {
  LocalStorageService,
  S3CompatibleStorageService,
  type StorageService,
} from './services/storage.service.js';
import { CryptoTokenService, type TokenService } from './services/token.service.js';

export interface AppContainer {
  storage: StorageService;
  tokens: TokenService;
  imageValidator: ImageValidatorService;
  repositories: {
    licenses: LicenseRepository;
    vehicles: VehicleRepository;
    templates: TemplateRepository;
    executions: ChecklistExecutionRepository;
    photos: PhotoRepository;
    retention: RetentionRepository;
  };
  services: {
    execution: ChecklistExecutionService;
    photos: ChecklistPhotoService;
    publicChecklist: PublicChecklistService;
    importChecklist: ChecklistImportService;
    retention: ChecklistRetentionService;
  };
  middlewares: {
    moduleAccess: RequestHandler;
  };
}

function createStorageService(): StorageService {
  if (env.storageDriver === 's3') {
    return new S3CompatibleStorageService({
      endpoint: process.env.S3_ENDPOINT ?? '',
      bucket: process.env.S3_BUCKET ?? 'checklist-veicular',
      publicBaseUrl: process.env.S3_PUBLIC_BASE_URL ?? '',
      bearerToken: process.env.S3_ACCESS_TOKEN ?? '',
    });
  }
  return new LocalStorageService(env.localUploadDir);
}

function createRepository(storage: StorageService): ChecklistRepository {
  if (env.dbDriver === 'mysql') {
    return new MySqlChecklistRepository(storage);
  }
  return new InMemoryChecklistRepository(
    storage,
    env.dbDriver === 'file' ? env.localDataFile : null,
  );
}

/**
 * Composition Root (Dependency Inversion Principle):
 * único ponto onde implementações concretas são instanciadas e conectadas às abstrações.
 */
export function createAppContainer(overrides?: {
  storage?: StorageService;
  tokens?: TokenService;
  imageValidator?: ImageValidatorService;
  repository?: ChecklistRepository;
}): AppContainer {
  const storage = overrides?.storage ?? createStorageService();
  const tokens = overrides?.tokens ?? new CryptoTokenService();
  const imageValidator = overrides?.imageValidator ?? new MagicBytesImageValidator();
  const repo = overrides?.repository ?? createRepository(storage);

  const execution = new ChecklistExecutionService(repo, repo, storage, tokens);
  const photos = new ChecklistPhotoService(repo, repo, storage);
  const publicChecklist = new PublicChecklistService(repo, repo, execution, photos, tokens);
  const importChecklist = new ChecklistImportService(repo);
  const retention = new ChecklistRetentionService(repo, storage);

  return {
    storage,
    tokens,
    imageValidator,
    repositories: {
      licenses: repo,
      vehicles: repo,
      templates: repo,
      executions: repo,
      photos: repo,
      retention: repo,
    },
    services: {
      execution,
      photos,
      publicChecklist,
      importChecklist,
      retention,
    },
    middlewares: {
      moduleAccess: createModuleAccessMiddleware(repo),
    },
  };
}

