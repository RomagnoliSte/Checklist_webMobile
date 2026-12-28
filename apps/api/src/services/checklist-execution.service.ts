import {
  isChecklistEditavel,
  validarConclusaoChecklist,
  validarRespostaPorTipo,
  type AtualizarCategoriaExecucaoInput,
  type AtualizarChecklistCabecalhoInput,
  type AtualizarItemExecucaoConfigInput,
  type CategoriaChecklist,
  type ChecklistDetalhado,
  type CriarCategoriaExecucaoInput,
  type CriarChecklistInput,
  type CriarChecklistResponse,
  type CriarItemExecucaoInput,
  type ItemCategoriaChecklist,
  type ResponderItemChecklistInput,
} from '@checklist/shared';
import { AppError } from '../errors/app-error.js';
import type {
  ChecklistExecutionRepository,
  TemplateRepository,
} from '../repositories/contracts.js';
import type { StorageService } from './storage.service.js';
import type { TokenService } from './token.service.js';

/**
 * Responsabilidade única: ciclo de vida e execução do checklist na oficina
 * (criação/clonagem, cabeçalho, respostas, categorias/itens manuais, conclusão e cancelamento).
 */
export class ChecklistExecutionService {
  constructor(
    private readonly templates: TemplateRepository,
    private readonly executions: ChecklistExecutionRepository,
    private readonly storage: StorageService,
    private readonly tokens: TokenService,
  ) {}

  private async requireEditableChecklist(
    codCicom: number,
    codChecklist: number,
    actionDescription: string,
  ): Promise<ChecklistDetalhado> {
    const atual = await this.executions.obterChecklistDetalhado(codCicom, codChecklist);
    if (!atual) {
      throw new AppError(404, 'CHECKLIST_NAO_ENCONTRADO', 'Checklist não encontrado.');
    }
    if (!isChecklistEditavel(atual.situacao)) {
      throw new AppError(
        409,
        'CHECKLIST_BLOQUEADO',
        `Checklist em situação ${atual.situacao} não permite ${actionDescription}.`,
      );
    }
    return atual;
  }

  async criarChecklist(
    codCicom: number,
    input: CriarChecklistInput,
  ): Promise<CriarChecklistResponse> {
    const modelo = await this.templates.obterModelo(codCicom, input.cod_modelo_checklist);
    if (!modelo) {
      throw new AppError(404, 'MODELO_NAO_ENCONTRADO', 'Modelo de checklist não encontrado.');
    }

    const isApenasFotos = input.tipo_checklist === 'APENAS_FOTOS';
    let tokenGerado: { token: string; hash: string } | null = null;
    let expiraAcessoEm: string | null = null;

    if (isApenasFotos) {
      tokenGerado = this.tokens.generate();
      const horas = input.expira_em_horas ?? 72;
      expiraAcessoEm = new Date(Date.now() + horas * 60 * 60 * 1000).toISOString();
    }

    const checklist = await this.executions.clonarModeloParaChecklist({
      cod_cicom: codCicom,
      modelo,
      cod_checklist_origem: input.cod_checklist_origem ?? null,
      cod_cliente: input.cod_cliente,
      cod_veiculo_cliente: input.cod_veiculo_cliente,
      tipo_checklist: input.tipo_checklist,
      situacao: isApenasFotos ? 'AGUARDANDO_CLIENTE' : 'EM_ANDAMENTO',
      cod_os: input.cod_os ?? null,
      cod_orcamento: input.cod_orcamento ?? null,
      km_atual: isApenasFotos ? null : (input.km_atual ?? null),
      nivel_combustivel: isApenasFotos ? null : (input.nivel_combustivel ?? null),
      cod_profissional: input.cod_profissional ?? null,
      observacao: input.observacao ?? null,
      finalidade: input.finalidade,
      token_acesso_hash: tokenGerado?.hash ?? null,
      expira_acesso_em: expiraAcessoEm,
    });

    if (tokenGerado) {
      return {
        checklist,
        link_publico: {
          token: tokenGerado.token,
          url_relativa: `/publico/fotos/${tokenGerado.token}`,
          expira_acesso_em: expiraAcessoEm,
        },
      };
    }

    return { checklist };
  }

