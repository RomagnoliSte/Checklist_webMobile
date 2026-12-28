import cron from 'node-cron';
import { env } from '../config/env.js';
import type { ChecklistRetentionService } from '../services/checklist-retention.service.js';
import { createAppContainer } from '../container.js';

/**
 * Agenda execução diária para remover checklists não concluídos e sem vínculo
 * de OS/Orçamento após o prazo de retenção, incluindo arquivos físicos no storage.
 */
export function startRetentionWorker(retentionService: ChecklistRetentionService) {
  if (!env.retentionEnabled) {
    console.log('[Retenção Worker] Desabilitado via RETENTION_ENABLED=false');
    return null;
  }

  console.log(
    `[Retenção Worker] Agendado (${env.retentionCronSchedule}) — retenção máxima: ${env.retentionDays} dias`,
  );

  return cron.schedule(env.retentionCronSchedule, async () => {
    try {
      const resultado = await retentionService.executarLimpezaAutomaticaRetencao(
        new Date(),
        env.retentionDays,
      );
      console.log('[Retenção Worker] Limpeza concluída:', resultado);
    } catch (err) {
      console.error('[Retenção Worker] Falha durante limpeza automática:', err);
    }
  });
}

// Permite execução avulsa via `npm run worker:retention --workspace=@checklist/api`
if (process.argv[1]?.includes('retention.worker')) {
  const container = createAppContainer();
  container.services.retention
    .executarLimpezaAutomaticaRetencao(new Date(), env.retentionDays)
    .then((res) => {
      console.log('[Retenção Execução Avulsa]', res);
      process.exit(0);
    })
    .catch((err) => {
      console.error('[Retenção Execução Avulsa] Erro:', err);
      process.exit(1);
    });
}
