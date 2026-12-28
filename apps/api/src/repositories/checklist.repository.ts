import fs from 'node:fs';
import path from 'node:path';
import {
  calcularDiasParaExpiracao,
  calcularProgressoChecklist,
  hasVinculoOsOuOrcamento,
  isElegivelParaExclusaoAutomatica,
  isElegivelParaImportacao,
  isFotoLivre,
  normalizarTelefoneCadastroBR,
  type CategoriaChecklist,
  type CategoriaComItens,
  type Checklist,
  type ChecklistDetalhado,
  type ChecklistResumoCard,
  type ClienteResumo,
  type CriarModeloChecklistInput,
  type FotoChecklist,
  type ItemCategoriaChecklist,
  type ListarChecklistsQuery,
  type ModeloChecklistCompleto,
  type ModuloChecklistAcesso,
  type PaginatedResponse,
  type ResolverVeiculoClienteInput,
  type VeiculoClienteCadastro,
  type VeiculoResumo,
} from '@checklist/shared';
import type { StorageService } from '../services/storage.service.js';
import { hashPublicAccessToken } from '../services/token.service.js';
import type {
  ChecklistRepository,
  CreateChecklistPersistenceInput,
} from './contracts.js';

export type {
  ChecklistExecutionRepository,
  ChecklistRepository,
  CreateChecklistPersistenceInput,
  LicenseRepository,
  PhotoRepository,
  RetentionRepository,
  TemplateRepository,
  VehicleRepository,
} from './contracts.js';

interface PersistedSnapshotV1 {
  schemaVersion: 1;
  savedAt: string;
  sequences: {
    seqCliente: number;
    seqVeiculo: number;
    seqModelo: number;
    seqModeloCat: number;
    seqModeloItem: number;
    seqChecklist: number;
    seqCategoria: number;
    seqItem: number;
    seqFoto: number;
  };
  licencas: Array<[number, ModuloChecklistAcesso]>;
  clientes: Array<[number, ClienteResumo]>;
  veiculos: Array<[number, VeiculoResumo]>;
  veiculoClienteVinculo: Array<[number, number]>;
  modelos: ModeloChecklistCompleto[];
  checklists: Checklist[];
  categorias: CategoriaChecklist[];
  itens: ItemCategoriaChecklist[];
  fotos: FotoChecklist[];
}

/**
 * Repositório em memória com persistência opcional em arquivo JSON no disco (`DB_DRIVER=file`).
 * Mantém Web e App Mobile sincronizados entre reinícios sem exigir MySQL instalado localmente.
 */
export class InMemoryChecklistRepository implements ChecklistRepository {
  private readonly persistenceFilePath: string | null;
  private readonly licencas = new Map<number, ModuloChecklistAcesso>();
  private readonly clientes = new Map<number, ClienteResumo>();
  private readonly veiculos = new Map<number, VeiculoResumo>();
  private readonly veiculoClienteVinculo = new Map<number, number>();

  private readonly modelos: ModeloChecklistCompleto[] = [];
  private readonly checklists: Checklist[] = [];
  private readonly categorias: CategoriaChecklist[] = [];
  private readonly itens: ItemCategoriaChecklist[] = [];
  private readonly fotos: FotoChecklist[] = [];

  private seqCliente = 20;
  private seqVeiculo = 200;
  private seqModelo = 10;
  private seqModeloCat = 20;
  private seqModeloItem = 100;
  private seqChecklist = 1000;
  private seqCategoria = 2000;
  private seqItem = 5000;
  private seqFoto = 9000;

  constructor(
    private readonly storage: StorageService,
    persistenceFilePath: string | null = null,
  ) {
    this.persistenceFilePath = persistenceFilePath;
    if (!this.loadFromDisk()) {
      this.seed();
      this.persist();
    }
  }

  private loadFromDisk(): boolean {
    if (!this.persistenceFilePath || !fs.existsSync(this.persistenceFilePath)) {
      return false;
    }

    try {
      const raw = fs.readFileSync(this.persistenceFilePath, 'utf-8');
      const snap = JSON.parse(raw) as Partial<PersistedSnapshotV1>;
      if (snap.schemaVersion !== 1 || !snap.sequences) {
        return false;
      }

      this.licencas.clear();
      for (const [k, v] of snap.licencas ?? []) this.licencas.set(k, v);
      this.clientes.clear();
      for (const [k, v] of snap.clientes ?? []) this.clientes.set(k, v);
      this.veiculos.clear();
      for (const [k, v] of snap.veiculos ?? []) this.veiculos.set(k, v);
      this.veiculoClienteVinculo.clear();
      for (const [k, v] of snap.veiculoClienteVinculo ?? []) {
        this.veiculoClienteVinculo.set(k, v);
      }

      this.modelos.splice(0, this.modelos.length, ...(snap.modelos ?? []));
      this.checklists.splice(0, this.checklists.length, ...(snap.checklists ?? []));
      this.categorias.splice(0, this.categorias.length, ...(snap.categorias ?? []));
      this.itens.splice(0, this.itens.length, ...(snap.itens ?? []));
      this.fotos.splice(0, this.fotos.length, ...(snap.fotos ?? []));

      this.seqCliente = snap.sequences.seqCliente ?? this.seqCliente;
      this.seqVeiculo = snap.sequences.seqVeiculo ?? this.seqVeiculo;
      this.seqModelo = snap.sequences.seqModelo ?? this.seqModelo;
      this.seqModeloCat = snap.sequences.seqModeloCat ?? this.seqModeloCat;
      this.seqModeloItem = snap.sequences.seqModeloItem ?? this.seqModeloItem;
      this.seqChecklist = snap.sequences.seqChecklist ?? this.seqChecklist;
      this.seqCategoria = snap.sequences.seqCategoria ?? this.seqCategoria;
      this.seqItem = snap.sequences.seqItem ?? this.seqItem;
      this.seqFoto = snap.sequences.seqFoto ?? this.seqFoto;
      return true;
    } catch (err) {
      console.error(
        `[Checklist API] Falha ao ler snapshot local (${this.persistenceFilePath}); recriando base inicial:`,
        err,
      );
      return false;
    }
  }

  private persist(): void {
    if (!this.persistenceFilePath) return;

    const snapshot: PersistedSnapshotV1 = {
      schemaVersion: 1,
      savedAt: new Date().toISOString(),
      sequences: {
        seqCliente: this.seqCliente,
        seqVeiculo: this.seqVeiculo,
        seqModelo: this.seqModelo,
        seqModeloCat: this.seqModeloCat,
        seqModeloItem: this.seqModeloItem,
        seqChecklist: this.seqChecklist,
        seqCategoria: this.seqCategoria,
        seqItem: this.seqItem,
        seqFoto: this.seqFoto,
      },
      licencas: Array.from(this.licencas.entries()),
      clientes: Array.from(this.clientes.entries()),
      veiculos: Array.from(this.veiculos.entries()),
      veiculoClienteVinculo: Array.from(this.veiculoClienteVinculo.entries()),
      modelos: this.modelos,
      checklists: this.checklists,
      categorias: this.categorias,
      itens: this.itens,
      fotos: this.fotos,
    };

    try {
      fs.mkdirSync(path.dirname(this.persistenceFilePath), { recursive: true });
      const tmpPath = `${this.persistenceFilePath}.tmp`;
      fs.writeFileSync(tmpPath, JSON.stringify(snapshot, null, 2), 'utf-8');
      fs.renameSync(tmpPath, this.persistenceFilePath);
    } catch (err) {
      console.error(
        `[Checklist API] Falha ao persistir dados locais em ${this.persistenceFilePath}:`,
        err,
      );
    }
  }

