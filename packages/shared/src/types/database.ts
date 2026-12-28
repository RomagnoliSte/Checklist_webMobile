/**
 * Tipos e Interfaces TypeScript espelhando a modelagem de dados
 * do módulo Checklist Veicular (MECAUTO / AUTOSERV).
 */

export type TipoVeiculo = 'CARRO' | 'MOTO' | 'CAMINHAO' | 'UTILITARIO' | 'OUTRO';

/** Tipos de resposta aceitos nos modelos e itens */
export type TipoRespostaItem =
  | 'SIM_NAO'
  | 'CONFORME_NAO_CONFORME'
  | 'FOTO'
  | 'TEXTO';

/** Na execução, tipo_resposta pode ser NULL (item informativo/visual) */
export type TipoRespostaExecucao = TipoRespostaItem | null;

/** Frações pré-definidas do nível de combustível */
export type NivelCombustivel = 'RESERVA' | '1/4' | '1/2' | '3/4' | 'CHEIO';

export const NIVEIS_COMBUSTIVEL: readonly NivelCombustivel[] = [
  'RESERVA',
  '1/4',
  '1/2',
  '3/4',
  'CHEIO',
] as const;

export type SituacaoChecklist =
  | 'RASCUNHO'
  | 'EM_ANDAMENTO'
  | 'AGUARDANDO_CLIENTE'
  | 'CONCLUIDO'
  | 'IMPORTADO'
  | 'CANCELADO';

/** Modo de execução: COMPLETO (oficina) ou APENAS_FOTOS (link público do cliente final) */
export type TipoChecklist = 'COMPLETO' | 'APENAS_FOTOS';

/** Finalidade imutável da execução (apenas ENTRADA ou SAIDA) */
export type FinalidadeChecklist = 'ENTRADA' | 'SAIDA';

export type FlagSimNao = 'S' | 'N';

export type SistemaOrigem = 'MECAUTO' | 'AUTOSERV';

/** Respostas válidas para CONFORME_NAO_CONFORME */
export type RespostaInspecaoPadrao = 'OK' | 'ATENCAO' | 'CRITICO' | 'NA';

/** Respostas válidas para SIM_NAO */
export type RespostaSimNao = 'SIM' | 'NAO';

// ============================================================================
// 1. TABELAS DE MODELO (Templates configurados por cod_cicom)
// ============================================================================

export interface ModeloChecklist {
  cod_cicom: number;
  cod_modelo_checklist: number;
  nome: string;
  descricao: string | null;
  tipo_veiculo: TipoVeiculo;
  tipo_checklist: TipoChecklist;
  criado_em: string;
  atualizado_em: string;
}

export interface ModeloCategoriaChecklist {
  cod_cicom: number;
  cod_modelo_categoria: number;
  cod_modelo_checklist: number;
  titulo: string;
  ordem: number;
  criado_em: string;
  atualizado_em: string;
}

export interface ModeloItemChecklist {
  cod_cicom: number;
  cod_modelo_item: number;
  cod_modelo_categoria: number;
  descricao: string;
  tipo_resposta: TipoRespostaItem;
  foto_obrigatoria: FlagSimNao;
  ordem: number;
  criado_em: string;
  atualizado_em: string;
}

export interface ModeloCategoriaComItens extends ModeloCategoriaChecklist {
  itens: ModeloItemChecklist[];
}

export interface ModeloChecklistCompleto extends ModeloChecklist {
  categorias: ModeloCategoriaComItens[];
}

// ============================================================================
// 2. TABELAS DE EXECUÇÃO (Réplica do modelo + itens/categorias manuais)
// ============================================================================

export interface Checklist {
  cod_cicom: number;
  cod_checklist: number;
  cod_modelo_checklist: number;
  cod_checklist_origem: number | null;
  cod_cliente: number;
  cod_veiculo_cliente: number;
  tipo_checklist: TipoChecklist;
  situacao: SituacaoChecklist;
  cod_os: number | null;
  cod_orcamento: number | null;
  km_atual: number | null;
  nivel_combustivel: NivelCombustivel | null;
  cod_profissional: number | null;
  observacao: string | null;
  finalidade: FinalidadeChecklist;
  data_conclusao: string | null;
  token_acesso_hash: string | null;
  expira_acesso_em: string | null;
  criado_em: string;
  atualizado_em: string;
}

export interface CategoriaChecklist {
  cod_cicom: number;
  cod_categoria_checklist: number;
  /** NULL quando adicionada manualmente durante a execução */
  cod_modelo_categoria: number | null;
  cod_checklist: number;
  titulo: string;
  ordem: number;
  criado_em: string;
  atualizado_em: string;
}