  async atualizarCabecalho(
    codCicom: number,
    codChecklist: number,
    input: AtualizarChecklistCabecalhoInput,
  ): Promise<ChecklistDetalhado> {
    const atual = await this.requireEditableChecklist(codCicom, codChecklist, 'edições');

    const novaSituacao = atual.situacao === 'RASCUNHO' ? 'EM_ANDAMENTO' : atual.situacao;
    const atualizado = await this.executions.atualizarChecklist(codCicom, codChecklist, {
      ...input,
      situacao: novaSituacao,
    });
    if (!atualizado) {
      throw new AppError(404, 'CHECKLIST_NAO_ENCONTRADO', 'Checklist não encontrado.');
    }
    return atualizado;
  }

  async responderItem(
    codCicom: number,
    codChecklist: number,
    codItemCategoria: number,
    input: ResponderItemChecklistInput,
  ): Promise<ItemCategoriaChecklist> {
    const atual = await this.requireEditableChecklist(codCicom, codChecklist, 'edições');

    const itemExistente = atual.categorias
      .flatMap((c) => c.itens)
      .find((i) => i.cod_item_categoria === codItemCategoria);

    if (!itemExistente) {
      throw new AppError(404, 'ITEM_NAO_ENCONTRADO', 'Item de checklist não encontrado.');
    }

    const validacaoResp = validarRespostaPorTipo(
      itemExistente.tipo_resposta,
      input.resposta !== undefined ? input.resposta : itemExistente.resposta,
    );
    if (!validacaoResp.valida) {
      throw new AppError(
        400,
        'RESPOSTA_INCOMPATIVEL',
        validacaoResp.motivo ?? 'Resposta incompatível com o tipo configurado no item.',
      );
    }

    const item = await this.executions.atualizarItem(codCicom, codChecklist, codItemCategoria, {
      resposta: validacaoResp.normalizada,
      observacao:
        input.observacao !== undefined ? (input.observacao ?? null) : itemExistente.observacao,
    });
    if (!item) {
      throw new AppError(404, 'ITEM_NAO_ENCONTRADO', 'Item de checklist não encontrado.');
    }

    if (atual.situacao === 'RASCUNHO') {
      await this.executions.atualizarChecklist(codCicom, codChecklist, {
        situacao: 'EM_ANDAMENTO',
      });
    }

    return item;
  }

  async adicionarCategoriaExecucao(
    codCicom: number,
    codChecklist: number,
    input: CriarCategoriaExecucaoInput,
  ): Promise<CategoriaChecklist> {
    const atual = await this.requireEditableChecklist(
      codCicom,
      codChecklist,
      'adicionar categorias',
    );
    const maxOrdem = atual.categorias.reduce((max, c) => Math.max(max, c.ordem), 0);
    return this.executions.adicionarCategoriaExecucao(codCicom, codChecklist, {
      titulo: input.titulo,
      ordem: input.ordem ?? maxOrdem + 1,
    });
  }

  async atualizarCategoriaExecucao(
    codCicom: number,
    codChecklist: number,
    codCategoria: number,
    input: AtualizarCategoriaExecucaoInput,
  ): Promise<CategoriaChecklist> {
    await this.requireEditableChecklist(codCicom, codChecklist, 'editar categorias');
    const updated = await this.executions.atualizarCategoriaExecucao(
      codCicom,
      codChecklist,
      codCategoria,
      input,
    );
    if (!updated) {
      throw new AppError(404, 'CATEGORIA_NAO_ENCONTRADA', 'Categoria da execução não encontrada.');
    }
    return updated;
  }

  async excluirCategoriaExecucao(
    codCicom: number,
    codChecklist: number,
    codCategoria: number,
  ): Promise<void> {
    await this.requireEditableChecklist(codCicom, codChecklist, 'excluir categorias');
    const res = await this.executions.excluirCategoriaExecucao(
      codCicom,
      codChecklist,
      codCategoria,
    );
    if (!res.deleted) {
      throw new AppError(404, 'CATEGORIA_NAO_ENCONTRADA', 'Categoria da execução não encontrada.');
    }

    for (const foto of res.fotosRemovidas) {
      await this.storage.delete(foto.chave);
    }
  }