  private seed() {
    const now = new Date().toISOString();

    this.licencas.set(482, {
      cod_cicom: 482,
      oficina_nome: 'Oficina Automotiva & Funilaria',
      modulo_checklist_ativo: true,
      sistemas_ativos: ['AUTOSERV', 'MECAUTO'],
    });
    this.licencas.set(500, {
      cod_cicom: 500,
      oficina_nome: 'Oficina MECAUTO Express',
      modulo_checklist_ativo: true,
      sistemas_ativos: ['MECAUTO'],
    });
    this.licencas.set(999, {
      cod_cicom: 999,
      oficina_nome: 'Oficina Sem Módulo Checklist',
      modulo_checklist_ativo: false,
      sistemas_ativos: ['MECAUTO'],
    });

    this.clientes.set(1, { cod_cliente: 1, nome: 'Carlos Eduardo Silva', telefone: '(11) 98765-4321' });
    this.clientes.set(2, { cod_cliente: 2, nome: 'Mariana Costa Oliveira', telefone: '(11) 98432-1904' });
    this.clientes.set(3, { cod_cliente: 3, nome: 'Roberto Almeida Mendes', telefone: '(11) 99123-4567' });
    this.clientes.set(4, { cod_cliente: 4, nome: 'Transportadora Norte Sul', telefone: '(11) 3344-9900' });
    this.clientes.set(5, { cod_cliente: 5, nome: 'Fernanda Lima Souza', telefone: '(11) 97654-1122' });
    this.clientes.set(6, { cod_cliente: 6, nome: 'Lucas Pereira Santos', telefone: '(11) 96543-8877' });
    this.clientes.set(7, { cod_cliente: 7, nome: 'Marcos Vinícius Ferreira', telefone: '(11) 98432-1904' });

    this.veiculos.set(101, { cod_veiculo_cliente: 101, placa: 'ABC-1D23', marca_modelo: 'Honda Civic' });
    this.veiculos.set(102, { cod_veiculo_cliente: 102, placa: 'BRA-2E19', marca_modelo: 'Toyota Corolla' });
    this.veiculos.set(103, { cod_veiculo_cliente: 103, placa: 'QWE-9R45', marca_modelo: 'Volkswagen Nivus' });
    this.veiculos.set(104, { cod_veiculo_cliente: 104, placa: 'JKL-4M82', marca_modelo: 'Fiat Strada' });
    this.veiculos.set(105, { cod_veiculo_cliente: 105, placa: 'XYZ-7H10', marca_modelo: 'Jeep Compass' });
    this.veiculos.set(106, { cod_veiculo_cliente: 106, placa: 'MNO-3P64', marca_modelo: 'Hyundai HB20' });
    this.veiculos.set(107, { cod_veiculo_cliente: 107, placa: 'DEF-4567', marca_modelo: 'VW Polo' });
    this.veiculos.set(108, { cod_veiculo_cliente: 108, placa: 'FGH-5J89', marca_modelo: 'Chevrolet Onix Plus 2024' });

    this.veiculoClienteVinculo.set(101, 1);
    this.veiculoClienteVinculo.set(102, 2);
    this.veiculoClienteVinculo.set(103, 3);
    this.veiculoClienteVinculo.set(104, 4);
    this.veiculoClienteVinculo.set(105, 5);
    this.veiculoClienteVinculo.set(106, 6);
    this.veiculoClienteVinculo.set(107, 2);
    this.veiculoClienteVinculo.set(108, 7);

    this.modelos.push(
      {
        cod_cicom: 482,
        cod_modelo_checklist: 1,
        nome: 'Vistoria Completa — Veículos Leves',
        descricao: 'Inspeção padrão de entrada/saída com 6 ângulos obrigatórios.',
        tipo_veiculo: 'CARRO',
        tipo_checklist: 'COMPLETO',
        criado_em: now,
        atualizado_em: now,
        categorias: [
          {
            cod_cicom: 482,
            cod_modelo_categoria: 1,
            cod_modelo_checklist: 1,
            titulo: 'Iluminação',
            ordem: 1,
            criado_em: now,
            atualizado_em: now,
            itens: [
              { cod_cicom: 482, cod_modelo_item: 1, cod_modelo_categoria: 1, descricao: 'Farol dianteiro esquerdo (baixo/alto)', tipo_resposta: 'CONFORME_NAO_CONFORME', foto_obrigatoria: 'N', ordem: 1, criado_em: now, atualizado_em: now },
              { cod_cicom: 482, cod_modelo_item: 2, cod_modelo_categoria: 1, descricao: 'Farol dianteiro direito (lente e foco)', tipo_resposta: 'CONFORME_NAO_CONFORME', foto_obrigatoria: 'N', ordem: 2, criado_em: now, atualizado_em: now },
              { cod_cicom: 482, cod_modelo_item: 3, cod_modelo_categoria: 1, descricao: 'Lanternas traseiras e luz de placa', tipo_resposta: 'CONFORME_NAO_CONFORME', foto_obrigatoria: 'N', ordem: 3, criado_em: now, atualizado_em: now },
              { cod_cicom: 482, cod_modelo_item: 4, cod_modelo_categoria: 1, descricao: 'Luzes de freio, ré e pisca-alerta', tipo_resposta: 'CONFORME_NAO_CONFORME', foto_obrigatoria: 'N', ordem: 4, criado_em: now, atualizado_em: now },
            ],
          },
          {
            cod_cicom: 482,
            cod_modelo_categoria: 2,
            cod_modelo_checklist: 1,
            titulo: 'Interior e Painel',
            ordem: 2,
            criado_em: now,
            atualizado_em: now,
            itens: [
              { cod_cicom: 482, cod_modelo_item: 5, cod_modelo_categoria: 2, descricao: 'Luzes de alerta no painel (Injeção / ABS)', tipo_resposta: 'CONFORME_NAO_CONFORME', foto_obrigatoria: 'N', ordem: 1, criado_em: now, atualizado_em: now },
              { cod_cicom: 482, cod_modelo_item: 6, cod_modelo_categoria: 2, descricao: 'Ar-condicionado e ventilação interna', tipo_resposta: 'CONFORME_NAO_CONFORME', foto_obrigatoria: 'N', ordem: 2, criado_em: now, atualizado_em: now },
              { cod_cicom: 482, cod_modelo_item: 7, cod_modelo_categoria: 2, descricao: 'Teto solar e cortina elétrica', tipo_resposta: 'CONFORME_NAO_CONFORME', foto_obrigatoria: 'N', ordem: 3, criado_em: now, atualizado_em: now },
              { cod_cicom: 482, cod_modelo_item: 8, cod_modelo_categoria: 2, descricao: 'Vidros elétricos e travas das portas', tipo_resposta: 'CONFORME_NAO_CONFORME', foto_obrigatoria: 'N', ordem: 4, criado_em: now, atualizado_em: now },
            ],
          },
          {
            cod_cicom: 482,
            cod_modelo_categoria: 3,
            cod_modelo_checklist: 1,
            titulo: 'Pneus e Rodas',
            ordem: 3,
            criado_em: now,
            atualizado_em: now,
            itens: [
              { cod_cicom: 482, cod_modelo_item: 18, cod_modelo_categoria: 3, descricao: 'Pneus dianteiros (sulco e calibragem)', tipo_resposta: 'CONFORME_NAO_CONFORME', foto_obrigatoria: 'N', ordem: 1, criado_em: now, atualizado_em: now },
              { cod_cicom: 482, cod_modelo_item: 19, cod_modelo_categoria: 3, descricao: 'Pneus traseiros e estepe', tipo_resposta: 'CONFORME_NAO_CONFORME', foto_obrigatoria: 'N', ordem: 2, criado_em: now, atualizado_em: now },
            ],
          },
          {
            cod_cicom: 482,
            cod_modelo_categoria: 4,
            cod_modelo_checklist: 1,
            titulo: 'Níveis e Motor',
            ordem: 4,
            criado_em: now,
            atualizado_em: now,
            itens: [
              { cod_cicom: 482, cod_modelo_item: 20, cod_modelo_categoria: 4, descricao: 'Nível do óleo do motor e vedações', tipo_resposta: 'CONFORME_NAO_CONFORME', foto_obrigatoria: 'N', ordem: 1, criado_em: now, atualizado_em: now },
              { cod_cicom: 482, cod_modelo_item: 21, cod_modelo_categoria: 4, descricao: 'Líquido de arrefecimento e fluido de freio', tipo_resposta: 'CONFORME_NAO_CONFORME', foto_obrigatoria: 'N', ordem: 2, criado_em: now, atualizado_em: now },
            ],
          },
          {
            cod_cicom: 482,
            cod_modelo_categoria: 5,
            cod_modelo_checklist: 1,
            titulo: 'Fotos Obrigatórias',
            ordem: 5,
            criado_em: now,
            atualizado_em: now,
            itens: [
              { cod_cicom: 482, cod_modelo_item: 9, cod_modelo_categoria: 5, descricao: '1. Frente do veículo', tipo_resposta: 'FOTO', foto_obrigatoria: 'S', ordem: 1, criado_em: now, atualizado_em: now },
              { cod_cicom: 482, cod_modelo_item: 10, cod_modelo_categoria: 5, descricao: '2. Traseira do veículo', tipo_resposta: 'FOTO', foto_obrigatoria: 'S', ordem: 2, criado_em: now, atualizado_em: now },
              { cod_cicom: 482, cod_modelo_item: 11, cod_modelo_categoria: 5, descricao: '3. Lateral esquerda', tipo_resposta: 'FOTO', foto_obrigatoria: 'S', ordem: 3, criado_em: now, atualizado_em: now },
              { cod_cicom: 482, cod_modelo_item: 12, cod_modelo_categoria: 5, descricao: '4. Lateral direita', tipo_resposta: 'FOTO', foto_obrigatoria: 'S', ordem: 4, criado_em: now, atualizado_em: now },
              { cod_cicom: 482, cod_modelo_item: 13, cod_modelo_categoria: 5, descricao: '5. Painel / Odômetro', tipo_resposta: 'FOTO', foto_obrigatoria: 'S', ordem: 5, criado_em: now, atualizado_em: now },
              { cod_cicom: 482, cod_modelo_item: 14, cod_modelo_categoria: 5, descricao: '6. Porta-malas e estepe', tipo_resposta: 'FOTO', foto_obrigatoria: 'S', ordem: 6, criado_em: now, atualizado_em: now },
            ],
          },
        ],
      },
      {
        cod_cicom: 482,
        cod_modelo_checklist: 2,
        nome: 'Orçamento Rápido — Apenas Fotos (Cliente)',
        descricao: 'Link público sem login para o cliente enviar fotos do veículo.',
        tipo_veiculo: 'CARRO',
        tipo_checklist: 'APENAS_FOTOS',
        criado_em: now,
        atualizado_em: now,
        categorias: [
          {
            cod_cicom: 482,
            cod_modelo_categoria: 4,
            cod_modelo_checklist: 2,
            titulo: 'Fotos Solicitadas ao Cliente',
            ordem: 1,
            criado_em: now,
            atualizado_em: now,
            itens: [
              { cod_cicom: 482, cod_modelo_item: 15, cod_modelo_categoria: 4, descricao: '1. Frente do veículo', tipo_resposta: 'FOTO', foto_obrigatoria: 'S', ordem: 1, criado_em: now, atualizado_em: now },
              { cod_cicom: 482, cod_modelo_item: 16, cod_modelo_categoria: 4, descricao: '2. Lateral direita', tipo_resposta: 'FOTO', foto_obrigatoria: 'S', ordem: 2, criado_em: now, atualizado_em: now },
              { cod_cicom: 482, cod_modelo_item: 17, cod_modelo_categoria: 4, descricao: '3. Detalhe da avaria/batida', tipo_resposta: 'FOTO', foto_obrigatoria: 'S', ordem: 3, criado_em: now, atualizado_em: now },
            ],
          },
        ],
      },
    );

    // Seed dos 6 checklists realistas exibidos no Dashboard (REFERENCIAS_UI)
    const daysAgo = (days: number, minutesOffset = 0) =>
      new Date(Date.now() - days * 24 * 60 * 60 * 1000 - minutesOffset * 60 * 1000).toISOString();

    const seedChecklist = (cfg: {
      cod_checklist: number;
      cod_cliente: number;
      cod_veiculo_cliente: number;
      finalidade: Checklist['finalidade'];
      tipo_checklist: Checklist['tipo_checklist'];
      situacao: Checklist['situacao'];
      cod_os: number | null;
      cod_orcamento: number | null;
      km_atual: number | null;
      criado_em: string;
      totalItens: number;
      respondidos: number;
      fotosObrigatoriasEnviadas: number;
      fotosLivres: number;
    }) => {
      const catId = ++this.seqCategoria;
      this.checklists.push({
        cod_cicom: 482,
        cod_checklist: cfg.cod_checklist,
        cod_modelo_checklist: cfg.tipo_checklist === 'APENAS_FOTOS' ? 2 : 1,
        cod_checklist_origem: null,
        cod_cliente: cfg.cod_cliente,
        cod_veiculo_cliente: cfg.cod_veiculo_cliente,
        tipo_checklist: cfg.tipo_checklist,
        situacao: cfg.situacao,
        cod_os: cfg.cod_os,
        cod_orcamento: cfg.cod_orcamento,
        km_atual: cfg.km_atual,
        nivel_combustivel: cfg.tipo_checklist === 'APENAS_FOTOS' ? null : '1/2',
        cod_profissional: 12,
        observacao: null,
        finalidade: cfg.finalidade,
        data_conclusao: cfg.situacao === 'CONCLUIDO' ? cfg.criado_em : null,
        token_acesso_hash: cfg.tipo_checklist === 'APENAS_FOTOS' ? `seed-token-${cfg.cod_checklist}` : null,
        expira_acesso_em:
          cfg.tipo_checklist === 'APENAS_FOTOS'
            ? new Date(Date.now() + 48 * 60 * 60 * 1000).toISOString()
            : null,
        criado_em: cfg.criado_em,
        atualizado_em: cfg.criado_em,
      });

      const INSPECTION_GROUPS = [
        {
          titulo: 'Iluminação',
          itens: [
            { descricao: 'Farol dianteiro esquerdo (baixo/alto)', defaultResp: 'OK', obs: null },
            { descricao: 'Farol dianteiro direito (lente e foco)', defaultResp: 'ATENCAO', obs: 'Lente levemente opaca, sugerir polimento' },
            { descricao: 'Lanternas traseiras e luz de placa', defaultResp: 'OK', obs: null },
            { descricao: 'Luzes de freio, ré e pisca-alerta', defaultResp: 'OK', obs: null },
          ],
        },
        {
          titulo: 'Interior e Painel',
          itens: [
            { descricao: 'Luzes de alerta no painel (Injeção / ABS)', defaultResp: 'CRITICO', obs: 'Luz de injeção eletrônica acesa em marcha lenta' },
            { descricao: 'Ar-condicionado e ventilação interna', defaultResp: 'OK', obs: null },
            { descricao: 'Teto solar e cortina elétrica', defaultResp: 'NA', obs: null },
          ],
        },
        {
          titulo: 'Pneus e Rodas',
          itens: [
            { descricao: 'Pneus dianteiros (sulco e calibragem)', defaultResp: 'OK', obs: null },
          ],
        },
        {
          titulo: 'Níveis e Motor',
          itens: [
            { descricao: 'Nível do óleo do motor e vedações', defaultResp: 'OK', obs: null },
          ],
        },
      ];

      const REQUIRED_ANGLES = [
        { titulo: '1. Frente do veículo', seedImg: 'seed/image_1.png' },
        { titulo: '2. Traseira do veículo', seedImg: 'seed/image_2.png' },
        { titulo: '3. Lateral esquerda', seedImg: 'seed/image_1.png' },
        { titulo: '4. Lateral direita', seedImg: 'seed/image_2.png' },
        { titulo: '5. Painel / Odômetro', seedImg: 'seed/image_3.png' },
        { titulo: '6. Porta-malas e estepe', seedImg: 'seed/image_3.png' },
      ];

      const nonFotoRespondidos = Math.max(0, cfg.respondidos - cfg.fotosObrigatoriasEnviadas);
      let nonFotoIdx = 0;

      INSPECTION_GROUPS.forEach((group, gIdx) => {
        const currentCatId = gIdx === 0 ? catId : ++this.seqCategoria;
        this.categorias.push({
          cod_cicom: 482,
          cod_categoria_checklist: currentCatId,
          cod_modelo_categoria: gIdx + 1,
          cod_checklist: cfg.cod_checklist,
          titulo: group.titulo,
          ordem: gIdx + 1,
          criado_em: cfg.criado_em,
          atualizado_em: cfg.criado_em,
        });

        group.itens.forEach((tplItem, iIdx) => {
          nonFotoIdx += 1;
          const respondido = nonFotoIdx <= nonFotoRespondidos;
          this.itens.push({
            cod_cicom: 482,
            cod_item_categoria: ++this.seqItem,
            cod_modelo_item: null,
            cod_categoria_checklist: currentCatId,
            descricao: tplItem.descricao,
            tipo_resposta: 'CONFORME_NAO_CONFORME',
            resposta: respondido ? tplItem.defaultResp : null,
            foto_obrigatoria: 'N',
            ordem: iIdx + 1,
            observacao: respondido ? tplItem.obs : null,
            criado_em: cfg.criado_em,
            atualizado_em: cfg.criado_em,
          });
        });
      });

      const fotosCatId = ++this.seqCategoria;
      this.categorias.push({
        cod_cicom: 482,
        cod_categoria_checklist: fotosCatId,
        cod_modelo_categoria: 5,
        cod_checklist: cfg.cod_checklist,
        titulo: 'Fotos Obrigatórias',
        ordem: 5,
        criado_em: cfg.criado_em,
        atualizado_em: cfg.criado_em,
      });

      REQUIRED_ANGLES.forEach((angle, idx) => {
        const itemId = ++this.seqItem;
        const ordem = idx + 1;
        this.itens.push({
          cod_cicom: 482,
          cod_item_categoria: itemId,
          cod_modelo_item: null,
          cod_categoria_checklist: fotosCatId,
          descricao: angle.titulo,
          tipo_resposta: 'FOTO',
          resposta: null,
          foto_obrigatoria: 'S',
          ordem,
          observacao: null,
          criado_em: cfg.criado_em,
          atualizado_em: cfg.criado_em,
        });

        // Para 3 fotos enviadas, preenche Frente (1), Traseira (2) e Painel (5) como na UI de referência
        const deveTerFoto =
          cfg.fotosObrigatoriasEnviadas === 3
            ? ordem === 1 || ordem === 2 || ordem === 5
            : ordem <= cfg.fotosObrigatoriasEnviadas;

        if (deveTerFoto) {
          this.fotos.push({
            cod_cicom: 482,
            cod_foto_checklist: ++this.seqFoto,
            cod_checklist: cfg.cod_checklist,
            cod_item_categoria: itemId,
            chave: angle.seedImg,
            extensao: 'png',
            descricao: angle.titulo,
            criado_em: cfg.criado_em,
            atualizado_em: cfg.criado_em,
          });
        }
      });

      for (let j = 1; j <= cfg.fotosLivres; j++) {
        this.fotos.push({
          cod_cicom: 482,
          cod_foto_checklist: ++this.seqFoto,
          cod_checklist: cfg.cod_checklist,
          cod_item_categoria: null,
          chave: 'seed/image_4.png',
          extensao: 'png',
          descricao:
            j === 1
              ? 'Risco profundo no para-choque dianteiro'
              : `Detalhe adicional de avaria ${j}`,
          criado_em: cfg.criado_em,
          atualizado_em: cfg.criado_em,
        });
      }
    };

    // 1. Honda Civic - ABC-1D23 (Em Andamento, OS #4821, 12/15 itens, 6 fotos, 80%)
    seedChecklist({
      cod_checklist: 1001,
      cod_cliente: 1,
      cod_veiculo_cliente: 101,
      finalidade: 'ENTRADA',
      tipo_checklist: 'COMPLETO',
      situacao: 'EM_ANDAMENTO',
      cod_os: 4821,
      cod_orcamento: null,
      km_atual: 64250,
      criado_em: daysAgo(0, 10),
      totalItens: 15,
      respondidos: 12,
      fotosObrigatoriasEnviadas: 6,
      fotosLivres: 0,
    });

    // 2. Toyota Corolla - BRA-2E19 (Entrada, Sem vínculo OS — criado há 7 dias -> Expira em 3 dias, 9/15 itens, 3/6 obrigatórias + 3 avarias)
    seedChecklist({
      cod_checklist: 1002,
      cod_cliente: 2,
      cod_veiculo_cliente: 102,
      finalidade: 'ENTRADA',
      tipo_checklist: 'COMPLETO',
      situacao: 'EM_ANDAMENTO',
      cod_os: null,
      cod_orcamento: null,
      km_atual: 48120,
      criado_em: daysAgo(7, 15),
      totalItens: 15,
      respondidos: 9,
      fotosObrigatoriasEnviadas: 3,
      fotosLivres: 3,
    });

    // 3. Volkswagen Nivus - QWE-9R45 (Saída, OS #4815, Concluído, 15/15 itens, 8 fotos, 100%)
    seedChecklist({
      cod_checklist: 1003,
      cod_cliente: 3,
      cod_veiculo_cliente: 103,
      finalidade: 'SAIDA',
      tipo_checklist: 'COMPLETO',
      situacao: 'CONCLUIDO',
      cod_os: 4815,
      cod_orcamento: null,
      km_atual: 21890,
      criado_em: daysAgo(1, 20),
      totalItens: 15,
      respondidos: 15,
      fotosObrigatoriasEnviadas: 6,
      fotosLivres: 2,
    });

    // 4. Fiat Strada - JKL-4M82 (Entrada, Orç. #1094, Link Cliente / AGUARDANDO_CLIENTE, 5/15 itens, 3 fotos, 33%)
    seedChecklist({
      cod_checklist: 1004,
      cod_cliente: 4,
      cod_veiculo_cliente: 104,
      finalidade: 'ENTRADA',
      tipo_checklist: 'APENAS_FOTOS',
      situacao: 'AGUARDANDO_CLIENTE',
      cod_os: null,
      cod_orcamento: 1094,
      km_atual: null,
      criado_em: daysAgo(2, 25),
      totalItens: 15,
      respondidos: 5,
      fotosObrigatoriasEnviadas: 3,
      fotosLivres: 0,
    });

    // 5. Jeep Compass - XYZ-7H10 (Entrada, Concluído, Sem vínculo OS — criado há 9 dias -> Expira em 1 dia, 15/15 itens, 9 fotos, 100%)
    seedChecklist({
      cod_checklist: 1005,
      cod_cliente: 5,
      cod_veiculo_cliente: 105,
      finalidade: 'ENTRADA',
      tipo_checklist: 'COMPLETO',
      situacao: 'CONCLUIDO',
      cod_os: null,
      cod_orcamento: null,
      km_atual: 53400,
      criado_em: daysAgo(9, 30),
      totalItens: 15,
      respondidos: 15,
      fotosObrigatoriasEnviadas: 6,
      fotosLivres: 3,
    });

    // 6. Hyundai HB20 - MNO-3P64 (Saída, OS #4829, Em Andamento, 4/15 itens, 2 fotos, 27%)
    seedChecklist({
      cod_checklist: 1006,
      cod_cliente: 6,
      cod_veiculo_cliente: 106,
      finalidade: 'SAIDA',
      tipo_checklist: 'COMPLETO',
      situacao: 'EM_ANDAMENTO',
      cod_os: 4829,
      cod_orcamento: null,
      km_atual: 37650,
      criado_em: daysAgo(3, 35),
      totalItens: 15,
      respondidos: 4,
      fotosObrigatoriasEnviadas: 2,
      fotosLivres: 0,
    });

    const demoCreated = daysAgo(0, 5);
    const demoCatId = ++this.seqCategoria;
    this.checklists.push({
      cod_cicom: 482,
      cod_checklist: 1007,
      cod_modelo_checklist: 2,
      cod_checklist_origem: null,
      cod_cliente: 2,
      cod_veiculo_cliente: 107,
      tipo_checklist: 'APENAS_FOTOS',
      situacao: 'AGUARDANDO_CLIENTE',
      cod_os: null,
      cod_orcamento: 1102,
      km_atual: null,
      nivel_combustivel: null,
      cod_profissional: null,
      observacao: null,
      finalidade: 'ENTRADA',
      data_conclusao: null,
      token_acesso_hash: hashPublicAccessToken('demo-vw-polo'),
      expira_acesso_em: new Date(Date.now() + 72 * 60 * 60 * 1000).toISOString(),
      criado_em: demoCreated,
      atualizado_em: demoCreated,
    });
    this.categorias.push({
      cod_cicom: 482,
      cod_categoria_checklist: demoCatId,
      cod_modelo_categoria: 4,
      cod_checklist: 1007,
      titulo: 'Fotos Solicitadas ao Cliente',
      ordem: 1,
      criado_em: demoCreated,
      atualizado_em: demoCreated,
    });
    const demoItem1 = ++this.seqItem;
    const demoItem2 = ++this.seqItem;
    const demoItem3 = ++this.seqItem;
    this.itens.push(
      {
        cod_cicom: 482,
        cod_item_categoria: demoItem1,
        cod_modelo_item: 15,
        cod_categoria_checklist: demoCatId,
        descricao: '1. Frente do veículo',
        tipo_resposta: 'FOTO',
        resposta: null,
        foto_obrigatoria: 'S',
        ordem: 1,
        observacao: null,
        criado_em: demoCreated,
        atualizado_em: demoCreated,
      },
      {
        cod_cicom: 482,
        cod_item_categoria: demoItem2,
        cod_modelo_item: 16,
        cod_categoria_checklist: demoCatId,
        descricao: '2. Lateral direita',
        tipo_resposta: 'FOTO',
        resposta: null,
        foto_obrigatoria: 'S',
        ordem: 2,
        observacao: null,
        criado_em: demoCreated,
        atualizado_em: demoCreated,
      },
      {
        cod_cicom: 482,
        cod_item_categoria: demoItem3,
        cod_modelo_item: 17,
        cod_categoria_checklist: demoCatId,
        descricao: '3. Detalhe da avaria/batida',
        tipo_resposta: 'FOTO',
        resposta: null,
        foto_obrigatoria: 'S',
        ordem: 3,
        observacao: null,
        criado_em: demoCreated,
        atualizado_em: demoCreated,
      },
    );
    this.fotos.push({
      cod_cicom: 482,
      cod_foto_checklist: ++this.seqFoto,
      cod_checklist: 1007,
      cod_item_categoria: demoItem1,
      chave: 'seed/image_1.png',
      extensao: 'png',
      descricao: '1. Frente do veículo',
      criado_em: demoCreated,
      atualizado_em: demoCreated,
    });

    this.seqChecklist = 1010;
  }

