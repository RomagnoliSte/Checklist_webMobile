import type { Pool, PoolConnection, ResultSetHeader, RowDataPacket } from 'mysql2/promise';
import {
  calcularDiasParaExpiracao,
  calcularProgressoChecklist,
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
  type ModeloCategoriaComItens,
  type ModeloChecklistCompleto,
  type ModuloChecklistAcesso,
  type PaginatedResponse,
  type ResolverVeiculoClienteInput,
  type SistemaOrigem,
  type VeiculoClienteCadastro,
  type VeiculoResumo,
} from '@checklist/shared';
import { getMySqlPool } from '../database/pool.js';
import type { StorageService } from '../services/storage.service.js';
import type {
  ChecklistRepository,
  CreateChecklistPersistenceInput,
} from './contracts.js';

function toIso(value: unknown): string {
  if (value instanceof Date) return value.toISOString();
  if (typeof value === 'string') {
    const dt = new Date(value);
    return Number.isNaN(dt.getTime()) ? value : dt.toISOString();
  }
  return new Date().toISOString();
}

function toNullableIso(value: unknown): string | null {
  if (value === null || value === undefined) return null;
  return toIso(value);
}

function toMySqlDateTime(iso: string | null | undefined): Date | null {
  if (!iso) return null;
  const dt = new Date(iso);
  return Number.isNaN(dt.getTime()) ? null : dt;
}

function normalizePlacaKey(placa: string): string {
  return placa.replace(/[^a-zA-Z0-9]/g, '').toUpperCase();
}

function mapChecklistRow(row: RowDataPacket): Checklist {
  return {
    cod_cicom: Number(row.cod_cicom),
    cod_checklist: Number(row.cod_checklist),
    cod_modelo_checklist: Number(row.cod_modelo_checklist),
    cod_checklist_origem:
      row.cod_checklist_origem !== null ? Number(row.cod_checklist_origem) : null,
    cod_cliente: Number(row.cod_cliente),
    cod_veiculo_cliente: Number(row.cod_veiculo_cliente),
    tipo_checklist: row.tipo_checklist,
    situacao: row.situacao,
    cod_os: row.cod_os !== null ? Number(row.cod_os) : null,
    cod_orcamento: row.cod_orcamento !== null ? Number(row.cod_orcamento) : null,
    km_atual: row.km_atual !== null ? Number(row.km_atual) : null,
    nivel_combustivel: row.nivel_combustivel ?? null,
    cod_profissional: row.cod_profissional !== null ? Number(row.cod_profissional) : null,
    observacao: row.observacao ?? null,
    finalidade: row.finalidade,
    data_conclusao: toNullableIso(row.data_conclusao),
    token_acesso_hash: row.token_acesso_hash ?? null,
    expira_acesso_em: toNullableIso(row.expira_acesso_em),
    criado_em: toIso(row.criado_em),
    atualizado_em: toIso(row.atualizado_em),
  };
}

function mapFotoRow(row: RowDataPacket, storage: StorageService): FotoChecklist {
  const chave = String(row.chave);
  return {
    cod_cicom: Number(row.cod_cicom),
    cod_foto_checklist: Number(row.cod_foto_checklist),
    cod_checklist: Number(row.cod_checklist),
    cod_item_categoria:
      row.cod_item_categoria !== null ? Number(row.cod_item_categoria) : null,
    chave,
    extensao: String(row.extensao),
    descricao: row.descricao ?? null,
    url: storage.resolvePublicUrl(chave),
    criado_em: toIso(row.criado_em),
    atualizado_em: toIso(row.atualizado_em),
  };
}

export class MySqlChecklistRepository implements ChecklistRepository {
  constructor(private readonly storage: StorageService) {}

  private get pool(): Pool {
    return getMySqlPool();
  }

  private async withTransaction<T>(fn: (conn: PoolConnection) => Promise<T>): Promise<T> {
    const conn = await this.pool.getConnection();
    try {
      await conn.beginTransaction();
      const result = await fn(conn);
      await conn.commit();
      return result;
    } catch (err) {
      await conn.rollback();
      throw err;
    } finally {
      conn.release();
    }
  }

  // ==========================================================================
  // LICENÇA DO MÓDULO
  // ==========================================================================

  async obterLicencaModulo(codCicom: number): Promise<ModuloChecklistAcesso | null> {
    const [rows] = await this.pool.query<RowDataPacket[]>(
      `SELECT cod_cicom, oficina_nome, modulo_checklist_ativo, possui_autoserv, possui_mecauto
       FROM licenca_modulo_checklist
       WHERE cod_cicom = ?`,
      [codCicom],
    );
    const row = rows[0];
    if (!row) return null;

    const sistemas: SistemaOrigem[] = [];
    if (String(row.possui_autoserv).toUpperCase() === 'S') sistemas.push('AUTOSERV');
    if (String(row.possui_mecauto).toUpperCase() === 'S') sistemas.push('MECAUTO');

    return {
      cod_cicom: Number(row.cod_cicom),
      oficina_nome: String(row.oficina_nome),
      modulo_checklist_ativo: String(row.modulo_checklist_ativo).toUpperCase() === 'S',
      sistemas_ativos: sistemas,
    };
  }

  // ==========================================================================
  // VEÍCULOS E CLIENTES
  // ==========================================================================