export interface ItemCategoriaChecklist {
  cod_cicom: number;
  cod_item_categoria: number;
  /** NULL quando adicionado manualmente durante a execução */
  cod_modelo_item: number | null;
  cod_categoria_checklist: number;
  descricao: string;
  /** NULL indica item apenas informativo/visual (sem obrigatoriedade de resposta) */
  tipo_resposta: TipoRespostaExecucao;
  resposta: string | null;
  foto_obrigatoria: FlagSimNao;
  ordem: number;
  observacao: string | null;
  criado_em: string;
  atualizado_em: string;
}

export interface FotoChecklist {
  cod_cicom: number;
  cod_foto_checklist: number;
  cod_checklist: number;
  /** NULL ou -1 indica foto livre / avaria */
  cod_item_categoria: number | null;
  chave: string;
  extensao: string;
  descricao: string | null;
  /** URL assinada ou resolvida para exibição no cliente Web/Mobile */
  url?: string;
  criado_em: string;
  atualizado_em: string;
}

// ============================================================================
// 3. DTOs DE DOMÍNIO E INTEGRAÇÃO (MECAUTO / AUTOSERV)
// ============================================================================

export interface VeiculoResumo {
  cod_veiculo_cliente: number;
  placa: string;
  marca_modelo: string;
  ano?: number | null;
  cor?: string | null;
}

export interface ClienteResumo {
  cod_cliente: number;
  nome: string;
  telefone?: string | null;
}

export interface VeiculoClienteCadastro {
  veiculo: VeiculoResumo;
  cliente: ClienteResumo;
}

export interface ItemComFotos extends ItemCategoriaChecklist {
  fotos: FotoChecklist[];
}

export interface CategoriaComItens extends CategoriaChecklist {
  itens: ItemComFotos[];
}

export interface ProgressoChecklist {
  total_itens: number;
  itens_respondidos: number;
  total_fotos_obrigatorias: number;
  fotos_obrigatorias_enviadas: number;
  total_fotos_livres: number;
  total_fotos: number;
  percentual: number;
}

export interface ChecklistDetalhado extends Checklist {
  veiculo?: VeiculoResumo;
  cliente?: ClienteResumo;
  modelo_nome?: string;
  categorias: CategoriaComItens[];
  fotos_livres: FotoChecklist[];
  progresso: ProgressoChecklist;
  dias_para_expiracao: number | null;
}

export interface ChecklistResumoCard {
  cod_cicom: number;
  cod_checklist: number;
  cod_modelo_checklist: number;
  cod_cliente: number;
  cod_veiculo_cliente: number;
  cliente_nome: string;
  veiculo_modelo: string;
  veiculo_placa: string;
  finalidade: FinalidadeChecklist;
  tipo_checklist: TipoChecklist;
  situacao: SituacaoChecklist;
  cod_os: number | null;
  cod_orcamento: number | null;
  progresso: ProgressoChecklist;
  dias_para_expiracao: number | null;
  criado_em: string;
  atualizado_em: string;
}

/**
 * Payload público retornado ao cliente final no link APENAS_FOTOS.
 * Nunca expõe token_acesso_hash nem dados técnicos internos (km_atual, nivel_combustivel).
 */
export interface PublicChecklistView {
  cod_checklist: number;
  oficina_nome: string;
  veiculo_modelo: string;
  veiculo_placa: string;
  situacao: SituacaoChecklist;
  expira_acesso_em: string | null;
  observacao: string | null;
  itens_foto: Array<{
    cod_item_categoria: number;
    categoria_titulo: string;
    descricao: string;
    ordem: number;
    foto_obrigatoria: FlagSimNao;
    fotos: FotoChecklist[];
  }>;
  /** Fotos avulsas/extras opcionais enviadas pelo cliente (limite padrão: 5) */
  fotos_livres: FotoChecklist[];
  limite_fotos_extras: number;
  progresso: ProgressoChecklist;
}

/** Licença do módulo Checklist Online da empresa */
export interface ModuloChecklistAcesso {
  cod_cicom: number;
  oficina_nome: string;
  modulo_checklist_ativo: boolean;
  sistemas_ativos: SistemaOrigem[];
}

export interface ApiErrorResponse {
  code: string;
  message: string;
  details?: unknown;
}

export interface PaginatedResponse<T> {
  items: T[];
  total: number;
  page: number;
  page_size: number;
}

export interface LimpezaRetencaoResultado {
  executado_em: string;
  checklists_excluidos: number;
  fotos_removidas_storage: number;
}