  async obterLicencaModulo(codCicom: number): Promise<ModuloChecklistAcesso | null> {
    return this.licencas.get(codCicom) ?? null;
  }

  private normalizePlaca(placa: string): string {
    return placa.replace(/[^a-zA-Z0-9]/g, '').toUpperCase();
  }

  async buscarVeiculoPorPlaca(
    _codCicom: number,
    placa: string,
  ): Promise<VeiculoClienteCadastro | null> {
    const alvo = this.normalizePlaca(placa);
    if (!alvo) return null;

    for (const veiculo of this.veiculos.values()) {
      if (this.normalizePlaca(veiculo.placa) === alvo) {
        const codCliente = this.veiculoClienteVinculo.get(veiculo.cod_veiculo_cliente);
        const cliente = (codCliente ? this.clientes.get(codCliente) : undefined) ?? {
          cod_cliente: 1,
          nome: 'Cliente não informado',
        };
        return { veiculo, cliente };
      }
    }
    return null;
  }

  async resolverOuCadastrarVeiculo(
    codCicom: number,
    input: ResolverVeiculoClienteInput,
  ): Promise<VeiculoClienteCadastro> {
    const telefoneNormalizado =
      input.cliente_telefone !== undefined
        ? normalizarTelefoneCadastroBR(input.cliente_telefone) || null
        : undefined;

    const existente = await this.buscarVeiculoPorPlaca(codCicom, input.placa);
    if (existente) {
      existente.veiculo.marca_modelo = input.marca_modelo;
      existente.cliente.nome = input.cliente_nome;
      if (telefoneNormalizado !== undefined && telefoneNormalizado !== null) {
        // Só preenche/ajusta se informado; se já estiver ok mantém sem alterar
        if (existente.cliente.telefone !== telefoneNormalizado) {
          existente.cliente.telefone = telefoneNormalizado;
        }
      } else if (existente.cliente.telefone) {
        existente.cliente.telefone = normalizarTelefoneCadastroBR(existente.cliente.telefone) || null;
      }
      this.persist();
      return existente;
    }

    const codCliente = ++this.seqCliente;
    const codVeiculo = ++this.seqVeiculo;
    const cliente: ClienteResumo = {
      cod_cliente: codCliente,
      nome: input.cliente_nome,
      telefone: telefoneNormalizado ?? null,
    };
    const veiculo: VeiculoResumo = {
      cod_veiculo_cliente: codVeiculo,
      placa: input.placa,
      marca_modelo: input.marca_modelo,
    };

    this.clientes.set(codCliente, cliente);
    this.veiculos.set(codVeiculo, veiculo);
    this.veiculoClienteVinculo.set(codVeiculo, codCliente);
    this.persist();
    return { veiculo, cliente };
  }

