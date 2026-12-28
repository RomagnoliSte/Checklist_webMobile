import { z } from 'zod';

export const tipoVeiculoSchema = z.enum([
  'CARRO',
  'MOTO',
  'CAMINHAO',
  'UTILITARIO',
  'OUTRO',
]);

export const tipoRespostaSchema = z.enum([
  'SIM_NAO',
  'CONFORME_NAO_CONFORME',
  'FOTO',
  'TEXTO',
]);

export const nivelCombustivelSchema = z.enum([
  'RESERVA',
  '1/4',
  '1/2',
  '3/4',
  'CHEIO',
]);

export const situacaoChecklistSchema = z.enum([
  'RASCUNHO',
  'EM_ANDAMENTO',
  'AGUARDANDO_CLIENTE',
  'CONCLUIDO',
  'IMPORTADO',
  'CANCELADO',
]);

export const tipoChecklistSchema = z.enum(['COMPLETO', 'APENAS_FOTOS']);

export const finalidadeChecklistSchema = z.enum(['ENTRADA', 'SAIDA']);

export const flagSimNaoSchema = z.enum(['S', 'N']);

export const sistemaOrigemSchema = z.enum(['MECAUTO', 'AUTOSERV']);

// ============================================================================
// MODELOS DE CHECKLIST
// ============================================================================

export const criarModeloItemSchema = z.object({
  descricao: z.string().trim().min(2, 'Descrição do item é obrigatória').max(255),
  tipo_resposta: tipoRespostaSchema.default('CONFORME_NAO_CONFORME'),
  foto_obrigatoria: flagSimNaoSchema.default('N'),
  ordem: z.number().int().min(0).default(0),
});

export const criarModeloCategoriaSchema = z.object({
  titulo: z.string().trim().min(2, 'Título da categoria é obrigatório').max(120),
  ordem: z.number().int().min(0).default(0),
  itens: z.array(criarModeloItemSchema).min(1, 'A categoria precisa de ao menos 1 item'),
});

export const criarModeloChecklistSchema = z.object({
  nome: z.string().trim().min(2, 'Nome do modelo é obrigatório').max(120),
  descricao: z.string().trim().max(500).nullable().optional(),
  tipo_veiculo: tipoVeiculoSchema.default('CARRO'),
  tipo_checklist: tipoChecklistSchema.default('COMPLETO'),
  categorias: z
    .array(criarModeloCategoriaSchema)
    .min(1, 'O modelo precisa de ao menos 1 categoria'),
});

export type CriarModeloChecklistInput = z.infer<typeof criarModeloChecklistSchema>;

// ============================================================================
// CRIAÇÃO DE CHECKLIST
// ============================================================================

export const criarChecklistSchema = z.object({
  cod_modelo_checklist: z.coerce.number().int().positive('Modelo de checklist obrigatório'),
  cod_cliente: z.coerce.number().int().positive('Cliente obrigatório'),
  cod_veiculo_cliente: z.coerce.number().int().positive('Veículo do cliente é obrigatório'),
  cod_checklist_origem: z.coerce.number().int().positive().nullable().optional(),
  cod_os: z.coerce.number().int().nullable().optional(),
  cod_orcamento: z.coerce.number().int().nullable().optional(),
  finalidade: finalidadeChecklistSchema,
  tipo_checklist: tipoChecklistSchema.default('COMPLETO'),
  km_atual: z.coerce.number().int().min(0).max(9_999_999).nullable().optional(),
  nivel_combustivel: nivelCombustivelSchema.nullable().optional(),
  cod_profissional: z.coerce.number().int().positive().nullable().optional(),
  observacao: z.string().trim().max(4000).nullable().optional(),
  expira_em_horas: z.coerce.number().int().min(1).max(240).default(72).optional(),
});

export type CriarChecklistInput = z.infer<typeof criarChecklistSchema>;

// ============================================================================
// ATUALIZAÇÃO DA EXECUÇÃO (finalidade não pode ser alterada após criação)
// ============================================================================

export const atualizarChecklistCabecalhoSchema = z.object({
  km_atual: z.coerce.number().int().min(0).max(9_999_999).nullable().optional(),
  nivel_combustivel: nivelCombustivelSchema.nullable().optional(),
  cod_profissional: z.coerce.number().int().positive().nullable().optional(),
  observacao: z.string().trim().max(4000).nullable().optional(),
});

export type AtualizarChecklistCabecalhoInput = z.infer<typeof atualizarChecklistCabecalhoSchema>;

export const responderItemChecklistSchema = z.object({
  resposta: z.string().trim().max(1000).nullable().optional(),
  observacao: z.string().trim().max(4000).nullable().optional(),
});

export type ResponderItemChecklistInput = z.infer<typeof responderItemChecklistSchema>;

// ============================================================================
// CATEGORIAS E ITENS MANUAIS NA EXECUÇÃO
// ============================================================================

export const criarCategoriaExecucaoSchema = z.object({
  titulo: z.string().trim().min(2, 'Título da categoria é obrigatório').max(120),
  ordem: z.coerce.number().int().min(0).optional(),
});

export type CriarCategoriaExecucaoInput = z.infer<typeof criarCategoriaExecucaoSchema>;

