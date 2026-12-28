import type {
  ApiErrorResponse,
  CategoriaChecklist,
  ChecklistDetalhado,
  ChecklistResumoCard,
  FotoChecklist,
  ItemCategoriaChecklist,
  LimpezaRetencaoResultado,
  ModeloChecklistCompleto,
  ModuloChecklistAcesso,
  PaginatedResponse,
  PublicChecklistView,
  VeiculoClienteCadastro,
} from '../types/database.js';
import type {
  AtualizarCategoriaExecucaoInput,
  AtualizarChecklistCabecalhoInput,
  AtualizarFotoChecklistInput,
  AtualizarItemExecucaoConfigInput,
  CriarCategoriaExecucaoInput,
  CriarChecklistInput,
  CriarItemExecucaoInput,
  CriarModeloChecklistInput,
  FinalizarPublicoInput,
  ImportarChecklistInput,
  ListarChecklistsQuery,
  ResolverVeiculoClienteInput,
  ResponderItemChecklistInput,
} from '../schemas/checklist.schemas.js';

export interface ApiClientConfig {
  baseUrl: string;
  getAuthToken?: () => string | null | Promise<string | null>;
  getCodCicom?: () => number | null | Promise<number | null>;
  fetchImpl?: typeof fetch;
}

export class ChecklistApiError extends Error {
  readonly status: number;
  readonly code: string;
  readonly details?: unknown;

  constructor(status: number, payload: ApiErrorResponse) {
    super(payload.message);
    this.name = 'ChecklistApiError';
    this.status = status;
    this.code = payload.code;
    this.details = payload.details;
  }
}

export interface CriarChecklistResponse {
  checklist: ChecklistDetalhado;
  link_publico?: {
    token: string;
    url_relativa: string;
    expira_acesso_em: string | null;
  };
}

export interface UploadFotoPayload {
  file:
    | Blob
    | {
        uri: string;
        name: string;
        type: string;
        bytes?: () => Uint8Array | Promise<Uint8Array>;
      };
  fileName?: string;
  cod_item_categoria?: number | null;
  descricao?: string | null;
}

