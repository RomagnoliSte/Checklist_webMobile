import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ChecklistApiError,
  DIAS_RETENCAO_CHECKLIST,
  type ModuloChecklistAcesso,
  type ChecklistResumoCard,
  type ImportarChecklistInput,
  type LimpezaRetencaoResultado,
} from '@checklist/shared';
import { ACTIVE_COD_CICOM, apiClient } from '../services/api';
import { DashboardHeader } from '../components/dashboard/DashboardHeader';
import {
  ExpirationWarningBadge,
  FinalidadeBadge,
  SituacaoBadge,
} from '../components/ui/StatusBadge';
import { PdfPreviewModal } from '../components/dashboard/PdfPreviewModal';
import { ImportarOsModal } from '../components/admin/ImportarOsModal';
import { ToastBanner, type ToastState } from '../components/ui/ToastBanner';

type AdminTabKey = 'elegiveis' | 'importados' | 'retencao';

export function AdminImportacaoPage() {
  const navigate = useNavigate();

  const [licenca, setLicenca] = useState<ModuloChecklistAcesso | null>(null);
  const [activeTab, setActiveTab] = useState<AdminTabKey>('elegiveis');

  // Busca por placa específica (busca por cod_veiculo_cliente)
  const [placaQuery, setPlacaQuery] = useState('');
  const [filtroVeiculoAtivo, setFiltroVeiculoAtivo] = useState<{
    cod_veiculo_cliente: number;
    placa: string;
    marca_modelo: string;
  } | null>(null);
  const [searchingPlate, setSearchingPlate] = useState(false);

  const [elegiveis, setElegiveis] = useState<ChecklistResumoCard[]>([]);
  const [importados, setImportados] = useState<ChecklistResumoCard[]>([]);
  const [emRiscoExpiracao, setEmRiscoExpiracao] = useState<ChecklistResumoCard[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [importTarget, setImportTarget] = useState<ChecklistResumoCard | null>(null);
  const [importing, setImporting] = useState(false);
  const [pdfChecklist, setPdfChecklist] = useState<ChecklistResumoCard | null>(null);

  const [runningRetention, setRunningRetention] = useState(false);
  const [ultimoResultadoRetencao, setUltimoResultadoRetencao] = useState<LimpezaRetencaoResultado | null>(
    null,
  );
  const [toast, setToast] = useState<ToastState | null>(null);

  const showToast = useCallback((message: string, variant: 'success' | 'error' = 'success') => {
    setToast({ message, variant });
  }, []);

  useEffect(() => {
    apiClient.acesso
      .verificarModulo()
      .then(setLicenca)
      .catch(() => {});
  }, []);

  const loadData = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const [elegiveisRes, importadosRes, todosRes] = await Promise.all([
        filtroVeiculoAtivo
          ? apiClient.integracao.listarElegiveisPorVeiculo(
              filtroVeiculoAtivo.cod_veiculo_cliente,
            )
          : apiClient.checklists
              .listar({ situacao: 'CONCLUIDO', sem_vinculo_os: true, page: 1, page_size: 100 })
              .then((r) => r.items),
        apiClient.checklists
          .listar({
            situacao: 'IMPORTADO',
            cod_veiculo_cliente: filtroVeiculoAtivo?.cod_veiculo_cliente,
            page: 1,
            page_size: 100,
          })
          .then((r) => r.items),
        apiClient.checklists
          .listar({ page: 1, page_size: 100 })
          .then((r) => r.items),
      ]);

      setElegiveis(elegiveisRes);
      setImportados(importadosRes);
      setEmRiscoExpiracao(
        todosRes
          .filter((c) => c.dias_para_expiracao !== null)
          .sort(
            (a, b) =>
              (a.dias_para_expiracao ?? 999) - (b.dias_para_expiracao ?? 999),
          ),
      );
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'Não foi possível carregar os dados de integração.',
      );
    } finally {
      setLoading(false);
    }
  }, [filtroVeiculoAtivo]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const handleSearchPlate = async (e: FormEvent) => {
    e.preventDefault();
    const trimmed = placaQuery.trim().toUpperCase();
    if (!trimmed) {
      setFiltroVeiculoAtivo(null);
      return;
    }

    setSearchingPlate(true);
    try {
      const cadastro = await apiClient.veiculos.buscarPorPlaca(trimmed);
      setFiltroVeiculoAtivo({
        cod_veiculo_cliente: cadastro.veiculo.cod_veiculo_cliente,
        placa: cadastro.veiculo.placa,
        marca_modelo: cadastro.veiculo.marca_modelo,
      });
      setPlacaQuery(cadastro.veiculo.placa);
      showToast(
        `Filtrando checklists elegíveis do veículo ${cadastro.veiculo.marca_modelo} (${cadastro.veiculo.placa}).`,
      );
    } catch (err) {
      if (err instanceof ChecklistApiError && err.status === 404) {
        showToast(`Nenhum veículo encontrado para a placa ${trimmed}.`, 'error');
      } else {
        showToast(
          err instanceof Error ? err.message : 'Erro ao consultar veículo.',
          'error',
        );
      }
    } finally {
      setSearchingPlate(false);
    }
  };

  const handleConfirmImport = async (
    codChecklist: number,
    payload: ImportarChecklistInput,
  ) => {
    setImporting(true);
    try {
      await apiClient.integracao.importar(codChecklist, payload);
      const refLabel = payload.cod_os
        ? `OS #${payload.cod_os}`
        : `Orç. #${payload.cod_orcamento}`;
      setImportTarget(null);
      showToast(
        `Checklist #${codChecklist} importado para ${refLabel} (${payload.sistema_origem}) e travado!`,
      );
      await loadData();
    } finally {
      setImporting(false);
    }
  };

  const handleRunRetention = async () => {
    setRunningRetention(true);
    try {
      const resultado = await apiClient.admin.executarLimpezaRetencao();
      setUltimoResultadoRetencao(resultado);
      showToast(
        `Rotina de retenção executada: ${resultado.checklists_excluidos} checklist(s) excluído(s), ${resultado.fotos_removidas_storage} foto(s) removida(s) do storage.`,
      );
      await loadData();
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'Erro ao executar Rotina de retenção.',
        'error',
      );
    } finally {
      setRunningRetention(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-light-surface">
      <DashboardHeader
        codCicom={licenca?.cod_cicom ?? ACTIVE_COD_CICOM}
        onNovoChecklist={() => navigate('/novo')}
      />

      <main className="flex-1 w-full max-w-7xl mx-auto px-page-margin md:px-gutter-lg lg:px-gutter-xl py-gutter-lg flex flex-col gap-gutter-lg">
        {/* Title & License Systems */}
        <section className="flex flex-col sm:flex-row sm:items-end justify-between gap-gutter-sm">
          <div className="flex flex-col gap-gutter-xs">
            <h1 className="font-headline text-headline-md md:text-headline-lg text-light-on-surface">
              Importação OS / Orçamento &amp; Retenção
            </h1>
            <p className="font-body text-body-md text-light-on-surface-variant">
              Vincule checklists concluídos ao MECAUTO ou AUTOSERV e acompanhe a rotina de
              retenção automática de {DIAS_RETENCAO_CHECKLIST} dias.
            </p>
          </div>
          {licenca && (
            <div className="flex items-center gap-gutter-xs shrink-0">
              {licenca.sistemas_ativos.map((sys) => (
                <span
                  key={sys}
                  className="rounded px-gutter-sm py-gutter-xs bg-status-success-bg text-on-status-success-bg font-mono text-mono-sm"
                >
                  {sys} Ativo
                </span>
              ))}
            </div>
          )}
        </section>

        {/* Vehicle Plate Lookup Bar */}
        <section className="flex flex-col sm:flex-row sm:items-center gap-gutter-md">
          <form
            role="search"
            onSubmit={(e) => void handleSearchPlate(e)}
            className="relative flex items-center w-full lg:max-w-lg rounded bg-light-surface-container-lowest border border-light-outline-variant focus-within:border-light-primary focus-within:ring-1 focus-within:ring-light-primary"
          >
            <span
              className="material-symbols-outlined text-[20px] text-light-on-surface-variant pl-gutter-md pointer-events-none"
              aria-hidden="true"
            >
              directions_car
            </span>
            <input
              type="text"
              value={placaQuery}
              onChange={(e) => setPlacaQuery(e.target.value.toUpperCase())}
              placeholder="Filtrar por placa do veículo (ex.: XYZ-7H10)..."
              maxLength={10}
              className="w-full border-0 bg-transparent py-gutter-sm pl-gutter-sm pr-gutter-md font-mono text-mono-md text-light-on-surface uppercase placeholder:font-body placeholder:normal-case placeholder:text-light-on-surface-variant focus:ring-0"
            />
            <button
              type="submit"
              disabled={searchingPlate}
              className="inline-flex items-center justify-center px-gutter-md py-gutter-sm text-light-primary hover:bg-light-surface-container-low rounded-r font-label text-label-lg shrink-0"
            >
              {searchingPlate ? 'Buscando...' : 'Filtrar'}
            </button>
          </form>

          {filtroVeiculoAtivo && (
            <div className="inline-flex items-center gap-gutter-sm rounded-full bg-light-secondary-container text-light-on-secondary-container px-gutter-md py-gutter-xs self-start sm:self-auto">
              <span className="font-label text-label-md">
                Veículo: {filtroVeiculoAtivo.marca_modelo} ({filtroVeiculoAtivo.placa})
              </span>
              <button
                type="button"
                onClick={() => {
                  setFiltroVeiculoAtivo(null);
                  setPlacaQuery('');
                }}
                aria-label="Limpar filtro de veículo"
                className="inline-flex items-center justify-center hover:opacity-75"
              >
                <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                  close
                </span>
              </button>
            </div>
          )}
        </section>

        {/* Segmented Control Tabs */}
        <nav
          aria-label="Seções de integração"
          className="bg-light-surface-container-high p-gutter-xs rounded-md grid grid-cols-3 gap-gutter-xs lg:max-w-2xl"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'elegiveis'}
            onClick={() => setActiveTab('elegiveis')}
            className={`rounded px-gutter-sm py-gutter-sm text-center border transition-colors duration-state-change ease-state-change ${
              activeTab === 'elegiveis'
                ? 'bg-light-surface-container-lowest text-light-primary border-light-outline-variant'
                : 'bg-transparent text-light-on-surface-variant border-transparent hover:text-light-on-surface'
            }`}
          >
            <span className="font-label text-label-md lg:text-label-lg">
              Elegíveis ({elegiveis.length})
            </span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'importados'}
            onClick={() => setActiveTab('importados')}
            className={`rounded px-gutter-sm py-gutter-sm text-center border transition-colors duration-state-change ease-state-change ${
              activeTab === 'importados'
                ? 'bg-light-surface-container-lowest text-light-primary border-light-outline-variant'
                : 'bg-transparent text-light-on-surface-variant border-transparent hover:text-light-on-surface'
            }`}
          >
            <span className="font-label text-label-md lg:text-label-lg">
              Importados ({importados.length})
            </span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'retencao'}
            onClick={() => setActiveTab('retencao')}
            className={`rounded px-gutter-sm py-gutter-sm text-center border transition-colors duration-state-change ease-state-change ${
              activeTab === 'retencao'
                ? 'bg-light-surface-container-lowest text-light-primary border-light-outline-variant'
                : 'bg-transparent text-light-on-surface-variant border-transparent hover:text-light-on-surface'
            }`}
          >
            <span className="font-label text-label-md lg:text-label-lg">
              Retenção ({emRiscoExpiracao.length})
            </span>
          </button>
        </nav>

        {errorMsg && (
          <div
            role="alert"
            className="rounded-md bg-light-error-container text-light-on-error-container border border-light-error p-gutter-md flex items-center justify-between gap-gutter-md"
          >
            <span className="font-body text-body-md">{errorMsg}</span>
            <button
              type="button"
              onClick={() => void loadData()}
              className="rounded px-gutter-md py-gutter-xs bg-light-surface-container-lowest text-light-on-surface border border-light-outline-variant font-label text-label-md"
            >
              Tentar novamente
            </button>
          </div>
        )}

        {/* TAB 1: Elegíveis para Importação */}
        {activeTab === 'elegiveis' &&
          (loading ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-gutter-md">
              {[0, 1].map((idx) => (
                <div
                  key={idx}
                  className="h-48 rounded-md bg-light-surface-container-lowest border border-light-outline-variant animate-pulse"
                />
              ))}
            </div>
          ) : elegiveis.length === 0 ? (
            <div className="rounded-md bg-light-surface-container-lowest border border-light-outline-variant p-gutter-xl text-center flex flex-col items-center gap-gutter-sm">
              <span
                className="material-symbols-outlined text-[36px] text-light-secondary"
                aria-hidden="true"
              >
                check_circle_outline
              </span>
              <h2 className="font-headline text-title-lg text-light-on-surface">
                Nenhum checklist aguardando importação
              </h2>
              <p className="font-body text-body-md text-light-on-surface-variant max-w-lg">
                Pela regra <strong></strong>, apenas checklists com situação{' '}
                <strong>CONCLUÍDO</strong> e sem vínculo prévio de OS ou Orçamento aparecem aqui.
              </p>
            </div>
          ) : (
            <section className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-gutter-md items-stretch">
              {elegiveis.map((item) => (
                <article
                  key={item.cod_checklist}
                  className="h-full rounded-md bg-light-surface-container-lowest border border-light-outline-variant p-gutter-md flex flex-col justify-between gap-gutter-md"
                >
                  <div className="flex flex-col gap-gutter-md">
                    <header className="flex items-start justify-between gap-gutter-sm">
                      <div className="flex flex-col gap-gutter-xs">
                        <h2 className="font-headline text-title-md text-light-on-surface">
                          {item.veiculo_modelo} -{' '}
                          <span className="font-mono text-mono-md">{item.veiculo_placa}</span>
                        </h2>
                        <p className="font-body text-body-md text-light-on-surface-variant">
                          {item.cliente_nome}
                        </p>
                      </div>
                      <FinalidadeBadge finalidade={item.finalidade} />
                    </header>

                    <div className="flex flex-wrap items-center justify-between gap-gutter-xs">
                      {item.dias_para_expiracao !== null ? (
                        <ExpirationWarningBadge diasRestantes={item.dias_para_expiracao} />
                      ) : (
                        <span className="font-mono text-mono-sm text-light-on-surface-variant">
                          Checklist #{item.cod_checklist}
                        </span>
                      )}
                      <SituacaoBadge situacao={item.situacao} />
                    </div>

                    <div className="font-body text-body-sm text-light-on-surface-variant tabular-nums">
                      {item.progresso.itens_respondidos}/{item.progresso.total_itens} itens •{' '}
                      {item.progresso.total_fotos} fotos •{' '}
                      <strong className="text-light-on-surface">
                        {item.progresso.percentual}%
                      </strong>
                    </div>
                  </div>

                  <footer className="flex items-center gap-gutter-sm pt-gutter-sm border-t border-light-surface-container">
                    <button
                      type="button"
                      onClick={() => setImportTarget(item)}
                      className="flex-1 inline-flex items-center justify-center gap-gutter-xs rounded px-gutter-md py-gutter-sm bg-light-primary text-light-on-primary hover:bg-light-primary-container font-label text-label-lg transition-colors duration-state-change ease-state-change"
                    >
                      <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                        link
                      </span>
                      Importar p/ OS
                    </button>
                    <button
                      type="button"
                      onClick={() => setPdfChecklist(item)}
                      aria-label="Visualizar PDF"
                      className="inline-flex items-center justify-center w-10 h-10 rounded bg-light-surface-container-lowest text-light-primary border border-light-outline-variant hover:bg-light-surface-container-low shrink-0"
                    >
                      <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                        picture_as_pdf
                      </span>
                    </button>
                  </footer>
                </article>
              ))}
            </section>
          ))}

        {/* TAB 2: Histórico de Importados */}
        {activeTab === 'importados' &&
          (importados.length === 0 ? (
            <div className="rounded-md bg-light-surface-container-lowest border border-light-outline-variant p-gutter-xl text-center flex flex-col items-center gap-gutter-sm">
              <span
                className="material-symbols-outlined text-[36px] text-light-secondary"
                aria-hidden="true"
              >
                inventory_2
              </span>
              <h2 className="font-headline text-title-lg text-light-on-surface">
                Nenhum checklist importado ainda
              </h2>
              <p className="font-body text-body-md text-light-on-surface-variant max-w-md">
                Ao vincular um checklist elegível a uma OS ou Orçamento na aba anterior, ele
                aparecerá aqui travado com situação <strong>IMPORTADO</strong>.
              </p>
            </div>
          ) : (
            <section className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-gutter-md items-stretch">
              {importados.map((item) => (
                <article
                  key={item.cod_checklist}
                  className="h-full rounded-md bg-light-surface-container-lowest border border-light-outline-variant p-gutter-md flex flex-col justify-between gap-gutter-md"
                >
                  <div className="flex flex-col gap-gutter-md">
                    <header className="flex items-start justify-between gap-gutter-sm">
                      <div className="flex flex-col gap-gutter-xs">
                        <h2 className="font-headline text-title-md text-light-on-surface">
                          {item.veiculo_modelo} -{' '}
                          <span className="font-mono text-mono-md">{item.veiculo_placa}</span>
                        </h2>
                        <p className="font-body text-body-md text-light-on-surface-variant">
                          {item.cliente_nome}
                        </p>
                      </div>
                      <FinalidadeBadge finalidade={item.finalidade} />
                    </header>

                    <div className="flex items-center justify-between gap-gutter-sm">
                      <span className="font-mono text-mono-sm text-light-on-surface inline-flex items-center gap-gutter-xs">
                        <span
                          className="material-symbols-outlined text-[16px] text-status-success"
                          aria-hidden="true"
                        >
                          lock
                        </span>
                        {item.cod_os
                          ? `OS #${item.cod_os}`
                          : item.cod_orcamento
                            ? `Orç. #${item.cod_orcamento}`
                            : `#${item.cod_checklist}`}
                      </span>
                      <SituacaoBadge situacao={item.situacao} />
                    </div>
                  </div>

                  <footer className="flex items-center gap-gutter-sm pt-gutter-sm border-t border-light-surface-container">
                    <button
                      type="button"
                      onClick={() => setPdfChecklist(item)}
                      className="flex-1 inline-flex items-center justify-center gap-gutter-xs rounded px-gutter-md py-gutter-sm bg-light-surface-container-lowest text-light-on-surface border border-light-outline-variant hover:bg-light-surface-container-low font-label text-label-lg"
                    >
                      <span
                        className="material-symbols-outlined text-[18px] text-light-primary"
                        aria-hidden="true"
                      >
                        picture_as_pdf
                      </span>
                      Visualizar PDF
                    </button>
                    <Link
                      to={`/checklists/${item.cod_checklist}`}
                      className="inline-flex items-center justify-center rounded px-gutter-md py-gutter-sm bg-light-surface-container-low text-light-on-surface border border-light-outline-variant hover:bg-light-surface-container font-label text-label-md"
                    >
                      Abrir
                    </Link>
                  </footer>
                </article>
              ))}
            </section>
          ))}

        {/* TAB 3: Retenção & Limpeza Automática ( — 10 dias) */}
        {activeTab === 'retencao' && (
          <section className="flex flex-col gap-gutter-lg">
            {/* Control Card */}
            <div className="rounded-md bg-light-surface-container-lowest border border-light-outline-variant p-gutter-lg flex flex-col lg:flex-row lg:items-center justify-between gap-gutter-md">
              <div className="flex items-start gap-gutter-md">
                <div className="w-11 h-11 rounded bg-status-warning-bg text-on-status-warning-bg flex items-center justify-center shrink-0">
                  <span className="material-symbols-outlined text-[24px]" aria-hidden="true">
                    auto_delete
                  </span>
                </div>
                <div className="flex flex-col gap-gutter-xs">
                  <h2 className="font-headline text-title-md text-light-on-surface">
                    Rotina Automática de Retenção ( — {DIAS_RETENCAO_CHECKLIST} dias)
                  </h2>
                  <p className="font-body text-body-md text-light-on-surface-variant max-w-2xl">
                    O worker diário remove checklists com mais de {DIAS_RETENCAO_CHECKLIST} dias que
                    estejam <strong>não concluídos E sem vínculo</strong> com OS ou Orçamento,
                    excluindo também os arquivos físicos das fotos no storage. Checklists
                    concluídos ou vinculados são preservados.
                  </p>
                  {ultimoResultadoRetencao && (
                    <p className="font-mono text-mono-sm text-status-success">
                      Última execução manual:{' '}
                      {new Date(ultimoResultadoRetencao.executado_em).toLocaleString('pt-BR')} —{' '}
                      {ultimoResultadoRetencao.checklists_excluidos} excluído(s),{' '}
                      {ultimoResultadoRetencao.fotos_removidas_storage} foto(s) limpa(s).
                    </p>
                  )}
                </div>
              </div>

              <button
                type="button"
                disabled={runningRetention}
                onClick={() => void handleRunRetention()}
                className="inline-flex items-center justify-center gap-gutter-xs rounded px-gutter-md py-gutter-sm bg-light-primary text-light-on-primary hover:bg-light-primary-container disabled:opacity-60 font-label text-label-lg shrink-0"
              >
                <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                  play_arrow
                </span>
                {runningRetention ? 'Executando...' : 'Executar Limpeza Agora'}
              </button>
            </div>

            {/* Checklists Monitorados */}
            <div className="rounded-md bg-light-surface-container-lowest border border-light-outline-variant overflow-hidden">
              <div className="px-gutter-md lg:px-gutter-lg py-gutter-md bg-light-surface-container-low border-b border-light-outline-variant flex items-center justify-between">
                <h3 className="font-headline text-title-md text-light-on-surface">
                  Checklists sujeitos à expiração ({emRiscoExpiracao.length})
                </h3>
              </div>

              {emRiscoExpiracao.length === 0 ? (
                <div className="p-gutter-xl text-center font-body text-body-md text-light-on-surface-variant">
                  Todos os checklists atuais estão protegidos com vínculo de OS/Orçamento e
                  concluídos.
                </div>
              ) : (
                <div className="divide-y divide-light-surface-container">
                  {emRiscoExpiracao.map((item) => (
                    <div
                      key={item.cod_checklist}
                      className="px-gutter-md lg:px-gutter-lg py-gutter-md flex flex-col sm:flex-row sm:items-center justify-between gap-gutter-sm"
                    >
                      <div className="flex flex-col gap-gutter-xs">
                        <div className="flex flex-wrap items-center gap-gutter-sm">
                          <span className="font-headline text-title-md text-light-on-surface">
                            {item.veiculo_modelo} -{' '}
                            <span className="font-mono text-mono-md">{item.veiculo_placa}</span>
                          </span>
                          <SituacaoBadge situacao={item.situacao} />
                        </div>
                        <span className="font-body text-body-sm text-light-on-surface-variant">
                          {item.cliente_nome} • Criado em{' '}
                          {new Date(item.criado_em).toLocaleDateString('pt-BR')} •{' '}
                          {item.progresso.total_fotos} foto(s)
                        </span>
                      </div>

                      <div className="flex flex-wrap items-center gap-gutter-sm">
                        {item.dias_para_expiracao !== null && (
                          <ExpirationWarningBadge diasRestantes={item.dias_para_expiracao} />
                        )}
                        {item.situacao === 'CONCLUIDO' ? (
                          <button
                            type="button"
                            onClick={() => setImportTarget(item)}
                            className="rounded px-gutter-md py-gutter-xs bg-light-primary text-light-on-primary hover:bg-light-primary-container font-label text-label-md"
                          >
                            Importar p/ OS
                          </button>
                        ) : (
                          <Link
                            to={`/checklists/${item.cod_checklist}`}
                            className="rounded px-gutter-md py-gutter-xs bg-light-surface-container-low text-light-on-surface border border-light-outline-variant hover:bg-light-surface-container font-label text-label-md"
                          >
                            Abrir Checklist
                          </Link>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </section>
        )}
      </main>

      <ImportarOsModal
        checklist={importTarget}
        sistemasAtivos={licenca?.sistemas_ativos ?? ['MECAUTO', 'AUTOSERV']}
        submitting={importing}
        onClose={() => setImportTarget(null)}
        onConfirm={handleConfirmImport}
      />

      <PdfPreviewModal checklist={pdfChecklist} onClose={() => setPdfChecklist(null)} />
      <ToastBanner toast={toast} onDismiss={() => setToast(null)} />
    </div>
  );
}

