import type {
  CategoriaChecklist,
  Checklist,
  ChecklistDetalhado,
  ChecklistResumoCard,
  CriarModeloChecklistInput,
  FotoChecklist,
  ItemCategoriaChecklist,
  ListarChecklistsQuery,
  ModeloChecklistCompleto,
  ModuloChecklistAcesso,
  PaginatedResponse,
  ResolverVeiculoClienteInput,
  VeiculoClienteCadastro,
} from '@checklist/shared';

export interface CreateChecklistPersistenceInput {
  cod_cicom: number;
  modelo: ModeloChecklistCompleto;
  cod_checklist_origem: number | null;
  cod_cliente: number;
  cod_veiculo_cliente: number;
  tipo_checklist: Checklist['tipo_checklist'];
  situacao: Checklist['situacao'];
  cod_os: number | null;
  cod_orcamento: number | null;
  km_atual: number | null;
  nivel_combustivel: Checklist['nivel_combustivel'];
  cod_profissional: number | null;
  observacao: string | null;
  finalidade: Checklist['finalidade'];
  token_acesso_hash: string | null;
  expira_acesso_em: string | null;
}

/**
 * Interfaces segregadas por responsabilidade (Interface Segregation Principle):
 * cada serviço/middleware depende apenas do recorte que realmente utiliza.
 */

export interface LicenseRepository {
  obterLicencaModulo(codCicom: number): Promise<ModuloChecklistAcesso | null>;
}

export interface VehicleRepository {
  buscarVeiculoPorPlaca(codCicom: number, placa: string): Promise<VeiculoClienteCadastro | null>;
  resolverOuCadastrarVeiculo(
    codCicom: number,
    input: ResolverVeiculoClienteInput,
  ): Promise<VeiculoClienteCadastro>;
}

export interface TemplateRepository {
  listarModelos(codCicom: number): Promise<ModeloChecklistCompleto[]>;
  obterModelo(codCicom: number, codModeloChecklist: number): Promise<ModeloChecklistCompleto | null>;
  criarModelo(codCicom: number, input: CriarModeloChecklistInput): Promise<ModeloChecklistCompleto>;
  atualizarModelo(
    codCicom: number,
    codModeloChecklist: number,
    input: CriarModeloChecklistInput,
  ): Promise<ModeloChecklistCompleto | null>;
  excluirModelo(
    codCicom: number,
    codModeloChecklist: number,
  ): Promise<{ deleted: boolean; inUse?: boolean }>;
}

export interface ChecklistExecutionRepository {
  clonarModeloParaChecklist(input: CreateChecklistPersistenceInput): Promise<ChecklistDetalhado>;
  listarChecklists(
    codCicom: number,
    query: ListarChecklistsQuery,
  ): Promise<PaginatedResponse<ChecklistResumoCard>>;
  obterChecklistDetalhado(
    codCicom: number,
    codChecklist: number,
  ): Promise<ChecklistDetalhado | null>;
  obterChecklistPorTokenHash(tokenHash: string): Promise<ChecklistDetalhado | null>;
  atualizarChecklist(
    codCicom: number,
    codChecklist: number,
    patch: Partial<Checklist>,
  ): Promise<ChecklistDetalhado | null>;
  atualizarItem(
    codCicom: number,
    codChecklist: number,
    codItemCategoria: number,
    patch: Partial<Pick<ItemCategoriaChecklist, 'resposta' | 'observacao'>>,
  ): Promise<ItemCategoriaChecklist | null>;
  adicionarCategoriaExecucao(
    codCicom: number,
    codChecklist: number,
    input: { titulo: string; ordem: number },
  ): Promise<CategoriaChecklist>;
  atualizarCategoriaExecucao(
    codCicom: number,
    codChecklist: number,
    codCategoria: number,
    patch: { titulo?: string; ordem?: number },
  ): Promise<CategoriaChecklist | null>;
  excluirCategoriaExecucao(
    codCicom: number,
    codChecklist: number,
    codCategoria: number,
  ): Promise<{ deleted: boolean; fotosRemovidas: FotoChecklist[] }>;
  adicionarItemExecucao(
    codCicom: number,
    codChecklist: number,
    codCategoria: number,
    input: {
      descricao: string;
      tipo_resposta: ItemCategoriaChecklist['tipo_resposta'];
      foto_obrigatoria: ItemCategoriaChecklist['foto_obrigatoria'];
      ordem: number;
    },
  ): Promise<ItemCategoriaChecklist>;
  atualizarItemExecucaoConfig(
    codCicom: number,
    codChecklist: number,
    codItemCategoria: number,
    patch: {
      descricao?: string;
      tipo_resposta?: ItemCategoriaChecklist['tipo_resposta'];
      foto_obrigatoria?: ItemCategoriaChecklist['foto_obrigatoria'];
      ordem?: number;
    },
  ): Promise<ItemCategoriaChecklist | null>;
  excluirItemExecucao(
    codCicom: number,
    codChecklist: number,
    codItemCategoria: number,
  ): Promise<{ deleted: boolean; fotosRemovidas: FotoChecklist[] }>;
}

export interface PhotoRepository {
  adicionarFoto(params: {
    cod_cicom: number;
    cod_checklist: number;
    cod_item_categoria: number | null;
    chave: string;
    extensao: string;
    descricao: string | null;
  }): Promise<FotoChecklist>;
  obterFoto(
    codCicom: number,
    codChecklist: number,
    codFotoChecklist: number,
  ): Promise<FotoChecklist | null>;
  atualizarFoto(
    codCicom: number,
    codChecklist: number,
    codFotoChecklist: number,
    patch: { descricao: string | null },
  ): Promise<FotoChecklist | null>;
  removerFoto(codCicom: number, codChecklist: number, codFotoChecklist: number): Promise<void>;
}

export interface RetentionRepository {
  listarElegiveisImportacao(
    codCicom: number,
    codVeiculoCliente: number,
  ): Promise<ChecklistResumoCard[]>;
  listarElegiveisExclusaoRetencao(
    agora: Date,
    diasRetencao: number,
  ): Promise<Array<{ checklist: Checklist; fotos: FotoChecklist[] }>>;
  excluirChecklistCascata(codCicom: number, codChecklist: number): Promise<void>;
}

/**
 * Contrato composto implementado pelos adapters completos de persistência (MySQL / File / Memory).
 */
export interface ChecklistRepository
  extends LicenseRepository,
    VehicleRepository,
    TemplateRepository,
    ChecklistExecutionRepository,
    PhotoRepository,
    RetentionRepository {}

