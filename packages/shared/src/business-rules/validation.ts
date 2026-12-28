import type {
  CategoriaComItens,
  Checklist,
  FotoChecklist,
  ItemCategoriaChecklist,
  ItemComFotos,
  ProgressoChecklist,
  SituacaoChecklist,
  TipoRespostaExecucao,
  TipoRespostaItem,
} from '../types/database.js';

export const DIAS_RETENCAO_CHECKLIST = 10;
export const LIMITE_FOTOS_EXTRAS_CLIENTE = 5;
const MS_POR_DIA = 24 * 60 * 60 * 1000;

const RESPOSTAS_SIM_NAO = new Set(['SIM', 'NAO']);
const RESPOSTAS_CONFORME = new Set(['OK', 'ATENCAO', 'CRITICO', 'NA']);

export interface ValidacaoRespostaResultado {
  valida: boolean;
  normalizada: string | null;
  motivo?: string;
}

export type ValidadorTipoRespostaFn = (texto: string) => ValidacaoRespostaResultado;

/**
 * Estratégias de validação por tipo de resposta (Open/Closed Principle):
 * novos tipos podem ser adicionados no mapa sem alterar a função orquestradora.
 */
export const VALIDADORES_TIPO_RESPOSTA: Record<TipoRespostaItem, ValidadorTipoRespostaFn> = {
  SIM_NAO: (texto) => {
    const upper = texto.toUpperCase();
    if (!RESPOSTAS_SIM_NAO.has(upper)) {
      return {
        valida: false,
        normalizada: null,
        motivo: 'Itens Sim/Não aceitam apenas SIM ou NAO.',
      };
    }
    return { valida: true, normalizada: upper };
  },
  CONFORME_NAO_CONFORME: (texto) => {
    const upper = texto.toUpperCase();
    if (!RESPOSTAS_CONFORME.has(upper)) {
      return {
        valida: false,
        normalizada: null,
        motivo: 'Itens de avaliação aceitam apenas OK, ATENCAO, CRITICO ou NA.',
      };
    }
    return { valida: true, normalizada: upper };
  },
  TEXTO: (texto) => {
    if (texto.length > 1000) {
      return {
        valida: false,
        normalizada: null,
        motivo: 'Respostas de texto livre têm limite máximo de 1.000 caracteres.',
      };
    }
    return { valida: true, normalizada: texto };
  },
  FOTO: () => ({
    valida: false,
    normalizada: null,
    motivo: 'Itens do tipo foto aceitam apenas imagens, não respostas textuais.',
  }),
};

/**
 * Verifica se o checklist possui vínculo efetivo com OS ou Orçamento.
 * NULL ou -1 indica ausência de vínculo.
 */
export function hasVinculoOsOuOrcamento(
  checklist: Pick<Checklist, 'cod_os' | 'cod_orcamento'>,
): boolean {
  const temOs = checklist.cod_os !== null && checklist.cod_os !== undefined && checklist.cod_os > 0;
  const temOrcamento =
    checklist.cod_orcamento !== null &&
    checklist.cod_orcamento !== undefined &&
    checklist.cod_orcamento > 0;
  return temOs || temOrcamento;
}

/**
 * Todo item com foto_obrigatoria = 'S' ou tipo_resposta = 'FOTO'
 * exige pelo menos 1 foto vinculada para concluir.
 */
export function isItemFotoObrigatoria(
  item: Pick<ItemCategoriaChecklist, 'foto_obrigatoria' | 'tipo_resposta'>,
): boolean {
  return item.foto_obrigatoria === 'S' || item.tipo_resposta === 'FOTO';
}

/**
 * Fotos livres possuem cod_item_categoria NULL ou -1 e não bloqueiam conclusão.
 */
export function isFotoLivre(foto: Pick<FotoChecklist, 'cod_item_categoria'>): boolean {
  return (
    foto.cod_item_categoria === null ||
    foto.cod_item_categoria === undefined ||
    foto.cod_item_categoria === -1
  );
}

/**
 * Checklists CONCLUIDO, IMPORTADO ou CANCELADO ficam travados para edição.
 */
export function isChecklistEditavel(situacao: SituacaoChecklist): boolean {
  return (
    situacao === 'RASCUNHO' ||
    situacao === 'EM_ANDAMENTO' ||
    situacao === 'AGUARDANDO_CLIENTE'
  );
}

/**
 * Valida se uma resposta informada é compatível com o tipo_resposta do item.
 * Delega ao mapa extensível VALIDADORES_TIPO_RESPOSTA (Open/Closed Principle).
 */
export function validarRespostaPorTipo(
  tipoResposta: TipoRespostaExecucao,
  resposta: string | null | undefined,
  estrategias: Record<TipoRespostaItem, ValidadorTipoRespostaFn> = VALIDADORES_TIPO_RESPOSTA,
): ValidacaoRespostaResultado {
  const texto = resposta?.trim() ?? '';

  if (!texto) {
    return { valida: true, normalizada: null };
  }

  if (tipoResposta === null) {
    if (texto.length > 1000) {
      return { valida: false, normalizada: null, motivo: 'Limite de 1.000 caracteres excedido.' };
    }
    return { valida: true, normalizada: texto };
  }

  const validator = estrategias[tipoResposta];
  if (!validator) {
    return { valida: false, normalizada: null, motivo: 'Tipo de resposta não suportado.' };
  }

  return validator(texto);
}