  async listarModelos(codCicom: number): Promise<ModeloChecklistCompleto[]> {
    return this.modelos.filter((m) => m.cod_cicom === codCicom);
  }

  async obterModelo(
    codCicom: number,
    codModeloChecklist: number,
  ): Promise<ModeloChecklistCompleto | null> {
    return (
      this.modelos.find(
        (m) => m.cod_cicom === codCicom && m.cod_modelo_checklist === codModeloChecklist,
      ) ?? null
    );
  }

  async criarModelo(
    codCicom: number,
    input: CriarModeloChecklistInput,
  ): Promise<ModeloChecklistCompleto> {
    const now = new Date().toISOString();
    const codModelo = ++this.seqModelo;

    const novoModelo: ModeloChecklistCompleto = {
      cod_cicom: codCicom,
      cod_modelo_checklist: codModelo,
      nome: input.nome,
      descricao: input.descricao ?? null,
      tipo_veiculo: input.tipo_veiculo,
      tipo_checklist: input.tipo_checklist,
      criado_em: now,
      atualizado_em: now,
      categorias: input.categorias.map((cat) => {
        const codCat = ++this.seqModeloCat;
        return {
          cod_cicom: codCicom,
          cod_modelo_categoria: codCat,
          cod_modelo_checklist: codModelo,
          titulo: cat.titulo,
          ordem: cat.ordem,
          criado_em: now,
          atualizado_em: now,
          itens: cat.itens.map((item) => ({
            cod_cicom: codCicom,
            cod_modelo_item: ++this.seqModeloItem,
            cod_modelo_categoria: codCat,
            descricao: item.descricao,
            tipo_resposta: item.tipo_resposta,
            foto_obrigatoria: item.foto_obrigatoria,
            ordem: item.ordem,
            criado_em: now,
            atualizado_em: now,
          })),
        };
      }),
    };

    this.modelos.push(novoModelo);
    this.persist();
    return novoModelo;
  }