export const atualizarCategoriaExecucaoSchema = z.object({
  titulo: z.string().trim().min(2, 'Título da categoria é obrigatório').max(120).optional(),
  ordem: z.coerce.number().int().min(0).optional(),
});

export type AtualizarCategoriaExecucaoInput = z.infer<typeof atualizarCategoriaExecucaoSchema>;

export const criarItemExecucaoSchema = z.object({
  descricao: z.string().trim().min(2, 'Descrição do item é obrigatória').max(255),
  /** tipo_resposta opcional (NULL = informativo/visual sem resposta obrigatória) */
  tipo_resposta: tipoRespostaSchema.nullable().optional().default(null),
  foto_obrigatoria: flagSimNaoSchema.default('N'),
  ordem: z.coerce.number().int().min(0).optional(),
});

export type CriarItemExecucaoInput = z.infer<typeof criarItemExecucaoSchema>;

export const atualizarItemExecucaoConfigSchema = z.object({
  descricao: z.string().trim().min(2, 'Descrição do item é obrigatória').max(255).optional(),
  tipo_resposta: tipoRespostaSchema.nullable().optional(),
  foto_obrigatoria: flagSimNaoSchema.optional(),
  ordem: z.coerce.number().int().min(0).optional(),
});

export type AtualizarItemExecucaoConfigInput = z.infer<typeof atualizarItemExecucaoConfigSchema>;

// ============================================================================
// FOTOS
// ============================================================================

export const EXTENSOES_FOTO_PERMITIDAS = ['jpg', 'jpeg', 'png', 'webp'] as const;
export const MIME_TYPES_FOTO_PERMITIDOS = [
  'image/jpeg',
  'image/png',
  'image/webp',
] as const;

export const registrarFotoChecklistSchema = z.object({
  cod_item_categoria: z.coerce.number().int().nullable().optional(),
  chave: z.string().trim().min(1).max(500).optional(),
  extensao: z
    .string()
    .trim()
    .toLowerCase()
    .refine(
      (ext) => (EXTENSOES_FOTO_PERMITIDAS as readonly string[]).includes(ext),
      'Formato de imagem não autorizado (permitidos: JPG, JPEG, PNG, WEBP).',
    )
    .default('jpg'),
  descricao: z.string().trim().max(500).nullable().optional(),
});

export type RegistrarFotoChecklistInput = z.infer<typeof registrarFotoChecklistSchema>;

export const atualizarFotoChecklistSchema = z.object({
  descricao: z.string().trim().max(500).nullable(),
});

export type AtualizarFotoChecklistInput = z.infer<typeof atualizarFotoChecklistSchema>;

// ============================================================================
// LINK PÚBLICO CLIENTE FINAL
// ============================================================================

export const finalizarPublicoSchema = z.object({
  observacao: z.string().trim().max(4000).nullable().optional(),
});

export type FinalizarPublicoInput = z.infer<typeof finalizarPublicoSchema>;

// ============================================================================
// IMPORTAÇÃO MECAUTO / AUTOSERV
// ============================================================================

export const importarChecklistSchema = z
  .object({
    sistema_origem: sistemaOrigemSchema,
    cod_os: z.coerce.number().int().positive().nullable().optional(),
    cod_orcamento: z.coerce.number().int().positive().nullable().optional(),
  })
  .refine(
    (data) => Boolean(data.cod_os || data.cod_orcamento),
    'Informe o número da OS ou do Orçamento para importar o checklist.',
  );

export type ImportarChecklistInput = z.infer<typeof importarChecklistSchema>;

// ============================================================================
// FILTROS DO DASHBOARD
// ============================================================================

export const listarChecklistsQuerySchema = z.object({
  q: z.string().trim().max(120).optional(),
  situacao: situacaoChecklistSchema.optional(),
  finalidade: finalidadeChecklistSchema.optional(),
  tipo_checklist: tipoChecklistSchema.optional(),
  sem_vinculo_os: z
    .union([z.boolean(), z.enum(['true', 'false', '1', '0'])])
    .transform((v) => v === true || v === 'true' || v === '1')
    .optional(),
  cod_veiculo_cliente: z.coerce.number().int().positive().optional(),
  cod_cliente: z.coerce.number().int().positive().optional(),
  page: z.coerce.number().int().min(1).default(1),
  page_size: z.coerce.number().int().min(1).max(100).default(20),
});

export type ListarChecklistsQuery = z.infer<typeof listarChecklistsQuerySchema>;

// ============================================================================
// CADASTRO / RESOLUÇÃO RÁPIDA DE VEÍCULO E CLIENTE
// ============================================================================

export const resolverVeiculoClienteSchema = z.object({
  placa: z
    .string()
    .trim()
    .min(7, 'Informe uma placa válida (ex.: ABC-1D23)')
    .max(10)
    .transform((v) => v.toUpperCase()),
  marca_modelo: z.string().trim().min(2, 'Informe a marca e o modelo do veículo').max(120),
  cliente_nome: z.string().trim().min(2, 'Informe o nome do cliente').max(150),
  cliente_telefone: z.string().trim().max(30).nullable().optional(),
});

export type ResolverVeiculoClienteInput = z.infer<typeof resolverVeiculoClienteSchema>;
