import { isChecklistEditavel, type FotoChecklist } from '@checklist/shared';
import { AppError } from '../errors/app-error.js';
import type {
  ChecklistExecutionRepository,
  PhotoRepository,
} from '../repositories/contracts.js';
import type { StorageService } from './storage.service.js';

export interface AdicionarFotoInput {
  buffer: Buffer;
  extensao: string;
  contentType?: string;
  cod_item_categoria: number | null;
  descricao: string | null;
}

/**
 * Responsabilidade única: gestão de fotos vinculadas e livres em um checklist
 * (gravação no storage externo, atualização de legendas e remoção sincronizada).
 */
export class ChecklistPhotoService {
  constructor(
    private readonly executions: ChecklistExecutionRepository,
    private readonly photos: PhotoRepository,
    private readonly storage: StorageService,
  ) {}

  async adicionarFoto(
    codCicom: number,
    codChecklist: number,
    params: AdicionarFotoInput,
  ): Promise<FotoChecklist> {
    const atual = await this.executions.obterChecklistDetalhado(codCicom, codChecklist);
    if (!atual) {
      throw new AppError(404, 'CHECKLIST_NAO_ENCONTRADO', 'Checklist não encontrado.');
    }
    if (!isChecklistEditavel(atual.situacao)) {
      throw new AppError(
        409,
        'CHECKLIST_BLOQUEADO',
        `Checklist em situação ${atual.situacao} não permite adicionar fotos.`,
      );
    }

    const codItemNormalizado =
      params.cod_item_categoria === -1 || params.cod_item_categoria === undefined
        ? null
        : params.cod_item_categoria;

    if (codItemNormalizado !== null) {
      const itemExiste = atual.categorias.some((cat) =>
        cat.itens.some((item) => item.cod_item_categoria === codItemNormalizado),
      );
      if (!itemExiste) {
        throw new AppError(
          404,
          'ITEM_NAO_PERTENCE_CHECKLIST',
          'Item vinculado à foto não pertence a este checklist.',
        );
      }
    }

    const stored = await this.storage.save({
      codCicom,
      codChecklist,
      buffer: params.buffer,
      extensao: params.extensao,
      contentType: params.contentType,
    });

    if (atual.situacao === 'RASCUNHO') {
      await this.executions.atualizarChecklist(codCicom, codChecklist, {
        situacao: 'EM_ANDAMENTO',
      });
    }

    return this.photos.adicionarFoto({
      cod_cicom: codCicom,
      cod_checklist: codChecklist,
      cod_item_categoria: codItemNormalizado,
      chave: stored.chave,
      extensao: stored.extensao,
      descricao: params.descricao,
    });
  }

  async atualizarFoto(
    codCicom: number,
    codChecklist: number,
    codFotoChecklist: number,
    descricao: string | null,
  ): Promise<FotoChecklist> {
    const atual = await this.executions.obterChecklistDetalhado(codCicom, codChecklist);
    if (!atual) {
      throw new AppError(404, 'CHECKLIST_NAO_ENCONTRADO', 'Checklist não encontrado.');
    }
    if (!isChecklistEditavel(atual.situacao)) {
      throw new AppError(
        409,
        'CHECKLIST_BLOQUEADO',
        `Checklist em situação ${atual.situacao} não permite editar observações de fotos.`,
      );
    }

    const updated = await this.photos.atualizarFoto(codCicom, codChecklist, codFotoChecklist, {
      descricao,
    });
    if (!updated) {
      throw new AppError(404, 'FOTO_NAO_ENCONTRADA', 'Foto não encontrada.');
    }
    return updated;
  }

  async removerFoto(
    codCicom: number,
    codChecklist: number,
    codFotoChecklist: number,
  ): Promise<void> {
    const atual = await this.executions.obterChecklistDetalhado(codCicom, codChecklist);
    if (!atual) {
      throw new AppError(404, 'CHECKLIST_NAO_ENCONTRADO', 'Checklist não encontrado.');
    }
    if (!isChecklistEditavel(atual.situacao)) {
      throw new AppError(
        409,
        'CHECKLIST_BLOQUEADO',
        `Checklist em situação ${atual.situacao} não permite remover fotos.`,
      );
    }

    const foto = await this.photos.obterFoto(codCicom, codChecklist, codFotoChecklist);
    if (!foto) {
      throw new AppError(404, 'FOTO_NAO_ENCONTRADA', 'Foto não encontrada.');
    }

    await this.storage.delete(foto.chave);
    await this.photos.removerFoto(codCicom, codChecklist, codFotoChecklist);
  }
}