  async atualizarModelo(
    codCicom: number,
    codModeloChecklist: number,
    input: CriarModeloChecklistInput,
  ): Promise<ModeloChecklistCompleto | null> {
    const idx = this.modelos.findIndex(
      (m) => m.cod_cicom === codCicom && m.cod_modelo_checklist === codModeloChecklist,
    );
    if (idx === -1) return null;

    const existing = this.modelos[idx]!;
    const now = new Date().toISOString();

    const atualizado: ModeloChecklistCompleto = {
      cod_cicom: codCicom,
      cod_modelo_checklist: codModeloChecklist,
      nome: input.nome,
      descricao: input.descricao ?? null,
      tipo_veiculo: input.tipo_veiculo,
      tipo_checklist: input.tipo_checklist,
      criado_em: existing.criado_em,
      atualizado_em: now,
      categorias: input.categorias.map((cat, catIdx) => {
        const codCat = ++this.seqModeloCat;
        return {
          cod_cicom: codCicom,
          cod_modelo_categoria: codCat,
          cod_modelo_checklist: codModeloChecklist,
          titulo: cat.titulo,
          ordem: cat.ordem ?? catIdx + 1,
          criado_em: now,
          atualizado_em: now,
          itens: cat.itens.map((item, itemIdx) => ({
            cod_cicom: codCicom,
            cod_modelo_item: ++this.seqModeloItem,
            cod_modelo_categoria: codCat,
            descricao: item.descricao,
            tipo_resposta: item.tipo_resposta,
            foto_obrigatoria: item.tipo_resposta === 'FOTO' ? 'S' : item.foto_obrigatoria,
            ordem: item.ordem ?? itemIdx + 1,
            criado_em: now,
            atualizado_em: now,
          })),
        };
      }),
    };

    this.modelos[idx] = atualizado;
    this.persist();
    return atualizado;
  }