  async buscarVeiculoPorPlaca(
    codCicom: number,
    placa: string,
  ): Promise<VeiculoClienteCadastro | null> {
    const alvo = normalizePlacaKey(placa);
    if (!alvo) return null;

    const [rows] = await this.pool.query<RowDataPacket[]>(
      `SELECT
         v.cod_veiculo_cliente, v.placa, v.marca_modelo, v.ano, v.cor,
         c.cod_cliente, c.nome AS cliente_nome, c.telefone AS cliente_telefone
       FROM veiculo_cliente_checklist v
       INNER JOIN cliente_checklist c
         ON c.cod_cicom = v.cod_cicom AND c.cod_cliente = v.cod_cliente
       WHERE v.cod_cicom = ?
         AND UPPER(REPLACE(REPLACE(v.placa, '-', ''), ' ', '')) = ?
       LIMIT 1`,
      [codCicom, alvo],
    );

    const row = rows[0];
    if (!row) return null;

    return {
      veiculo: {
        cod_veiculo_cliente: Number(row.cod_veiculo_cliente),
        placa: String(row.placa),
        marca_modelo: String(row.marca_modelo),
        ano: row.ano !== null ? Number(row.ano) : null,
        cor: row.cor ?? null,
      },
      cliente: {
        cod_cliente: Number(row.cod_cliente),
        nome: String(row.cliente_nome),
        telefone: row.cliente_telefone ?? null,
      },
    };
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
      await this.withTransaction(async (conn) => {
        await conn.query(
          `UPDATE veiculo_cliente_checklist
           SET marca_modelo = ?
           WHERE cod_cicom = ? AND cod_veiculo_cliente = ?`,
          [input.marca_modelo, codCicom, existente.veiculo.cod_veiculo_cliente],
        );

        const nextTelefone =
          telefoneNormalizado !== undefined && telefoneNormalizado !== null
            ? telefoneNormalizado
            : existente.cliente.telefone
              ? normalizarTelefoneCadastroBR(existente.cliente.telefone) || null
              : null;

        await conn.query(
          `UPDATE cliente_checklist
           SET nome = ?, telefone = ?
           WHERE cod_cicom = ? AND cod_cliente = ?`,
          [input.cliente_nome, nextTelefone, codCicom, existente.cliente.cod_cliente],
        );

        existente.veiculo.marca_modelo = input.marca_modelo;
        existente.cliente.nome = input.cliente_nome;
        existente.cliente.telefone = nextTelefone;
      });
      return existente;
    }