  async adicionarItemExecucao(
    codCicom: number,
    codChecklist: number,
    codCategoria: number,
    input: CriarItemExecucaoInput,
  ): Promise<ItemCategoriaChecklist> {
    const atual = await this.requireEditableChecklist(codCicom, codChecklist, 'adicionar itens');
    const categoria = atual.categorias.find((c) => c.cod_categoria_checklist === codCategoria);
    if (!categoria) {
      throw new AppError(
        404,
        'CATEGORIA_INVALIDA',
        'A categoria informada não pertence a este checklist.',
      );
    }

    const maxOrdem = categoria.itens.reduce((max, i) => Math.max(max, i.ordem), 0);
    const tipoResposta = input.tipo_resposta ?? null;
    const fotoObrigatoria = tipoResposta === 'FOTO' ? 'S' : (input.foto_obrigatoria ?? 'N');

    return this.executions.adicionarItemExecucao(codCicom, codChecklist, codCategoria, {
      descricao: input.descricao,
      tipo_resposta: tipoResposta,
      foto_obrigatoria: fotoObrigatoria,
      ordem: input.ordem ?? maxOrdem + 1,
    });
  }

  async atualizarItemExecucaoConfig(
    codCicom: number,
    codChecklist: number,
    codItemCategoria: number,
    input: AtualizarItemExecucaoConfigInput,
  ): Promise<ItemCategoriaChecklist> {
    await this.requireEditableChecklist(codCicom, codChecklist, 'editar itens');
    const patch: AtualizarItemExecucaoConfigInput = { ...input };
    if (patch.tipo_resposta === 'FOTO') {
      patch.foto_obrigatoria = 'S';
    }

    const updated = await this.executions.atualizarItemExecucaoConfig(
      codCicom,
      codChecklist,
      codItemCategoria,
      patch,
    );
    if (!updated) {
      throw new AppError(404, 'ITEM_NAO_ENCONTRADO', 'Item da execução não encontrado.');
    }
    return updated;
  }

  async excluirItemExecucao(
    codCicom: number,
    codChecklist: number,
    codItemCategoria: number,
  ): Promise<void> {
    await this.requireEditableChecklist(codCicom, codChecklist, 'excluir itens');
    const res = await this.executions.excluirItemExecucao(
      codCicom,
      codChecklist,
      codItemCategoria,
    );
    if (!res.deleted) {
      throw new AppError(404, 'ITEM_NAO_ENCONTRADO', 'Item da execução não encontrado.');
    }

    for (const foto of res.fotosRemovidas) {
      await this.storage.delete(foto.chave);
    }
  }

  async concluirChecklist(codCicom: number, codChecklist: number): Promise<ChecklistDetalhado> {
    const atual = await this.executions.obterChecklistDetalhado(codCicom, codChecklist);
    if (!atual) {
      throw new AppError(404, 'CHECKLIST_NAO_ENCONTRADO', 'Checklist não encontrado.');
    }

    const validacao = validarConclusaoChecklist(atual, atual.categorias);
    if (!validacao.podeConcluir) {
      throw new AppError(
        422,
        'PENDENCIAS_CONCLUSAO',
        validacao.motivosBloqueio[0] ?? 'Não foi possível concluir o checklist.',
        {
          itens_pendentes_foto: validacao.itensPendentesFoto,
          itens_pendentes_resposta: validacao.itensPendentesResposta,
          motivos: validacao.motivosBloqueio,
        },
      );
    }

    const concluido = await this.executions.atualizarChecklist(codCicom, codChecklist, {
      situacao: 'CONCLUIDO',
      data_conclusao: new Date().toISOString(),
    });
    if (!concluido) {
      throw new AppError(404, 'CHECKLIST_NAO_ENCONTRADO', 'Checklist não encontrado.');
    }
    return concluido;
  }

  async cancelarChecklist(codCicom: number, codChecklist: number): Promise<ChecklistDetalhado> {
    const atual = await this.executions.obterChecklistDetalhado(codCicom, codChecklist);
    if (!atual) {
      throw new AppError(404, 'CHECKLIST_NAO_ENCONTRADO', 'Checklist não encontrado.');
    }
    if (atual.situacao === 'IMPORTADO' || atual.situacao === 'CONCLUIDO') {
      throw new AppError(
        409,
        'NAO_CANCELAVEL',
        `Checklist na situação ${atual.situacao} não pode ser cancelado.`,
      );
    }

    const cancelado = await this.executions.atualizarChecklist(codCicom, codChecklist, {
      situacao: 'CANCELADO',
      token_acesso_hash: null,
      expira_acesso_em: null,
    });
    if (!cancelado) {
      throw new AppError(404, 'CHECKLIST_NAO_ENCONTRADO', 'Checklist não encontrado.');
    }
    return cancelado;
  }
}