  async excluirModelo(
    codCicom: number,
    codModeloChecklist: number,
  ): Promise<{ deleted: boolean; inUse?: boolean }> {
    const idx = this.modelos.findIndex(
      (m) => m.cod_cicom === codCicom && m.cod_modelo_checklist === codModeloChecklist,
    );
    if (idx === -1) return { deleted: false };

    const emUso = this.checklists.some(
      (c) => c.cod_cicom === codCicom && c.cod_modelo_checklist === codModeloChecklist,
    );
    if (emUso) {
      return { deleted: false, inUse: true };
    }

    this.modelos.splice(idx, 1);
    this.persist();
    return { deleted: true };
  }

  /**
   * Clona o modelo para as tabelas de execução (`checklist`, `categoria_checklist`, `item_categoria_checklist`).
   */
  async clonarModeloParaChecklist(
    input: CreateChecklistPersistenceInput,
  ): Promise<ChecklistDetalhado> {
    const now = new Date().toISOString();
    const codChecklist = ++this.seqChecklist;

    const checklist: Checklist = {
      cod_cicom: input.cod_cicom,
      cod_checklist: codChecklist,
      cod_modelo_checklist: input.modelo.cod_modelo_checklist,
      cod_checklist_origem: input.cod_checklist_origem,
      cod_cliente: input.cod_cliente,
      cod_veiculo_cliente: input.cod_veiculo_cliente,
      tipo_checklist: input.tipo_checklist,
      situacao: input.situacao,
      cod_os: input.cod_os,
      cod_orcamento: input.cod_orcamento,
      km_atual: input.km_atual,
      nivel_combustivel: input.nivel_combustivel,
      cod_profissional: input.cod_profissional,
      observacao: input.observacao,
      finalidade: input.finalidade,
      data_conclusao: null,
      token_acesso_hash: input.token_acesso_hash,
      expira_acesso_em: input.expira_acesso_em,
      criado_em: now,
      atualizado_em: now,
    };
    this.checklists.push(checklist);

    for (const modCat of input.modelo.categorias) {
      const codCat = ++this.seqCategoria;
      this.categorias.push({
        cod_cicom: input.cod_cicom,
        cod_categoria_checklist: codCat,
        cod_modelo_categoria: modCat.cod_modelo_categoria,
        cod_checklist: codChecklist,
        titulo: modCat.titulo,
        ordem: modCat.ordem,
        criado_em: now,
        atualizado_em: now,
      });

      for (const modItem of modCat.itens) {
        this.itens.push({
          cod_cicom: input.cod_cicom,
          cod_item_categoria: ++this.seqItem,
          cod_modelo_item: modItem.cod_modelo_item,
          cod_categoria_checklist: codCat,
          descricao: modItem.descricao,
          tipo_resposta: modItem.tipo_resposta,
          resposta: null,
          foto_obrigatoria: modItem.foto_obrigatoria,
          ordem: modItem.ordem,
          observacao: null,
          criado_em: now,
          atualizado_em: now,
        });
      }
    }

    this.persist();
    return this.montarDetalhado(checklist);
  }

  private montarDetalhado(checklist: Checklist): ChecklistDetalhado {
    const fotosChecklist = this.fotos
      .filter(
        (f) => f.cod_cicom === checklist.cod_cicom && f.cod_checklist === checklist.cod_checklist,
      )
      .map((f) => ({ ...f, url: this.storage.resolvePublicUrl(f.chave) }));

    const categorias: CategoriaComItens[] = this.categorias
      .filter(
        (c) => c.cod_cicom === checklist.cod_cicom && c.cod_checklist === checklist.cod_checklist,
      )
      .sort((a, b) => a.ordem - b.ordem)
      .map((cat) => {
        const itensCat = this.itens
          .filter(
            (i) =>
              i.cod_cicom === checklist.cod_cicom &&
              i.cod_categoria_checklist === cat.cod_categoria_checklist,
          )
          .sort((a, b) => a.ordem - b.ordem)
          .map((item) => ({
            ...item,
            fotos: fotosChecklist.filter((f) => f.cod_item_categoria === item.cod_item_categoria),
          }));

        return { ...cat, itens: itensCat };
      });

    const fotosLivres = fotosChecklist.filter(isFotoLivre);
    const modelo = this.modelos.find(
      (m) =>
        m.cod_cicom === checklist.cod_cicom &&
        m.cod_modelo_checklist === checklist.cod_modelo_checklist,
    );

    return {
      ...checklist,
      veiculo: this.veiculos.get(checklist.cod_veiculo_cliente) ?? {
        cod_veiculo_cliente: checklist.cod_veiculo_cliente,
        placa: `VEI-${checklist.cod_veiculo_cliente}`,
        marca_modelo: `Veículo #${checklist.cod_veiculo_cliente}`,
      },
      cliente: this.clientes.get(checklist.cod_cliente) ?? {
        cod_cliente: checklist.cod_cliente,
        nome: `Cliente #${checklist.cod_cliente}`,
      },
      modelo_nome: modelo?.nome,
      categorias,
      fotos_livres: fotosLivres,
      progresso: calcularProgressoChecklist(categorias, fotosLivres),
      dias_para_expiracao: calcularDiasParaExpiracao(checklist),
    };
  }