/**
 * No link público, somente checklists APENAS_FOTOS em AGUARDANDO_CLIENTE
 * com token ativo (não revogado e dentro do prazo) aceitam envio de fotos e finalização.
 */
export function isTokenPublicoAtivo(
  checklist: Pick<
    Checklist,
    'tipo_checklist' | 'situacao' | 'expira_acesso_em' | 'token_acesso_hash'
  >,
  agora: Date = new Date(),
): { ativo: boolean; motivo?: string } {
  if (!checklist.token_acesso_hash) {
    return { ativo: false, motivo: 'Este link foi revogado pela oficina.' };
  }
  if (checklist.tipo_checklist !== 'APENAS_FOTOS') {
    return { ativo: false, motivo: 'Checklist não está configurado no modo de fotos.' };
  }
  if (checklist.situacao === 'CONCLUIDO' || checklist.situacao === 'IMPORTADO') {
    return {
      ativo: false,
      motivo: 'Este checklist já foi finalizado e não aceita mais edições.',
    };
  }
  if (checklist.situacao === 'CANCELADO') {
    return { ativo: false, motivo: 'Este checklist foi cancelado e não pode ser preenchido.' };
  }
  if (checklist.situacao !== 'AGUARDANDO_CLIENTE') {
    return { ativo: false, motivo: 'Link público indisponível para esta situação.' };
  }
  if (checklist.expira_acesso_em) {
    const expira = new Date(checklist.expira_acesso_em);
    if (!Number.isNaN(expira.getTime()) && expira.getTime() < agora.getTime()) {
      return { ativo: false, motivo: 'O link público expirou.' };
    }
  }
  return { ativo: true };
}

export interface ItemPendenteFoto {
  cod_item_categoria: number;
  categoria_titulo: string;
  descricao: string;
}

export interface ItemPendenteResposta {
  cod_item_categoria: number;
  categoria_titulo: string;
  descricao: string;
  tipo_resposta: NonNullable<TipoRespostaExecucao>;
}

export interface ResultadoValidacaoConclusao {
  podeConcluir: boolean;
  itensPendentesFoto: ItemPendenteFoto[];
  itensPendentesResposta: ItemPendenteResposta[];
  motivosBloqueio: string[];
}

/**
 * Valida se o checklist atende a todos os critérios para ser concluído:
 * 1. Todos os itens com foto obrigatória possuem pelo menos 1 foto vinculada.
 * 2. Em checklists completos, todos os itens com tipo_resposta configurado
 *    (SIM_NAO, CONFORME_NAO_CONFORME, TEXTO) possuem resposta válida.
 *    Itens com tipo_resposta = NULL são informativos e não exigem resposta.
 */
export function validarConclusaoChecklist(
  checklist: Pick<Checklist, 'situacao' | 'cod_veiculo_cliente' | 'tipo_checklist'>,
  categorias: CategoriaComItens[],
): ResultadoValidacaoConclusao {
  const motivosBloqueio: string[] = [];
  const itensPendentesFoto: ItemPendenteFoto[] = [];
  const itensPendentesResposta: ItemPendenteResposta[] = [];

  if (!isChecklistEditavel(checklist.situacao)) {
    motivosBloqueio.push(
      `Checklist na situação ${checklist.situacao} não pode ser concluído novamente.`,
    );
  }

  if (!checklist.cod_veiculo_cliente || checklist.cod_veiculo_cliente <= 0) {
    motivosBloqueio.push('Vínculo obrigatório com veículo do cliente ausente.');
  }

  const validarRespostasAvaliacao = checklist.tipo_checklist !== 'APENAS_FOTOS';

  for (const categoria of categorias) {
    for (const item of categoria.itens) {
      if (isItemFotoObrigatoria(item)) {
        const fotosDoItem = (item.fotos ?? []).filter(
          (f) => f.cod_item_categoria === item.cod_item_categoria,
        );
        if (fotosDoItem.length === 0) {
          itensPendentesFoto.push({
            cod_item_categoria: item.cod_item_categoria,
            categoria_titulo: categoria.titulo,
            descricao: item.descricao,
          });
        }
      }

      if (
        validarRespostasAvaliacao &&
        item.tipo_resposta !== null &&
        item.tipo_resposta !== 'FOTO'
      ) {
        const check = validarRespostaPorTipo(item.tipo_resposta, item.resposta);
        if (!check.valida || !check.normalizada) {
          itensPendentesResposta.push({
            cod_item_categoria: item.cod_item_categoria,
            categoria_titulo: categoria.titulo,
            descricao: item.descricao,
            tipo_resposta: item.tipo_resposta,
          });
        }
      }
    }
  }

  if (itensPendentesFoto.length > 0) {
    motivosBloqueio.push(
      `Faltam ${itensPendentesFoto.length} foto(s) obrigatória(s) antes de concluir o checklist.`,
    );
  }

  if (itensPendentesResposta.length > 0) {
    motivosBloqueio.push(
      `Faltam ${itensPendentesResposta.length} item(ns) sem resposta válida antes de concluir o checklist.`,
    );
  }

  return {
    podeConcluir: motivosBloqueio.length === 0,
    itensPendentesFoto,
    itensPendentesResposta,
    motivosBloqueio,
  };
}