    return this.withTransaction(async (conn) => {
      const [cliRes] = await conn.query<ResultSetHeader>(
        `INSERT INTO cliente_checklist (cod_cicom, nome, telefone)
         VALUES (?, ?, ?)`,
        [codCicom, input.cliente_nome, telefoneNormalizado ?? null],
      );
      const codCliente = Number(cliRes.insertId);

      const [veiRes] = await conn.query<ResultSetHeader>(
        `INSERT INTO veiculo_cliente_checklist (cod_cicom, cod_cliente, placa, marca_modelo)
         VALUES (?, ?, ?, ?)`,
        [codCicom, codCliente, input.placa, input.marca_modelo],
      );
      const codVeiculo = Number(veiRes.insertId);

      return {
        veiculo: {
          cod_veiculo_cliente: codVeiculo,
          placa: input.placa,
          marca_modelo: input.marca_modelo,
        },
        cliente: {
          cod_cliente: codCliente,
          nome: input.cliente_nome,
          telefone: telefoneNormalizado ?? null,
        },
      };
    });
  }

  // ==========================================================================
  // MODELOS DE CHECKLIST
  // ==========================================================================

  private async hydrateModelos(
    codCicom: number,
    modeloRows: RowDataPacket[],
  ): Promise<ModeloChecklistCompleto[]> {
    if (modeloRows.length === 0) return [];

    const modeloIds = modeloRows.map((r) => Number(r.cod_modelo_checklist));
    const [catRows] = await this.pool.query<RowDataPacket[]>(
      `SELECT * FROM modelo_categoria_checklist
       WHERE cod_cicom = ? AND cod_modelo_checklist IN (?)
       ORDER BY ordem ASC, cod_modelo_categoria ASC`,
      [codCicom, modeloIds],
    );

    const catIds = catRows.map((r) => Number(r.cod_modelo_categoria));
    let itemRows: RowDataPacket[] = [];
    if (catIds.length > 0) {
      const [rows] = await this.pool.query<RowDataPacket[]>(
        `SELECT * FROM modelo_item_checklist
         WHERE cod_cicom = ? AND cod_modelo_categoria IN (?)
         ORDER BY ordem ASC, cod_modelo_item ASC`,
        [codCicom, catIds],
      );
      itemRows = rows;
    }

    return modeloRows.map((m) => {
      const codModelo = Number(m.cod_modelo_checklist);
      const categorias: ModeloCategoriaComItens[] = catRows
        .filter((c) => Number(c.cod_modelo_checklist) === codModelo)
        .map((c) => {
          const codCat = Number(c.cod_modelo_categoria);
          return {
            cod_cicom: Number(c.cod_cicom),
            cod_modelo_categoria: codCat,
            cod_modelo_checklist: codModelo,
            titulo: String(c.titulo),
            ordem: Number(c.ordem),
            criado_em: toIso(c.criado_em),
            atualizado_em: toIso(c.atualizado_em),
            itens: itemRows
              .filter((i) => Number(i.cod_modelo_categoria) === codCat)
              .map((i) => ({
                cod_cicom: Number(i.cod_cicom),
                cod_modelo_item: Number(i.cod_modelo_item),
                cod_modelo_categoria: codCat,
                descricao: String(i.descricao),
                tipo_resposta: i.tipo_resposta,
                foto_obrigatoria: i.foto_obrigatoria,
                ordem: Number(i.ordem),
                criado_em: toIso(i.criado_em),
                atualizado_em: toIso(i.atualizado_em),
              })),
          };
        });

      return {
        cod_cicom: Number(m.cod_cicom),
        cod_modelo_checklist: codModelo,
        nome: String(m.nome),
        descricao: m.descricao ?? null,
        tipo_veiculo: m.tipo_veiculo,
        tipo_checklist: m.tipo_checklist,
        criado_em: toIso(m.criado_em),
        atualizado_em: toIso(m.atualizado_em),
        categorias,
      };
    });
  }

  async listarModelos(codCicom: number): Promise<ModeloChecklistCompleto[]> {
    const [rows] = await this.pool.query<RowDataPacket[]>(
      `SELECT * FROM modelo_checklist
       WHERE cod_cicom = ?
       ORDER BY cod_modelo_checklist ASC`,
      [codCicom],
    );
    return this.hydrateModelos(codCicom, rows);
  }

  async obterModelo(
    codCicom: number,
    codModeloChecklist: number,
  ): Promise<ModeloChecklistCompleto | null> {
    const [rows] = await this.pool.query<RowDataPacket[]>(
      `SELECT * FROM modelo_checklist
       WHERE cod_cicom = ? AND cod_modelo_checklist = ?
       LIMIT 1`,
      [codCicom, codModeloChecklist],
    );
    const hydrated = await this.hydrateModelos(codCicom, rows);
    return hydrated[0] ?? null;
  }

  async criarModelo(
    codCicom: number,
    input: CriarModeloChecklistInput,
  ): Promise<ModeloChecklistCompleto> {
    const codModelo = await this.withTransaction(async (conn) => {
      const [modRes] = await conn.query<ResultSetHeader>(
        `INSERT INTO modelo_checklist
           (cod_cicom, nome, descricao, tipo_veiculo, tipo_checklist)
         VALUES (?, ?, ?, ?, ?)`,
        [
          codCicom,
          input.nome,
          input.descricao ?? null,
          input.tipo_veiculo,
          input.tipo_checklist,
        ],
      );
      const insertedModeloId = Number(modRes.insertId);

      for (const [catIdx, cat] of input.categorias.entries()) {
        const [catRes] = await conn.query<ResultSetHeader>(
          `INSERT INTO modelo_categoria_checklist
             (cod_cicom, cod_modelo_checklist, titulo, ordem)
           VALUES (?, ?, ?, ?)`,
          [codCicom, insertedModeloId, cat.titulo, cat.ordem ?? catIdx + 1],
        );
        const insertedCatId = Number(catRes.insertId);

        for (const [itemIdx, item] of cat.itens.entries()) {
          await conn.query(
            `INSERT INTO modelo_item_checklist
               (cod_cicom, cod_modelo_categoria, descricao, tipo_resposta, foto_obrigatoria, ordem)
             VALUES (?, ?, ?, ?, ?, ?)`,
            [
              codCicom,
              insertedCatId,
              item.descricao,
              item.tipo_resposta,
              item.tipo_resposta === 'FOTO' ? 'S' : item.foto_obrigatoria,
              item.ordem ?? itemIdx + 1,
            ],
          );
        }
      }

      return insertedModeloId;
    });

    const created = await this.obterModelo(codCicom, codModelo);
    if (!created) {
      throw new Error('Falha ao recarregar modelo criado no MySQL.');
    }
    return created;
  }

  async atualizarModelo(
    codCicom: number,
    codModeloChecklist: number,
    input: CriarModeloChecklistInput,
  ): Promise<ModeloChecklistCompleto | null> {
    const exists = await this.obterModelo(codCicom, codModeloChecklist);
    if (!exists) return null;

    await this.withTransaction(async (conn) => {
      await conn.query(
        `UPDATE modelo_checklist
         SET nome = ?, descricao = ?, tipo_veiculo = ?, tipo_checklist = ?
         WHERE cod_cicom = ? AND cod_modelo_checklist = ?`,
        [
          input.nome,
          input.descricao ?? null,
          input.tipo_veiculo,
          input.tipo_checklist,
          codCicom,
          codModeloChecklist,
        ],
      );

      await conn.query(
        `DELETE FROM modelo_categoria_checklist
         WHERE cod_cicom = ? AND cod_modelo_checklist = ?`,
        [codCicom, codModeloChecklist],
      );

      for (const [catIdx, cat] of input.categorias.entries()) {
        const [catRes] = await conn.query<ResultSetHeader>(
          `INSERT INTO modelo_categoria_checklist
             (cod_cicom, cod_modelo_checklist, titulo, ordem)
           VALUES (?, ?, ?, ?)`,
          [codCicom, codModeloChecklist, cat.titulo, cat.ordem ?? catIdx + 1],
        );
        const insertedCatId = Number(catRes.insertId);

        for (const [itemIdx, item] of cat.itens.entries()) {
          await conn.query(
            `INSERT INTO modelo_item_checklist
               (cod_cicom, cod_modelo_categoria, descricao, tipo_resposta, foto_obrigatoria, ordem)
             VALUES (?, ?, ?, ?, ?, ?)`,
            [
              codCicom,
              insertedCatId,
              item.descricao,
              item.tipo_resposta,
              item.tipo_resposta === 'FOTO' ? 'S' : item.foto_obrigatoria,
              item.ordem ?? itemIdx + 1,
            ],
          );
        }
      }
    });

    return this.obterModelo(codCicom, codModeloChecklist);
  }

  async excluirModelo(
    codCicom: number,
    codModeloChecklist: number,
  ): Promise<{ deleted: boolean; inUse?: boolean }> {
    const [useRows] = await this.pool.query<RowDataPacket[]>(
      `SELECT COUNT(*) AS total FROM checklist
       WHERE cod_cicom = ? AND cod_modelo_checklist = ?`,
      [codCicom, codModeloChecklist],
    );
    if (Number(useRows[0]?.total ?? 0) > 0) {
      return { deleted: false, inUse: true };
    }

    const [res] = await this.pool.query<ResultSetHeader>(
      `DELETE FROM modelo_checklist
       WHERE cod_cicom = ? AND cod_modelo_checklist = ?`,
      [codCicom, codModeloChecklist],
    );
    return { deleted: res.affectedRows > 0 };
  }

  async clonarModeloParaChecklist(
    input: CreateChecklistPersistenceInput,
  ): Promise<ChecklistDetalhado> {
    const codChecklist = await this.withTransaction(async (conn) => {
      const [chkRes] = await conn.query<ResultSetHeader>(
        `INSERT INTO checklist (
           cod_cicom, cod_modelo_checklist, cod_checklist_origem,
           cod_cliente, cod_veiculo_cliente, tipo_checklist, situacao,
           cod_os, cod_orcamento, km_atual, nivel_combustivel,
           cod_profissional, observacao, finalidade,
           token_acesso_hash, expira_acesso_em
         ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          input.cod_cicom,
          input.modelo.cod_modelo_checklist,
          input.cod_checklist_origem,
          input.cod_cliente,
          input.cod_veiculo_cliente,
          input.tipo_checklist,
          input.situacao,
          input.cod_os,
          input.cod_orcamento,
          input.km_atual,
          input.nivel_combustivel,
          input.cod_profissional,
          input.observacao,
          input.finalidade,
          input.token_acesso_hash,
          toMySqlDateTime(input.expira_acesso_em),
        ],
      );
      const insertedChecklistId = Number(chkRes.insertId);

      // Clona categorias e itens do modelo para as tabelas de execução
      for (const modCat of input.modelo.categorias) {
        const [catRes] = await conn.query<ResultSetHeader>(
          `INSERT INTO categoria_checklist
             (cod_cicom, cod_modelo_categoria, cod_checklist, titulo, ordem)
           VALUES (?, ?, ?, ?, ?)`,
          [
            input.cod_cicom,
            modCat.cod_modelo_categoria,
            insertedChecklistId,
            modCat.titulo,
            modCat.ordem,
          ],
        );
        const insertedCatId = Number(catRes.insertId);

        for (const modItem of modCat.itens) {
          await conn.query(
            `INSERT INTO item_categoria_checklist
               (cod_cicom, cod_modelo_item, cod_categoria_checklist, descricao, tipo_resposta, foto_obrigatoria, ordem)
             VALUES (?, ?, ?, ?, ?, ?, ?)`,
            [
              input.cod_cicom,
              modItem.cod_modelo_item,
              insertedCatId,
              modItem.descricao,
              modItem.tipo_resposta,
              modItem.foto_obrigatoria,
              modItem.ordem,
            ],
          );
        }
      }

      return insertedChecklistId;
    });

    const detalhado = await this.obterChecklistDetalhado(input.cod_cicom, codChecklist);
    if (!detalhado) {
      throw new Error('Falha ao carregar checklist recém-clonado no MySQL.');
    }
    return detalhado;
  }

  private async hydrateDetalhado(checklist: Checklist): Promise<ChecklistDetalhado> {
    const [
      [catRows],
      [fotoRows],
      [veiculoRows],
      [clienteRows],
      [modeloRows],
    ] = await Promise.all([
      this.pool.query<RowDataPacket[]>(
        `SELECT * FROM categoria_checklist
         WHERE cod_cicom = ? AND cod_checklist = ?
         ORDER BY ordem ASC, cod_categoria_checklist ASC`,
        [checklist.cod_cicom, checklist.cod_checklist],
      ),
      this.pool.query<RowDataPacket[]>(
        `SELECT * FROM foto_checklist
         WHERE cod_cicom = ? AND cod_checklist = ?
         ORDER BY cod_foto_checklist ASC`,
        [checklist.cod_cicom, checklist.cod_checklist],
      ),
      this.pool.query<RowDataPacket[]>(
        `SELECT cod_veiculo_cliente, placa, marca_modelo, ano, cor
         FROM veiculo_cliente_checklist
         WHERE cod_cicom = ? AND cod_veiculo_cliente = ?
         LIMIT 1`,
        [checklist.cod_cicom, checklist.cod_veiculo_cliente],
      ),
      this.pool.query<RowDataPacket[]>(
        `SELECT cod_cliente, nome, telefone
         FROM cliente_checklist
         WHERE cod_cicom = ? AND cod_cliente = ?
         LIMIT 1`,
        [checklist.cod_cicom, checklist.cod_cliente],
      ),
      this.pool.query<RowDataPacket[]>(
        `SELECT nome FROM modelo_checklist
         WHERE cod_cicom = ? AND cod_modelo_checklist = ?
         LIMIT 1`,
        [checklist.cod_cicom, checklist.cod_modelo_checklist],
      ),
    ]);

    const catIds = catRows.map((c) => Number(c.cod_categoria_checklist));
    let itemRows: RowDataPacket[] = [];
    if (catIds.length > 0) {
      const [rows] = await this.pool.query<RowDataPacket[]>(
        `SELECT * FROM item_categoria_checklist
         WHERE cod_cicom = ? AND cod_categoria_checklist IN (?)
         ORDER BY ordem ASC, cod_item_categoria ASC`,
        [checklist.cod_cicom, catIds],
      );
      itemRows = rows;
    }

    const fotosChecklist = fotoRows.map((r) => mapFotoRow(r, this.storage));

    const categorias: CategoriaComItens[] = catRows.map((c) => {
      const codCat = Number(c.cod_categoria_checklist);
      const baseCat: CategoriaChecklist = {
        cod_cicom: Number(c.cod_cicom),
        cod_categoria_checklist: codCat,
        cod_modelo_categoria:
          c.cod_modelo_categoria !== null ? Number(c.cod_modelo_categoria) : null,
        cod_checklist: Number(c.cod_checklist),
        titulo: String(c.titulo),
        ordem: Number(c.ordem),
        criado_em: toIso(c.criado_em),
        atualizado_em: toIso(c.atualizado_em),
      };

      const itens = itemRows
        .filter((i) => Number(i.cod_categoria_checklist) === codCat)
        .map((i) => {
          const codItem = Number(i.cod_item_categoria);
          return {
            cod_cicom: Number(i.cod_cicom),
            cod_item_categoria: codItem,
            cod_modelo_item: i.cod_modelo_item !== null ? Number(i.cod_modelo_item) : null,
            cod_categoria_checklist: codCat,
            descricao: String(i.descricao),
            tipo_resposta: i.tipo_resposta,
            resposta: i.resposta ?? null,
            foto_obrigatoria: i.foto_obrigatoria,
            ordem: Number(i.ordem),
            observacao: i.observacao ?? null,
            criado_em: toIso(i.criado_em),
            atualizado_em: toIso(i.atualizado_em),
            fotos: fotosChecklist.filter((f) => f.cod_item_categoria === codItem),
          };
        });

      return { ...baseCat, itens };
    });

    const fotosLivres = fotosChecklist.filter(isFotoLivre);
    const vRow = veiculoRows[0];
    const cRow = clienteRows[0];

    const veiculo: VeiculoResumo = vRow
      ? {
        cod_veiculo_cliente: Number(vRow.cod_veiculo_cliente),
        placa: String(vRow.placa),
        marca_modelo: String(vRow.marca_modelo),
        ano: vRow.ano !== null ? Number(vRow.ano) : null,
        cor: vRow.cor ?? null,
      }
      : {
        cod_veiculo_cliente: checklist.cod_veiculo_cliente,
        placa: `VEI-${checklist.cod_veiculo_cliente}`,
        marca_modelo: `Veículo #${checklist.cod_veiculo_cliente}`,
      };

    const cliente: ClienteResumo = cRow
      ? {
        cod_cliente: Number(cRow.cod_cliente),
        nome: String(cRow.nome),
        telefone: cRow.telefone ?? null,
      }
      : {
        cod_cliente: checklist.cod_cliente,
        nome: `Cliente #${checklist.cod_cliente}`,
      };

    return {
      ...checklist,
      veiculo,
      cliente,
      modelo_nome: modeloRows[0]?.nome ? String(modeloRows[0].nome) : undefined,
      categorias,
      fotos_livres: fotosLivres,
      progresso: calcularProgressoChecklist(categorias, fotosLivres),
      dias_para_expiracao: calcularDiasParaExpiracao(checklist),
    };
  }

  private toResumoCard(detalhado: ChecklistDetalhado): ChecklistResumoCard {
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
    const where: string[] = ['ch.cod_cicom = ?'];
    const params: unknown[] = [codCicom];

    if (query.situacao) {
      where.push('ch.situacao = ?');
      params.push(query.situacao);
    }
    if (query.finalidade) {
      where.push('ch.finalidade = ?');
      params.push(query.finalidade);
    }
    if (query.tipo_checklist) {
      where.push('ch.tipo_checklist = ?');
      params.push(query.tipo_checklist);
    }
    if (query.sem_vinculo_os === true) {
      where.push(
        '(ch.cod_os IS NULL OR ch.cod_os <= 0) AND (ch.cod_orcamento IS NULL OR ch.cod_orcamento <= 0)',
      );
    } else if (query.sem_vinculo_os === false) {
      where.push('((ch.cod_os IS NOT NULL AND ch.cod_os > 0) OR (ch.cod_orcamento IS NOT NULL AND ch.cod_orcamento > 0))');
    }
    if (query.cod_veiculo_cliente) {
      where.push('ch.cod_veiculo_cliente = ?');
      params.push(query.cod_veiculo_cliente);
    }
    if (query.cod_cliente) {
      where.push('ch.cod_cliente = ?');
      params.push(query.cod_cliente);
    }
    if (query.q && query.q.trim()) {
      const like = `%${query.q.trim().toLowerCase()}%`;
      const digitsOnly = query.q.replace(/\D/g, '');
      where.push(
        `(LOWER(COALESCE(v.placa, '')) LIKE ? OR LOWER(COALESCE(v.marca_modelo, '')) LIKE ? OR LOWER(COALESCE(cl.nome, '')) LIKE ? OR CAST(COALESCE(ch.cod_os, 0) AS CHAR) LIKE ? OR CAST(COALESCE(ch.cod_orcamento, 0) AS CHAR) LIKE ?)`,
      );
      params.push(
        like,
        like,
        like,
        digitsOnly ? `%${digitsOnly}%` : like,
        digitsOnly ? `%${digitsOnly}%` : like,
      );
    }

    const whereSql = where.join(' AND ');

    const [countRows] = await this.pool.query<RowDataPacket[]>(
      `SELECT COUNT(*) AS total
       FROM checklist ch
       LEFT JOIN veiculo_cliente_checklist v
         ON v.cod_cicom = ch.cod_cicom AND v.cod_veiculo_cliente = ch.cod_veiculo_cliente
       LEFT JOIN cliente_checklist cl
         ON cl.cod_cicom = ch.cod_cicom AND cl.cod_cliente = ch.cod_cliente
       WHERE ${whereSql}`,
      params,
    );
    const total = Number(countRows[0]?.total ?? 0);

    const offset = (query.page - 1) * query.page_size;
    const [rows] = await this.pool.query<RowDataPacket[]>(
      `SELECT ch.*
       FROM checklist ch
       LEFT JOIN veiculo_cliente_checklist v
         ON v.cod_cicom = ch.cod_cicom AND v.cod_veiculo_cliente = ch.cod_veiculo_cliente
       LEFT JOIN cliente_checklist cl
         ON cl.cod_cicom = ch.cod_cicom AND cl.cod_cliente = ch.cod_cliente
       WHERE ${whereSql}
       ORDER BY ch.criado_em DESC, ch.cod_checklist DESC
       LIMIT ? OFFSET ?`,
      [...params, query.page_size, offset],
    );

    const items = await Promise.all(
      rows.map(async (r) => this.toResumoCard(await this.hydrateDetalhado(mapChecklistRow(r)))),
    );

    return {
      items,
      total,
      page: query.page,
      page_size: query.page_size,
    };
  }

  async obterChecklistDetalhado(
    codCicom: number,
    codChecklist: number,
  ): Promise<ChecklistDetalhado | null> {
    const [rows] = await this.pool.query<RowDataPacket[]>(
      `SELECT * FROM checklist
       WHERE cod_cicom = ? AND cod_checklist = ?
       LIMIT 1`,
      [codCicom, codChecklist],
    );
    const row = rows[0];
    if (!row) return null;
    return this.hydrateDetalhado(mapChecklistRow(row));
  }

  async obterChecklistPorTokenHash(tokenHash: string): Promise<ChecklistDetalhado | null> {
    const [rows] = await this.pool.query<RowDataPacket[]>(
      `SELECT * FROM checklist
       WHERE token_acesso_hash = ?
       LIMIT 1`,
      [tokenHash],
    );
    const row = rows[0];
    if (!row) return null;
    return this.hydrateDetalhado(mapChecklistRow(row));
  }

  async atualizarChecklist(
    codCicom: number,
    codChecklist: number,
    patch: Partial<Checklist>,
  ): Promise<ChecklistDetalhado | null> {
    const allowedColumns: Array<keyof Checklist> = [
      'tipo_checklist',
      'situacao',
      'cod_os',
      'cod_orcamento',
      'km_atual',
      'nivel_combustivel',
      'cod_profissional',
      'observacao',
      'finalidade',
      'data_conclusao',
      'token_acesso_hash',
      'expira_acesso_em',
    ];

    const sets: string[] = [];
    const values: unknown[] = [];

    for (const col of allowedColumns) {
      if (col in patch) {
        sets.push(`${col} = ?`);
        const raw = patch[col];
        if (col === 'data_conclusao' || col === 'expira_acesso_em') {
          values.push(toMySqlDateTime(raw as string | null | undefined));
        } else {
          values.push(raw ?? null);
        }
      }
    }

    if (sets.length > 0) {
      await this.pool.query(
        `UPDATE checklist
         SET ${sets.join(', ')}
         WHERE cod_cicom = ? AND cod_checklist = ?`,
        [...values, codCicom, codChecklist],
      );
    }

    return this.obterChecklistDetalhado(codCicom, codChecklist);
  }

  async atualizarItem(
    codCicom: number,
    codChecklist: number,
    codItemCategoria: number,
    patch: Partial<Pick<ItemCategoriaChecklist, 'resposta' | 'observacao'>>,
  ): Promise<ItemCategoriaChecklist | null> {
    const [res] = await this.pool.query<ResultSetHeader>(
      `UPDATE item_categoria_checklist ic
       INNER JOIN categoria_checklist cc
         ON cc.cod_cicom = ic.cod_cicom AND cc.cod_categoria_checklist = ic.cod_categoria_checklist
       SET ic.resposta = ?, ic.observacao = ?
       WHERE ic.cod_cicom = ? AND cc.cod_checklist = ? AND ic.cod_item_categoria = ?`,
      [
        patch.resposta ?? null,
        patch.observacao ?? null,
        codCicom,
        codChecklist,
        codItemCategoria,
      ],
    );

    if (res.affectedRows === 0) return null;

    const [rows] = await this.pool.query<RowDataPacket[]>(
      `SELECT * FROM item_categoria_checklist
       WHERE cod_cicom = ? AND cod_item_categoria = ?
       LIMIT 1`,
      [codCicom, codItemCategoria],
    );
    const row = rows[0];
    if (!row) return null;

    return {
      cod_cicom: Number(row.cod_cicom),
      cod_item_categoria: Number(row.cod_item_categoria),
      cod_modelo_item: row.cod_modelo_item !== null ? Number(row.cod_modelo_item) : null,
      cod_categoria_checklist: Number(row.cod_categoria_checklist),
      descricao: String(row.descricao),
      tipo_resposta: row.tipo_resposta,
      resposta: row.resposta ?? null,
      foto_obrigatoria: row.foto_obrigatoria,
      ordem: Number(row.ordem),
      observacao: row.observacao ?? null,
      criado_em: toIso(row.criado_em),
      atualizado_em: toIso(row.atualizado_em),
    };
  }

  async adicionarFoto(params: {
    cod_cicom: number;
    cod_checklist: number;
    cod_item_categoria: number | null;
    chave: string;
    extensao: string;
    descricao: string | null;
  }): Promise<FotoChecklist> {
    const [res] = await this.pool.query<ResultSetHeader>(
      `INSERT INTO foto_checklist
         (cod_cicom, cod_checklist, cod_item_categoria, chave, extensao, descricao)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [
        params.cod_cicom,
        params.cod_checklist,
        params.cod_item_categoria,
        params.chave,
        params.extensao,
        params.descricao,
      ],
    );
    const foto = await this.obterFoto(
      params.cod_cicom,
      params.cod_checklist,
      Number(res.insertId),
    );
    if (!foto) {
      throw new Error('Falha ao recarregar foto recém-gravada no MySQL.');
    }
    return foto;
  }

  async obterFoto(
    codCicom: number,
    codChecklist: number,
    codFotoChecklist: number,
  ): Promise<FotoChecklist | null> {
    const [rows] = await this.pool.query<RowDataPacket[]>(
      `SELECT * FROM foto_checklist
       WHERE cod_cicom = ? AND cod_checklist = ? AND cod_foto_checklist = ?
       LIMIT 1`,
      [codCicom, codChecklist, codFotoChecklist],
    );
    return rows[0] ? mapFotoRow(rows[0], this.storage) : null;
  }

  async atualizarFoto(
    codCicom: number,
    codChecklist: number,
    codFotoChecklist: number,
    patch: { descricao: string | null },
  ): Promise<FotoChecklist | null> {
    const [res] = await this.pool.query<ResultSetHeader>(
      `UPDATE foto_checklist
       SET descricao = ?
       WHERE cod_cicom = ? AND cod_checklist = ? AND cod_foto_checklist = ?`,
      [patch.descricao, codCicom, codChecklist, codFotoChecklist],
    );
    if (res.affectedRows === 0) return null;
    return this.obterFoto(codCicom, codChecklist, codFotoChecklist);
  }

  async removerFoto(
    codCicom: number,
    codChecklist: number,
    codFotoChecklist: number,
  ): Promise<void> {
    await this.pool.query(
      `DELETE FROM foto_checklist
       WHERE cod_cicom = ? AND cod_checklist = ? AND cod_foto_checklist = ?`,
      [codCicom, codChecklist, codFotoChecklist],
    );
  }

  async listarElegiveisImportacao(
    codCicom: number,
    codVeiculoCliente: number,
  ): Promise<ChecklistResumoCard[]> {
    const [rows] = await this.pool.query<RowDataPacket[]>(
      `SELECT * FROM checklist
       WHERE cod_cicom = ?
         AND cod_veiculo_cliente = ?
         AND situacao = 'CONCLUIDO'
         AND (cod_os IS NULL OR cod_os <= 0)
         AND (cod_orcamento IS NULL OR cod_orcamento <= 0)
       ORDER BY criado_em DESC`,
      [codCicom, codVeiculoCliente],
    );

    return Promise.all(
      rows.map(async (r) => this.toResumoCard(await this.hydrateDetalhado(mapChecklistRow(r)))),
    );
  }

  async listarElegiveisExclusaoRetencao(
    agora: Date,
    diasRetencao: number,
  ): Promise<Array<{ checklist: Checklist; fotos: FotoChecklist[] }>> {
    const cutoff = new Date(agora.getTime() - diasRetencao * 24 * 60 * 60 * 1000);
    const [rows] = await this.pool.query<RowDataPacket[]>(
      `SELECT * FROM checklist
       WHERE criado_em < ?
         AND situacao NOT IN ('CONCLUIDO', 'IMPORTADO')
         AND (cod_os IS NULL OR cod_os <= 0)
         AND (cod_orcamento IS NULL OR cod_orcamento <= 0)`,
      [cutoff],
    );

    const result: Array<{ checklist: Checklist; fotos: FotoChecklist[] }> = [];
    for (const row of rows) {
      const checklist = mapChecklistRow(row);
      const [fotoRows] = await this.pool.query<RowDataPacket[]>(
        `SELECT * FROM foto_checklist
         WHERE cod_cicom = ? AND cod_checklist = ?`,
        [checklist.cod_cicom, checklist.cod_checklist],
      );
      result.push({
        checklist,
        fotos: fotoRows.map((r) => mapFotoRow(r, this.storage)),
      });
    }
    return result;
  }

  async excluirChecklistCascata(codCicom: number, codChecklist: number): Promise<void> {
    await this.withTransaction(async (conn) => {
      await conn.query(
        `DELETE FROM foto_checklist WHERE cod_cicom = ? AND cod_checklist = ?`,
        [codCicom, codChecklist],
      );
      await conn.query(
        `DELETE FROM checklist WHERE cod_cicom = ? AND cod_checklist = ?`,
        [codCicom, codChecklist],
      );
    });
  }

  async adicionarCategoriaExecucao(
    codCicom: number,
    codChecklist: number,
    input: { titulo: string; ordem: number },
  ): Promise<CategoriaChecklist> {
    const [res] = await this.pool.query<ResultSetHeader>(
      `INSERT INTO categoria_checklist
         (cod_cicom, cod_modelo_categoria, cod_checklist, titulo, ordem)
       VALUES (?, NULL, ?, ?, ?)`,
      [codCicom, codChecklist, input.titulo, input.ordem],
    );
    const [rows] = await this.pool.query<RowDataPacket[]>(
      `SELECT * FROM categoria_checklist
       WHERE cod_cicom = ? AND cod_categoria_checklist = ?
       LIMIT 1`,
      [codCicom, Number(res.insertId)],
    );
    const row = rows[0]!;
    return {
      cod_cicom: Number(row.cod_cicom),
      cod_categoria_checklist: Number(row.cod_categoria_checklist),
      cod_modelo_categoria: null,
      cod_checklist: Number(row.cod_checklist),
      titulo: String(row.titulo),
      ordem: Number(row.ordem),
      criado_em: toIso(row.criado_em),
      atualizado_em: toIso(row.atualizado_em),
    };
  }

  async atualizarCategoriaExecucao(
    codCicom: number,
    codChecklist: number,
    codCategoria: number,
    patch: { titulo?: string; ordem?: number },
  ): Promise<CategoriaChecklist | null> {
    const sets: string[] = [];
    const values: unknown[] = [];
    if (patch.titulo !== undefined) {
      sets.push('titulo = ?');
      values.push(patch.titulo);
    }
    if (patch.ordem !== undefined) {
      sets.push('ordem = ?');
      values.push(patch.ordem);
    }
    if (sets.length > 0) {
      const [res] = await this.pool.query<ResultSetHeader>(
        `UPDATE categoria_checklist
         SET ${sets.join(', ')}
         WHERE cod_cicom = ? AND cod_checklist = ? AND cod_categoria_checklist = ?`,
        [...values, codCicom, codChecklist, codCategoria],
      );
      if (res.affectedRows === 0) return null;
    }

    const [rows] = await this.pool.query<RowDataPacket[]>(
      `SELECT * FROM categoria_checklist
       WHERE cod_cicom = ? AND cod_checklist = ? AND cod_categoria_checklist = ?
       LIMIT 1`,
      [codCicom, codChecklist, codCategoria],
    );
    const row = rows[0];
    if (!row) return null;
    return {
      cod_cicom: Number(row.cod_cicom),
      cod_categoria_checklist: Number(row.cod_categoria_checklist),
      cod_modelo_categoria:
        row.cod_modelo_categoria !== null ? Number(row.cod_modelo_categoria) : null,
      cod_checklist: Number(row.cod_checklist),
      titulo: String(row.titulo),
      ordem: Number(row.ordem),
      criado_em: toIso(row.criado_em),
      atualizado_em: toIso(row.atualizado_em),
    };
  }

  async excluirCategoriaExecucao(
    codCicom: number,
    codChecklist: number,
    codCategoria: number,
  ): Promise<{ deleted: boolean; fotosRemovidas: FotoChecklist[] }> {
    return this.withTransaction(async (conn) => {
      const [fotoRows] = await conn.query<RowDataPacket[]>(
        `SELECT f.* FROM foto_checklist f
         INNER JOIN item_categoria_checklist i
           ON i.cod_cicom = f.cod_cicom AND i.cod_item_categoria = f.cod_item_categoria
         WHERE f.cod_cicom = ? AND f.cod_checklist = ? AND i.cod_categoria_checklist = ?`,
        [codCicom, codChecklist, codCategoria],
      );
      const fotosRemovidas = fotoRows.map((r) => mapFotoRow(r, this.storage));

      if (fotosRemovidas.length > 0) {
        const fotoIds = fotosRemovidas.map((f) => f.cod_foto_checklist);
        await conn.query(
          `DELETE FROM foto_checklist WHERE cod_cicom = ? AND cod_foto_checklist IN (?)`,
          [codCicom, fotoIds],
        );
      }

      const [res] = await conn.query<ResultSetHeader>(
        `DELETE FROM categoria_checklist
         WHERE cod_cicom = ? AND cod_checklist = ? AND cod_categoria_checklist = ?`,
        [codCicom, codChecklist, codCategoria],
      );
      return { deleted: res.affectedRows > 0, fotosRemovidas };
    });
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
    const [res] = await this.pool.query<ResultSetHeader>(
      `INSERT INTO item_categoria_checklist
         (cod_cicom, cod_modelo_item, cod_categoria_checklist, descricao, tipo_resposta, foto_obrigatoria, ordem)
       VALUES (?, NULL, ?, ?, ?, ?, ?)`,
      [
        codCicom,
        codCategoria,
        input.descricao,
        input.tipo_resposta,
        input.foto_obrigatoria,
        input.ordem,
      ],
    );
    const [rows] = await this.pool.query<RowDataPacket[]>(
      `SELECT * FROM item_categoria_checklist
       WHERE cod_cicom = ? AND cod_item_categoria = ?
       LIMIT 1`,
      [codCicom, Number(res.insertId)],
    );
    const row = rows[0]!;
    return {
      cod_cicom: Number(row.cod_cicom),
      cod_item_categoria: Number(row.cod_item_categoria),
      cod_modelo_item: null,
      cod_categoria_checklist: Number(row.cod_categoria_checklist),
      descricao: String(row.descricao),
      tipo_resposta: row.tipo_resposta ?? null,
      resposta: row.resposta ?? null,
      foto_obrigatoria: row.foto_obrigatoria,
      ordem: Number(row.ordem),
      observacao: row.observacao ?? null,
      criado_em: toIso(row.criado_em),
      atualizado_em: toIso(row.atualizado_em),
    };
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
    const sets: string[] = [];
    const values: unknown[] = [];
    if (patch.descricao !== undefined) {
      sets.push('ic.descricao = ?');
      values.push(patch.descricao);
    }
    if (patch.tipo_resposta !== undefined) {
      sets.push('ic.tipo_resposta = ?');
      values.push(patch.tipo_resposta);
      sets.push('ic.resposta = NULL');
    }
    if (patch.foto_obrigatoria !== undefined) {
      sets.push('ic.foto_obrigatoria = ?');
      values.push(patch.foto_obrigatoria);
    }
    if (patch.ordem !== undefined) {
      sets.push('ic.ordem = ?');
      values.push(patch.ordem);
    }

    if (sets.length > 0) {
      const [res] = await this.pool.query<ResultSetHeader>(
        `UPDATE item_categoria_checklist ic
         INNER JOIN categoria_checklist cc
           ON cc.cod_cicom = ic.cod_cicom AND cc.cod_categoria_checklist = ic.cod_categoria_checklist
         SET ${sets.join(', ')}
         WHERE ic.cod_cicom = ? AND cc.cod_checklist = ? AND ic.cod_item_categoria = ?`,
        [...values, codCicom, codChecklist, codItemCategoria],
      );
      if (res.affectedRows === 0) return null;
    }

    const [rows] = await this.pool.query<RowDataPacket[]>(
      `SELECT * FROM item_categoria_checklist
       WHERE cod_cicom = ? AND cod_item_categoria = ?
       LIMIT 1`,
      [codCicom, codItemCategoria],
    );
    const row = rows[0];
    if (!row) return null;
    return {
      cod_cicom: Number(row.cod_cicom),
      cod_item_categoria: Number(row.cod_item_categoria),
      cod_modelo_item: row.cod_modelo_item !== null ? Number(row.cod_modelo_item) : null,
      cod_categoria_checklist: Number(row.cod_categoria_checklist),
      descricao: String(row.descricao),
      tipo_resposta: row.tipo_resposta ?? null,
      resposta: row.resposta ?? null,
      foto_obrigatoria: row.foto_obrigatoria,
      ordem: Number(row.ordem),
      observacao: row.observacao ?? null,
      criado_em: toIso(row.criado_em),
      atualizado_em: toIso(row.atualizado_em),
    };
  }

  async excluirItemExecucao(
    codCicom: number,
    codChecklist: number,
    codItemCategoria: number,
  ): Promise<{ deleted: boolean; fotosRemovidas: FotoChecklist[] }> {
    return this.withTransaction(async (conn) => {
      const [fotoRows] = await conn.query<RowDataPacket[]>(
        `SELECT * FROM foto_checklist
         WHERE cod_cicom = ? AND cod_checklist = ? AND cod_item_categoria = ?`,
        [codCicom, codChecklist, codItemCategoria],
      );
      const fotosRemovidas = fotoRows.map((r) => mapFotoRow(r, this.storage));

      if (fotosRemovidas.length > 0) {
        await conn.query(
          `DELETE FROM foto_checklist
           WHERE cod_cicom = ? AND cod_checklist = ? AND cod_item_categoria = ?`,
          [codCicom, codChecklist, codItemCategoria],
        );
      }

      const [res] = await conn.query<ResultSetHeader>(
        `DELETE ic FROM item_categoria_checklist ic
         INNER JOIN categoria_checklist cc
           ON cc.cod_cicom = ic.cod_cicom AND cc.cod_categoria_checklist = ic.cod_categoria_checklist
         WHERE ic.cod_cicom = ? AND cc.cod_checklist = ? AND ic.cod_item_categoria = ?`,
        [codCicom, codChecklist, codItemCategoria],
      );
      return { deleted: res.affectedRows > 0, fotosRemovidas };
    });
  }
}