  private montarResumoCard(detalhado: ChecklistDetalhado): ChecklistResumoCard {
    return {
      cod_cicom: detalhado.cod_cicom,
      cod_checklist: detalhado.cod_checklist,
      cod_modelo_checklist: detalhado.cod_modelo_checklist,
      cod_cliente: detalhado.cod_cliente,
      cod_veiculo_cliente: detalhado.cod_veiculo_cliente,
      cliente_nome: detalhado.cliente?.nome ?? `Cliente #${detalhado.cod_cliente}`,
      veiculo_modelo: detalhado.veiculo?.marca_modelo ?? `Veículo #${detalhado.cod_veiculo_cliente}`,
      veiculo_placa: detalhado.veiculo?.placa ?? '',
      finalidade: detalhado.finalidade,
      tipo_checklist: detalhado.tipo_checklist,
      situacao: detalhado.situacao,
      cod_os: detalhado.cod_os,
      cod_orcamento: detalhado.cod_orcamento,
      progresso: detalhado.progresso,
      dias_para_expiracao: detalhado.dias_para_expiracao,
      criado_em: detalhado.criado_em,
      atualizado_em: detalhado.atualizado_em,
    };
  }

  async listarChecklists(
    codCicom: number,
    query: ListarChecklistsQuery,
  ): Promise<PaginatedResponse<ChecklistResumoCard>> {
    const q = query.q?.toLowerCase().trim();

    const cards = this.checklists
      .filter((c) => c.cod_cicom === codCicom)
      .filter((c) => (query.situacao ? c.situacao === query.situacao : true))
      .filter((c) => (query.finalidade ? c.finalidade === query.finalidade : true))
      .filter((c) => (query.tipo_checklist ? c.tipo_checklist === query.tipo_checklist : true))
      .filter((c) =>
        query.sem_vinculo_os !== undefined
          ? query.sem_vinculo_os
            ? !hasVinculoOsOuOrcamento(c)
            : hasVinculoOsOuOrcamento(c)
          : true,
      )
      .filter((c) =>
        query.cod_veiculo_cliente ? c.cod_veiculo_cliente === query.cod_veiculo_cliente : true,
      )
      .filter((c) => (query.cod_cliente ? c.cod_cliente === query.cod_cliente : true))
      .sort((a, b) => b.criado_em.localeCompare(a.criado_em))
      .map((c) => this.montarResumoCard(this.montarDetalhado(c)))
      .filter((card) => {
        if (!q) return true;
        const haystack = [
          card.veiculo_placa,
          card.veiculo_modelo,
          card.cliente_nome,
          card.cod_os ? `os ${card.cod_os} #${card.cod_os}` : '',
          card.cod_orcamento ? `orc ${card.cod_orcamento} #${card.cod_orcamento}` : '',
        ]
          .join(' ')
          .toLowerCase();
        return haystack.includes(q);
      });

    const total = cards.length;
    const start = (query.page - 1) * query.page_size;
    return {
      items: cards.slice(start, start + query.page_size),
      total,
      page: query.page,
      page_size: query.page_size,
    };
  }

  async obterChecklistDetalhado(
    codCicom: number,
    codChecklist: number,
  ): Promise<ChecklistDetalhado | null> {
    const found = this.checklists.find(
      (c) => c.cod_cicom === codCicom && c.cod_checklist === codChecklist,
    );
    return found ? this.montarDetalhado(found) : null;
  }

  async obterChecklistPorTokenHash(tokenHash: string): Promise<ChecklistDetalhado | null> {
    const found = this.checklists.find((c) => c.token_acesso_hash === tokenHash);
    return found ? this.montarDetalhado(found) : null;
  }

  async atualizarChecklist(
    codCicom: number,
    codChecklist: number,
    patch: Partial<Checklist>,
  ): Promise<ChecklistDetalhado | null> {
    const found = this.checklists.find(
      (c) => c.cod_cicom === codCicom && c.cod_checklist === codChecklist,
    );
    if (!found) return null;

    Object.assign(found, patch, { atualizado_em: new Date().toISOString() });
    this.persist();
    return this.montarDetalhado(found);
  }

  async atualizarItem(
    codCicom: number,
    codChecklist: number,
    codItemCategoria: number,
    patch: Partial<Pick<ItemCategoriaChecklist, 'resposta' | 'observacao'>>,
  ): Promise<ItemCategoriaChecklist | null> {
    const catIds = new Set(
      this.categorias
        .filter((c) => c.cod_cicom === codCicom && c.cod_checklist === codChecklist)
        .map((c) => c.cod_categoria_checklist),
    );

    const item = this.itens.find(
      (i) =>
        i.cod_cicom === codCicom &&
        i.cod_item_categoria === codItemCategoria &&
        catIds.has(i.cod_categoria_checklist),
    );
    if (!item) return null;

    Object.assign(item, patch, { atualizado_em: new Date().toISOString() });
    this.persist();
    return { ...item };
  }

  async adicionarFoto(params: {
    cod_cicom: number;
    cod_checklist: number;
    cod_item_categoria: number | null;
    chave: string;
    extensao: string;
    descricao: string | null;
  }): Promise<FotoChecklist> {
    const now = new Date().toISOString();
    const foto: FotoChecklist = {
      cod_cicom: params.cod_cicom,
      cod_foto_checklist: ++this.seqFoto,
      cod_checklist: params.cod_checklist,
      cod_item_categoria: params.cod_item_categoria,
      chave: params.chave,
      extensao: params.extensao,
      descricao: params.descricao,
      criado_em: now,
      atualizado_em: now,
    };
    this.fotos.push(foto);
    this.persist();
    return { ...foto, url: this.storage.resolvePublicUrl(foto.chave) };
  }

  async obterFoto(
    codCicom: number,
    codChecklist: number,
    codFotoChecklist: number,
  ): Promise<FotoChecklist | null> {
    return (
      this.fotos.find(
        (f) =>
          f.cod_cicom === codCicom &&
          f.cod_checklist === codChecklist &&
          f.cod_foto_checklist === codFotoChecklist,
      ) ?? null
    );
  }

  async atualizarFoto(
    codCicom: number,
    codChecklist: number,
    codFotoChecklist: number,
    patch: { descricao: string | null },
  ): Promise<FotoChecklist | null> {
    const found = this.fotos.find(
      (f) =>
        f.cod_cicom === codCicom &&
        f.cod_checklist === codChecklist &&
        f.cod_foto_checklist === codFotoChecklist,
    );
    if (!found) return null;
    found.descricao = patch.descricao;
    found.atualizado_em = new Date().toISOString();
    this.persist();
    return { ...found, url: this.storage.resolvePublicUrl(found.chave) };
  }

  async removerFoto(
    codCicom: number,
    codChecklist: number,
    codFotoChecklist: number,
  ): Promise<void> {
    const idx = this.fotos.findIndex(
      (f) =>
        f.cod_cicom === codCicom &&
        f.cod_checklist === codChecklist &&
        f.cod_foto_checklist === codFotoChecklist,
    );
    if (idx !== -1) {
      this.fotos.splice(idx, 1);
      this.persist();
    }
  }

  async listarElegiveisImportacao(
    codCicom: number,
    codVeiculoCliente: number,
  ): Promise<ChecklistResumoCard[]> {
    return this.checklists
      .filter(
        (c) =>
          c.cod_cicom === codCicom &&
          c.cod_veiculo_cliente === codVeiculoCliente &&
          isElegivelParaImportacao(c),
      )
      .sort((a, b) => b.criado_em.localeCompare(a.criado_em))
      .map((c) => this.montarResumoCard(this.montarDetalhado(c)));
  }

  async listarElegiveisExclusaoRetencao(
    agora: Date,
    diasRetencao: number,
  ): Promise<Array<{ checklist: Checklist; fotos: FotoChecklist[] }>> {
    return this.checklists
      .filter((c) => isElegivelParaExclusaoAutomatica(c, agora, diasRetencao))
      .map((checklist) => ({
        checklist,
        fotos: this.fotos.filter(
          (f) => f.cod_cicom === checklist.cod_cicom && f.cod_checklist === checklist.cod_checklist,
        ),
      }));
  }