/**
 * Verifica se o checklist está elegível para importação no MECAUTO / AUTOSERV.
 * Exige situacao = 'CONCLUIDO' e ausência de vínculo com OS ou Orçamento.
 */
export function isElegivelParaImportacao(
  checklist: Pick<Checklist, 'situacao' | 'cod_os' | 'cod_orcamento'>,
): boolean {
  return checklist.situacao === 'CONCLUIDO' && !hasVinculoOsOuOrcamento(checklist);
}

/**
 * Exclusão automática após o prazo de retenção (10 dias):
 * Somente checklists não concluídos (não CONCLUIDO e não IMPORTADO)
 * e sem vínculo com orçamento ou ordem de serviço.
 */
export function isElegivelParaExclusaoAutomatica(
  checklist: Pick<Checklist, 'criado_em' | 'cod_os' | 'cod_orcamento' | 'situacao'>,
  agora: Date = new Date(),
  diasRetencao: number = DIAS_RETENCAO_CHECKLIST,
): boolean {
  if (checklist.situacao === 'CONCLUIDO' || checklist.situacao === 'IMPORTADO') {
    return false;
  }

  if (hasVinculoOsOuOrcamento(checklist)) {
    return false;
  }

  const criadoEm = new Date(checklist.criado_em);
  if (Number.isNaN(criadoEm.getTime())) {
    return false;
  }

  const idadeMs = agora.getTime() - criadoEm.getTime();
  return idadeMs > diasRetencao * MS_POR_DIA;
}

/**
 * Calcula quantos dias restam antes da exclusão automática.
 * Retorna null se o checklist está protegido (concluído/importado ou vinculado a OS/Orçamento).
 */
export function calcularDiasParaExpiracao(
  checklist: Pick<Checklist, 'criado_em' | 'cod_os' | 'cod_orcamento' | 'situacao'>,
  agora: Date = new Date(),
  diasRetencao: number = DIAS_RETENCAO_CHECKLIST,
): number | null {
  if (checklist.situacao === 'CONCLUIDO' || checklist.situacao === 'IMPORTADO') {
    return null;
  }
  if (hasVinculoOsOuOrcamento(checklist)) {
    return null;
  }

  const criadoEm = new Date(checklist.criado_em);
  if (Number.isNaN(criadoEm.getTime())) {
    return null;
  }

  const expiraEmMs = criadoEm.getTime() + diasRetencao * MS_POR_DIA;
  const restanteMs = expiraEmMs - agora.getTime();
  return Math.max(0, Math.ceil(restanteMs / MS_POR_DIA));
}

/**
 * Calcula estatísticas de progresso para o cabeçalho da execução e cards do Dashboard.
 */
export function calcularProgressoChecklist(
  categorias: Array<{ itens: ItemComFotos[] }>,
  fotosLivres: FotoChecklist[] = [],
): ProgressoChecklist {
  let totalItens = 0;
  let itensRespondidos = 0;
  let totalFotosObrigatorias = 0;
  let fotosObrigatoriasEnviadas = 0;
  let totalFotosVinculadas = 0;

  for (const cat of categorias) {
    for (const item of cat.itens) {
      const fotosItem = item.fotos ?? [];
      totalFotosVinculadas += fotosItem.length;

      const exigeFoto = isItemFotoObrigatoria(item);
      if (exigeFoto) {
        totalFotosObrigatorias += 1;
        if (fotosItem.length > 0) {
          fotosObrigatoriasEnviadas += 1;
        }
      }

      if (item.tipo_resposta !== null) {
        totalItens += 1;
        const respondido =
          item.tipo_resposta === 'FOTO'
            ? fotosItem.length > 0
            : Boolean(item.resposta && item.resposta.trim().length > 0);
        if (respondido) {
          itensRespondidos += 1;
        }
      }
    }
  }

  const totalFotosLivres = fotosLivres.filter(isFotoLivre).length;
  const totalBase = totalItens > 0 ? totalItens : totalFotosObrigatorias;
  const concluidosBase = totalItens > 0 ? itensRespondidos : fotosObrigatoriasEnviadas;
  const percentual = totalBase > 0 ? Math.round((concluidosBase / totalBase) * 100) : 0;

  return {
    total_itens: totalItens,
    itens_respondidos: itensRespondidos,
    total_fotos_obrigatorias: totalFotosObrigatorias,
    fotos_obrigatorias_enviadas: fotosObrigatoriasEnviadas,
    total_fotos_livres: totalFotosLivres,
    total_fotos: totalFotosVinculadas + totalFotosLivres,
    percentual,
  };
}