export function createChecklistApiClient(config: ApiClientConfig) {
  const fetchFn = config.fetchImpl ?? globalThis.fetch.bind(globalThis);
  const normalizedBase = config.baseUrl.replace(/\/+$/, '');

  async function request<T>(
    path: string,
    options: {
      method?: string;
      body?: unknown;
      formData?: FormData;
      query?: Record<string, string | number | boolean | undefined>;
      publicRoute?: boolean;
    } = {},
  ): Promise<T> {
    const url = new URL(`${normalizedBase}${path}`);
    if (options.query) {
      for (const [key, value] of Object.entries(options.query)) {
        if (value !== undefined && value !== '') {
          url.searchParams.set(key, String(value));
        }
      }
    }

    const headers: Record<string, string> = {
      Accept: 'application/json',
    };

    if (!options.publicRoute) {
      const token = config.getAuthToken ? await config.getAuthToken() : null;
      if (token) {
        headers.Authorization = `Bearer ${token}`;
      }
      const codCicom = config.getCodCicom ? await config.getCodCicom() : null;
      if (codCicom) {
        headers['x-cod-cicom'] = String(codCicom);
      }
    }

    let body: BodyInit | undefined;
    if (options.formData) {
      body = options.formData;
    } else if (options.body !== undefined) {
      headers['Content-Type'] = 'application/json';
      body = JSON.stringify(options.body);
    }

    const response = await fetchFn(url.toString(), {
      method: options.method ?? 'GET',
      headers,
      body,
    });

    if (response.status === 204) {
      return undefined as T;
    }

    const data = await response.json().catch(() => ({
      code: 'INVALID_RESPONSE',
      message: `Erro HTTP ${response.status}`,
    }));

    if (!response.ok) {
      throw new ChecklistApiError(response.status, {
        code: data?.code ?? 'HTTP_ERROR',
        message: data?.message ?? `Falha na requisição (${response.status})`,
        details: data?.details,
      });
    }

    return data as T;
  }

  function buildPhotoFormData(payload: UploadFotoPayload): FormData {
    const formData = new FormData();
    if (payload.file instanceof Blob) {
      formData.append('foto', payload.file, payload.fileName ?? 'foto.jpg');
    } else {
      formData.append('foto', payload.file as unknown as Blob);
    }
    if (payload.cod_item_categoria !== undefined && payload.cod_item_categoria !== null) {
      formData.append('cod_item_categoria', String(payload.cod_item_categoria));
    }
    if (payload.descricao) {
      formData.append('descricao', payload.descricao);
    }
    return formData;
  }

  return {
    /** Verifica status da licença do módulo Checklist Online */
    acesso: {
      verificarModulo: () => request<ModuloChecklistAcesso>('/api/v1/acesso/modulo-checklist'),
    },

    /** Consulta e cadastro rápido de veículo/cliente por placa */
    veiculos: {
      buscarPorPlaca: (placa: string) =>
        request<VeiculoClienteCadastro>('/api/v1/veiculos/buscar', {
          query: { placa },
        }),
      resolverOuCadastrar: (payload: ResolverVeiculoClienteInput) =>
        request<VeiculoClienteCadastro>('/api/v1/veiculos/resolver', {
          method: 'POST',
          body: payload,
        }),
    },

    /** CRUD de Modelos de Checklist */
    modelos: {
      listar: () => request<ModeloChecklistCompleto[]>('/api/v1/modelos'),
      obter: (codModeloChecklist: number) =>
        request<ModeloChecklistCompleto>(`/api/v1/modelos/${codModeloChecklist}`),
      criar: (payload: CriarModeloChecklistInput) =>
        request<ModeloChecklistCompleto>('/api/v1/modelos', {
          method: 'POST',
          body: payload,
        }),
      atualizar: (codModeloChecklist: number, payload: CriarModeloChecklistInput) =>
        request<ModeloChecklistCompleto>(`/api/v1/modelos/${codModeloChecklist}`, {
          method: 'PUT',
          body: payload,
        }),
      excluir: (codModeloChecklist: number) =>
        request<void>(`/api/v1/modelos/${codModeloChecklist}`, {
          method: 'DELETE',
        }),
    },

    /** Operações da Oficina (Web + Mobile) */
    checklists: {
      listar: (query?: Partial<ListarChecklistsQuery>) =>
        request<PaginatedResponse<ChecklistResumoCard>>('/api/v1/checklists', {
          query: query as Record<string, string | number | boolean | undefined>,
        }),

      obter: (codChecklist: number) =>
        request<ChecklistDetalhado>(`/api/v1/checklists/${codChecklist}`),

      criar: (payload: CriarChecklistInput) =>
        request<CriarChecklistResponse>('/api/v1/checklists', {
          method: 'POST',
          body: payload,
        }),

      atualizarCabecalho: (codChecklist: number, payload: AtualizarChecklistCabecalhoInput) =>
        request<ChecklistDetalhado>(`/api/v1/checklists/${codChecklist}`, {
          method: 'PATCH',
          body: payload,
        }),

      adicionarCategoria: (codChecklist: number, payload: CriarCategoriaExecucaoInput) =>
        request<CategoriaChecklist>(`/api/v1/checklists/${codChecklist}/categorias`, {
          method: 'POST',
          body: payload,
        }),

      atualizarCategoria: (
        codChecklist: number,
        codCategoria: number,
        payload: AtualizarCategoriaExecucaoInput,
      ) =>
        request<CategoriaChecklist>(
          `/api/v1/checklists/${codChecklist}/categorias/${codCategoria}`,
          {
            method: 'PATCH',
            body: payload,
          },
        ),

      excluirCategoria: (codChecklist: number, codCategoria: number) =>
        request<void>(`/api/v1/checklists/${codChecklist}/categorias/${codCategoria}`, {
          method: 'DELETE',
        }),

      adicionarItem: (
        codChecklist: number,
        codCategoria: number,
        payload: CriarItemExecucaoInput,
      ) =>
        request<ItemCategoriaChecklist>(
          `/api/v1/checklists/${codChecklist}/categorias/${codCategoria}/itens`,
          {
            method: 'POST',
            body: payload,
          },
        ),

      atualizarItemConfig: (
        codChecklist: number,
        codItemCategoria: number,
        payload: AtualizarItemExecucaoConfigInput,
      ) =>
        request<ItemCategoriaChecklist>(
          `/api/v1/checklists/${codChecklist}/itens/${codItemCategoria}/config`,
          {
            method: 'PATCH',
            body: payload,
          },
        ),

      excluirItem: (codChecklist: number, codItemCategoria: number) =>
        request<void>(`/api/v1/checklists/${codChecklist}/itens/${codItemCategoria}`, {
          method: 'DELETE',
        }),

      responderItem: (
        codChecklist: number,
        codItemCategoria: number,
        payload: ResponderItemChecklistInput,
      ) =>
        request<ItemCategoriaChecklist>(
          `/api/v1/checklists/${codChecklist}/itens/${codItemCategoria}`,
          {
            method: 'PATCH',
            body: payload,
          },
        ),

      enviarFoto: (codChecklist: number, payload: UploadFotoPayload) =>
        request<FotoChecklist>(`/api/v1/checklists/${codChecklist}/fotos`, {
          method: 'POST',
          formData: buildPhotoFormData(payload),
        }),

      atualizarFoto: (
        codChecklist: number,
        codFotoChecklist: number,
        payload: AtualizarFotoChecklistInput,
      ) =>
        request<FotoChecklist>(
          `/api/v1/checklists/${codChecklist}/fotos/${codFotoChecklist}`,
          {
            method: 'PATCH',
            body: payload,
          },
        ),

      removerFoto: (codChecklist: number, codFotoChecklist: number) =>
        request<void>(`/api/v1/checklists/${codChecklist}/fotos/${codFotoChecklist}`, {
          method: 'DELETE',
        }),

      concluir: (codChecklist: number) =>
        request<ChecklistDetalhado>(`/api/v1/checklists/${codChecklist}/concluir`, {
          method: 'POST',
        }),

      cancelar: (codChecklist: number) =>
        request<ChecklistDetalhado>(`/api/v1/checklists/${codChecklist}/cancelar`, {
          method: 'POST',
        }),

      gerarNovoLinkCliente: (codChecklist: number, expiraEmHoras = 72) =>
        request<{ token: string; url_relativa: string; expira_acesso_em: string }>(
          `/api/v1/checklists/${codChecklist}/link-cliente`,
          {
            method: 'POST',
            body: { expira_em_horas: expiraEmHoras },
          },
        ),

      revogarLinkCliente: (codChecklist: number) =>
        request<void>(`/api/v1/checklists/${codChecklist}/link-cliente`, {
          method: 'DELETE',
        }),
    },

    /** Fluxo Público do Cliente Final (apenas fotos + até 5 fotos extras) */
    publico: {
      obterPorToken: (token: string) =>
        request<PublicChecklistView>(`/api/v1/public/checklists/${encodeURIComponent(token)}`, {
          publicRoute: true,
        }),

      enviarFoto: (token: string, payload: UploadFotoPayload) =>
        request<FotoChecklist>(`/api/v1/public/checklists/${encodeURIComponent(token)}/fotos`, {
          method: 'POST',
          formData: buildPhotoFormData(payload),
          publicRoute: true,
        }),

      atualizarFoto: (
        token: string,
        codFotoChecklist: number,
        payload: AtualizarFotoChecklistInput,
      ) =>
        request<FotoChecklist>(
          `/api/v1/public/checklists/${encodeURIComponent(token)}/fotos/${codFotoChecklist}`,
          {
            method: 'PATCH',
            body: payload,
            publicRoute: true,
          },
        ),

      removerFoto: (token: string, codFotoChecklist: number) =>
        request<void>(
          `/api/v1/public/checklists/${encodeURIComponent(token)}/fotos/${codFotoChecklist}`,
          {
            method: 'DELETE',
            publicRoute: true,
          },
        ),

      finalizar: (token: string, payload?: FinalizarPublicoInput) =>
        request<PublicChecklistView>(
          `/api/v1/public/checklists/${encodeURIComponent(token)}/finalizar`,
          {
            method: 'POST',
            body: payload ?? {},
            publicRoute: true,
          },
        ),
    },

    /** Integração de Importação no MECAUTO / AUTOSERV */
    integracao: {
      listarElegiveisPorVeiculo: (codVeiculoCliente: number) =>
        request<ChecklistResumoCard[]>(
          `/api/v1/integracao/veiculos/${codVeiculoCliente}/checklists-elegiveis`,
        ),

      importar: (codChecklist: number, payload: ImportarChecklistInput) =>
        request<ChecklistDetalhado>(`/api/v1/integracao/checklists/${codChecklist}/importar`, {
          method: 'POST',
          body: payload,
        }),
    },

    /** Rotina Administrativa de Retenção (10 dias) */
    admin: {
      executarLimpezaRetencao: () =>
        request<LimpezaRetencaoResultado>('/api/v1/admin/jobs/retencao-limpeza', {
          method: 'POST',
        }),
    },
  };
}

export type ChecklistApiClient = ReturnType<typeof createChecklistApiClient>;
