import {
  LIMITE_FOTOS_EXTRAS_CLIENTE,
  isChecklistEditavel,
  isItemFotoObrigatoria,
  isTokenPublicoAtivo,
  type ChecklistDetalhado,
  type FinalizarPublicoInput,
  type FotoChecklist,
  type PublicChecklistView,
} from '@checklist/shared';
import { AppError } from '../errors/app-error.js';
import type {
  ChecklistExecutionRepository,
  LicenseRepository,
} from '../repositories/contracts.js';
import type { ChecklistExecutionService } from './checklist-execution.service.js';
import type { AdicionarFotoInput, ChecklistPhotoService } from './checklist-photo.service.js';
import type { TokenService } from './token.service.js';

/**
 * Responsabilidade única: gestão de links externos e fluxo público do cliente final
 * (geração/revogação de token, visualização simplificada, fotos obrigatórias + extras e finalização).
 */
export class PublicChecklistService {
  constructor(
    private readonly licenses: LicenseRepository,
    private readonly executions: ChecklistExecutionRepository,
    private readonly executionService: ChecklistExecutionService,
    private readonly photoService: ChecklistPhotoService,
    private readonly tokens: TokenService,
  ) {}

  async gerarNovoLinkCliente(codCicom: number, codChecklist: number, expiraEmHoras = 72) {
    const atual = await this.executions.obterChecklistDetalhado(codCicom, codChecklist);
    if (!atual) {
      throw new AppError(404, 'CHECKLIST_NAO_ENCONTRADO', 'Checklist não encontrado.');
    }
    if (!isChecklistEditavel(atual.situacao)) {
      throw new AppError(
        409,
        'CHECKLIST_BLOQUEADO',
        'Não é possível gerar link público para checklist já concluído/cancelado/importado.',
      );
    }

    const { token, hash } = this.tokens.generate();
    const expiraAcessoEm = new Date(Date.now() + expiraEmHoras * 60 * 60 * 1000).toISOString();

    await this.executions.atualizarChecklist(codCicom, codChecklist, {
      tipo_checklist: 'APENAS_FOTOS',
      situacao: 'AGUARDANDO_CLIENTE',
      token_acesso_hash: hash,
      expira_acesso_em: expiraAcessoEm,
    });

    return {
      token,
      url_relativa: `/publico/fotos/${token}`,
      expira_acesso_em: expiraAcessoEm,
    };
  }

  async revogarLinkCliente(codCicom: number, codChecklist: number): Promise<void> {
    const atual = await this.executions.obterChecklistDetalhado(codCicom, codChecklist);
    if (!atual) {
      throw new AppError(404, 'CHECKLIST_NAO_ENCONTRADO', 'Checklist não encontrado.');
    }

    await this.executions.atualizarChecklist(codCicom, codChecklist, {
      token_acesso_hash: null,
      expira_acesso_em: null,
      situacao: atual.situacao === 'AGUARDANDO_CLIENTE' ? 'EM_ANDAMENTO' : atual.situacao,
    });
  }

  private async mapPublicView(detalhado: ChecklistDetalhado): Promise<PublicChecklistView> {
    const licenca = await this.licenses.obterLicencaModulo(detalhado.cod_cicom);
    const itensFoto = detalhado.categorias.flatMap((cat) =>
      cat.itens
        .filter((item) => isItemFotoObrigatoria(item))
        .map((item) => ({
          cod_item_categoria: item.cod_item_categoria,
          categoria_titulo: cat.titulo,
          descricao: item.descricao,
          ordem: item.ordem,
          foto_obrigatoria: item.foto_obrigatoria,
          fotos: item.fotos,
        })),
    );

    return {
      cod_checklist: detalhado.cod_checklist,
      oficina_nome: licenca?.oficina_nome ?? `Oficina #${detalhado.cod_cicom}`,
      veiculo_modelo:
        detalhado.veiculo?.marca_modelo ?? `Veículo #${detalhado.cod_veiculo_cliente}`,
      veiculo_placa: detalhado.veiculo?.placa ?? '',
      situacao: detalhado.situacao,
      expira_acesso_em: detalhado.expira_acesso_em,
      observacao: detalhado.observacao,
      itens_foto: itensFoto,
      fotos_livres: detalhado.fotos_livres,
      limite_fotos_extras: LIMITE_FOTOS_EXTRAS_CLIENTE,
      progresso: detalhado.progresso,
    };
  }

  private async obterChecklistPublicoAtivo(token: string): Promise<ChecklistDetalhado> {
    const hash = this.tokens.hash(token);
    const checklist = await this.executions.obterChecklistPorTokenHash(hash);
    if (!checklist) {
      throw new AppError(
        404,
        'TOKEN_INVALIDO',
        'Link público não encontrado, inválido ou revogado.',
      );
    }

    const statusToken = isTokenPublicoAtivo(checklist);
    if (!statusToken.ativo) {
      const statusHttp =
        checklist.situacao === 'CONCLUIDO' || checklist.situacao === 'IMPORTADO' ? 409 : 410;
      throw new AppError(statusHttp, 'TOKEN_INATIVO', statusToken.motivo ?? 'Link inativo.');
    }
    return checklist;
  }

  async obterPublicoPorToken(token: string): Promise<PublicChecklistView> {
    const hash = this.tokens.hash(token);
    const checklist = await this.executions.obterChecklistPorTokenHash(hash);
    if (!checklist) {
      throw new AppError(
        404,
        'TOKEN_INVALIDO',
        'Link público não encontrado, inválido ou revogado.',
      );
    }
    return this.mapPublicView(checklist);
  }

  async adicionarFotoPublica(token: string, params: AdicionarFotoInput): Promise<FotoChecklist> {
    const checklist = await this.obterChecklistPublicoAtivo(token);
    const isFotoExtra =
      params.cod_item_categoria === null ||
      params.cod_item_categoria === undefined ||
      params.cod_item_categoria === -1;

    if (isFotoExtra && checklist.fotos_livres.length >= LIMITE_FOTOS_EXTRAS_CLIENTE) {
      throw new AppError(
        422,
        'LIMITE_FOTOS_EXTRAS',
        `Limite máximo de ${LIMITE_FOTOS_EXTRAS_CLIENTE} fotos adicionais atingido.`,
      );
    }

    return this.photoService.adicionarFoto(checklist.cod_cicom, checklist.cod_checklist, params);
  }

  async atualizarFotoPublica(
    token: string,
    codFotoChecklist: number,
    descricao: string | null,
  ): Promise<FotoChecklist> {
    const checklist = await this.obterChecklistPublicoAtivo(token);
    return this.photoService.atualizarFoto(
      checklist.cod_cicom,
      checklist.cod_checklist,
      codFotoChecklist,
      descricao,
    );
  }

  async removerFotoPublica(token: string, codFotoChecklist: number): Promise<void> {
    const checklist = await this.obterChecklistPublicoAtivo(token);
    return this.photoService.removerFoto(
      checklist.cod_cicom,
      checklist.cod_checklist,
      codFotoChecklist,
    );
  }

  async finalizarPublico(
    token: string,
    input: FinalizarPublicoInput,
  ): Promise<PublicChecklistView> {
    const checklist = await this.obterChecklistPublicoAtivo(token);

    if (input.observacao !== undefined) {
      await this.executions.atualizarChecklist(checklist.cod_cicom, checklist.cod_checklist, {
        observacao: input.observacao ?? null,
      });
    }

    const concluido = await this.executionService.concluirChecklist(
      checklist.cod_cicom,
      checklist.cod_checklist,
    );
    return this.mapPublicView(concluido);
  }
}

