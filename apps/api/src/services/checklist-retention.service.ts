import {
  DIAS_RETENCAO_CHECKLIST,
  type LimpezaRetencaoResultado,
} from '@checklist/shared';
import type { RetentionRepository } from '../repositories/contracts.js';
import type { StorageService } from './storage.service.js';

/**
 * Responsabilidade única: política de retenção e exclusão automática de checklists
 * não concluídos e sem vínculo após o prazo configurado, removendo também as mídias.
 */
export class ChecklistRetentionService {
  constructor(
    private readonly retentionRepo: RetentionRepository,
    private readonly storage: StorageService,
  ) {}

  async executarLimpezaAutomaticaRetencao(
    agora: Date = new Date(),
    diasRetencao: number = DIAS_RETENCAO_CHECKLIST,
  ): Promise<LimpezaRetencaoResultado> {
    const elegiveis = await this.retentionRepo.listarElegiveisExclusaoRetencao(
      agora,
      diasRetencao,
    );
    let fotosRemovidas = 0;

    for (const { checklist, fotos } of elegiveis) {
      for (const foto of fotos) {
        await this.storage.delete(foto.chave);
        fotosRemovidas += 1;
      }
      await this.retentionRepo.excluirChecklistCascata(
        checklist.cod_cicom,
        checklist.cod_checklist,
      );
    }

    return {
      executado_em: agora.toISOString(),
      checklists_excluidos: elegiveis.length,
      fotos_removidas_storage: fotosRemovidas,
    };
  }
}

