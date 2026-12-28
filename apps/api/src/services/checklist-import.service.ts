import {
  isElegivelParaImportacao,
  type ChecklistDetalhado,
  type ImportarChecklistInput,
} from '@checklist/shared';
import { AppError } from '../errors/app-error.js';
import type { ChecklistExecutionRepository } from '../repositories/contracts.js';

/**
 * Responsabilidade única: vinculação e travamento de checklists concluídos
 * para integração com MECAUTO / AUTOSERV (OS ou Orçamento).
 */
export class ChecklistImportService {
  constructor(private readonly executions: ChecklistExecutionRepository) {}

  async importarChecklist(
    codCicom: number,
    codChecklist: number,
    input: ImportarChecklistInput,
  ): Promise<ChecklistDetalhado> {
    const atual = await this.executions.obterChecklistDetalhado(codCicom, codChecklist);
    if (!atual) {
      throw new AppError(404, 'CHECKLIST_NAO_ENCONTRADO', 'Checklist não encontrado.');
    }

    if (!isElegivelParaImportacao(atual)) {
      throw new AppError(
        409,
        'NAO_ELEGIVEL_IMPORTACAO',
        'Somente checklists com situação CONCLUIDO e sem vínculo prévio de OS/Orçamento podem ser importados.',
      );
    }

    const importado = await this.executions.atualizarChecklist(codCicom, codChecklist, {
      cod_os: input.cod_os ?? null,
      cod_orcamento: input.cod_orcamento ?? null,
      situacao: 'IMPORTADO',
    });
    if (!importado) {
      throw new AppError(404, 'CHECKLIST_NAO_ENCONTRADO', 'Checklist não encontrado.');
    }
    return importado;
  }
}