  async excluirChecklistCascata(codCicom: number, codChecklist: number): Promise<void> {
    const catIds = new Set(
      this.categorias
        .filter((c) => c.cod_cicom === codCicom && c.cod_checklist === codChecklist)
        .map((c) => c.cod_categoria_checklist),
    );

    for (let i = this.fotos.length - 1; i >= 0; i--) {
      const f = this.fotos[i];
      if (f && f.cod_cicom === codCicom && f.cod_checklist === codChecklist) {
        this.fotos.splice(i, 1);
      }
    }
    for (let i = this.itens.length - 1; i >= 0; i--) {
      const item = this.itens[i];
      if (item && item.cod_cicom === codCicom && catIds.has(item.cod_categoria_checklist)) {
        this.itens.splice(i, 1);
      }
    }
    for (let i = this.categorias.length - 1; i >= 0; i--) {
      const cat = this.categorias[i];
      if (cat && cat.cod_cicom === codCicom && cat.cod_checklist === codChecklist) {
        this.categorias.splice(i, 1);
      }
    }
    const idx = this.checklists.findIndex(
      (c) => c.cod_cicom === codCicom && c.cod_checklist === codChecklist,
    );
    if (idx !== -1) {
      this.checklists.splice(idx, 1);
      this.persist();
    }
  }

  async adicionarCategoriaExecucao(
    codCicom: number,
    codChecklist: number,
    input: { titulo: string; ordem: number },
  ): Promise<CategoriaChecklist> {
    const now = new Date().toISOString();
    const nova: CategoriaChecklist = {
      cod_cicom: codCicom,
      cod_categoria_checklist: ++this.seqCategoria,
      cod_modelo_categoria: null, // categoria manual
      cod_checklist: codChecklist,
      titulo: input.titulo,
      ordem: input.ordem,
      criado_em: now,
      atualizado_em: now,
    };
    this.categorias.push(nova);
    this.persist();
    return { ...nova };
  }

  async atualizarCategoriaExecucao(
    codCicom: number,
    codChecklist: number,
    codCategoria: number,
    patch: { titulo?: string; ordem?: number },
  ): Promise<CategoriaChecklist | null> {
    const cat = this.categorias.find(
      (c) =>
        c.cod_cicom === codCicom &&
        c.cod_checklist === codChecklist &&
        c.cod_categoria_checklist === codCategoria,
    );
    if (!cat) return null;
    if (patch.titulo !== undefined) cat.titulo = patch.titulo;
    if (patch.ordem !== undefined) cat.ordem = patch.ordem;
    cat.atualizado_em = new Date().toISOString();
    this.persist();
    return { ...cat };
  }

  async excluirCategoriaExecucao(
    codCicom: number,
    codChecklist: number,
    codCategoria: number,
  ): Promise<{ deleted: boolean; fotosRemovidas: FotoChecklist[] }> {
    const catIdx = this.categorias.findIndex(
      (c) =>
        c.cod_cicom === codCicom &&
        c.cod_checklist === codChecklist &&
        c.cod_categoria_checklist === codCategoria,
    );
    if (catIdx === -1) return { deleted: false, fotosRemovidas: [] };

    const itemIds = new Set(
      this.itens
        .filter((i) => i.cod_cicom === codCicom && i.cod_categoria_checklist === codCategoria)
        .map((i) => i.cod_item_categoria),
    );

    const fotosRemovidas: FotoChecklist[] = [];
    for (let i = this.fotos.length - 1; i >= 0; i--) {
      const f = this.fotos[i];
      if (
        f &&
        f.cod_cicom === codCicom &&
        f.cod_checklist === codChecklist &&
        f.cod_item_categoria !== null &&
        itemIds.has(f.cod_item_categoria)
      ) {
        fotosRemovidas.push({ ...f });
        this.fotos.splice(i, 1);
      }
    }

    for (let i = this.itens.length - 1; i >= 0; i--) {
      const it = this.itens[i];
      if (it && it.cod_cicom === codCicom && it.cod_categoria_checklist === codCategoria) {
        this.itens.splice(i, 1);
      }
    }

    this.categorias.splice(catIdx, 1);
    this.persist();
    return { deleted: true, fotosRemovidas };
  }

  async adicionarItemExecucao(
    codCicom: number,
    _codChecklist: number,
    codCategoria: number,
    input: {
      descricao: string;
      tipo_resposta: ItemCategoriaChecklist['tipo_resposta'];
      foto_obrigatoria: ItemCategoriaChecklist['foto_obrigatoria'];
      ordem: number;
    },
  ): Promise<ItemCategoriaChecklist> {
    const now = new Date().toISOString();
    const novo: ItemCategoriaChecklist = {
      cod_cicom: codCicom,
      cod_item_categoria: ++this.seqItem,
      cod_modelo_item: null, // item manual
      cod_categoria_checklist: codCategoria,
      descricao: input.descricao,
      tipo_resposta: input.tipo_resposta,
      resposta: null,
      foto_obrigatoria: input.foto_obrigatoria,
      ordem: input.ordem,
      observacao: null,
      criado_em: now,
      atualizado_em: now,
    };
    this.itens.push(novo);
    this.persist();
    return { ...novo };
  }

  async atualizarItemExecucaoConfig(
    codCicom: number,
    codChecklist: number,
    codItemCategoria: number,
    patch: {
      descricao?: string;
      tipo_resposta?: ItemCategoriaChecklist['tipo_resposta'];
      foto_obrigatoria?: ItemCategoriaChecklist['foto_obrigatoria'];
      ordem?: number;
    },
  ): Promise<ItemCategoriaChecklist | null> {
    const catIds = new Set(
      this.categorias
        .filter((c) => c.cod_cicom === codCicom && c.cod_checklist === codChecklist)
        .map((c) => c.cod_categoria_checklist),
    );
    const item = this.itens.find(
      (i) =>
        i.cod_cicom === codCicom &&
        i.cod_item_categoria === codItemCategoria &&
        catIds.has(i.cod_categoria_checklist),
    );
    if (!item) return null;

    if (patch.descricao !== undefined) item.descricao = patch.descricao;
    if (patch.tipo_resposta !== undefined) {
      if (item.tipo_resposta !== patch.tipo_resposta) {
        item.resposta = null; // limpa resposta incompatível ao alterar o tipo
      }
      item.tipo_resposta = patch.tipo_resposta;
    }
    if (patch.foto_obrigatoria !== undefined) item.foto_obrigatoria = patch.foto_obrigatoria;
    if (patch.ordem !== undefined) item.ordem = patch.ordem;
    item.atualizado_em = new Date().toISOString();
    this.persist();
    return { ...item };
  }

  async excluirItemExecucao(
    codCicom: number,
    codChecklist: number,
    codItemCategoria: number,
  ): Promise<{ deleted: boolean; fotosRemovidas: FotoChecklist[] }> {
    const catIds = new Set(
      this.categorias
        .filter((c) => c.cod_cicom === codCicom && c.cod_checklist === codChecklist)
        .map((c) => c.cod_categoria_checklist),
    );
    const itemIdx = this.itens.findIndex(
      (i) =>
        i.cod_cicom === codCicom &&
        i.cod_item_categoria === codItemCategoria &&
        catIds.has(i.cod_categoria_checklist),
    );
    if (itemIdx === -1) return { deleted: false, fotosRemovidas: [] };

    const fotosRemovidas: FotoChecklist[] = [];
    for (let i = this.fotos.length - 1; i >= 0; i--) {
      const f = this.fotos[i];
      if (
        f &&
        f.cod_cicom === codCicom &&
        f.cod_checklist === codChecklist &&
        f.cod_item_categoria === codItemCategoria
      ) {
        fotosRemovidas.push({ ...f });
        this.fotos.splice(i, 1);
      }
    }

    this.itens.splice(itemIdx, 1);
    this.persist();
    return { deleted: true, fotosRemovidas };
  }
}

