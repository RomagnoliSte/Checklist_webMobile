import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ChecklistApiError,
  type ModuloChecklistAcesso,
  type ChecklistResumoCard,
  type ListarChecklistsQuery,
} from '@checklist/shared';
import { ACTIVE_COD_CICOM, apiClient } from '../services/api';
import { DashboardHeader } from '../components/dashboard/DashboardHeader';
import { ChecklistCard } from '../components/dashboard/ChecklistCard';
import { PdfPreviewModal } from '../components/dashboard/PdfPreviewModal';
import { ToastBanner, type ToastState } from '../components/ui/ToastBanner';

type DashboardFilterKey =
  | 'todos'
  | 'em-andamento'
  | 'concluidos'
  | 'sem-os'
  | 'link-cliente';

const FILTER_PILLS: Array<{ key: DashboardFilterKey; label: string }> = [
  { key: 'todos', label: 'Todos' },
  { key: 'em-andamento', label: 'Em Andamento' },
  { key: 'concluidos', label: 'Concluídos' },
  { key: 'sem-os', label: 'Aguardando Vínculo OS' },
  { key: 'link-cliente', label: 'Link Cliente' },
];

function buildQueryFromFilter(
  filter: DashboardFilterKey,
  searchQuery: string,
): Partial<ListarChecklistsQuery> {
  const query: Partial<ListarChecklistsQuery> = {
    page: 1,
    page_size: 50,
  };
  const trimmed = searchQuery.trim();
  if (trimmed) {
    query.q = trimmed;
  }

  switch (filter) {
    case 'em-andamento':
      query.situacao = 'EM_ANDAMENTO';
      break;
    case 'concluidos':
      query.situacao = 'CONCLUIDO';
      break;
    case 'sem-os':
      query.sem_vinculo_os = true;
      break;
    case 'link-cliente':
      query.situacao = 'AGUARDANDO_CLIENTE';
      break;
    case 'todos':
    default:
      break;
  }
  return query;
}

export function DashboardPage() {
  const navigate = useNavigate();

  const [licenca, setLicenca] = useState<ModuloChecklistAcesso | null>(null);
  const [acessoBloqueadoMsg, setAcessoBloqueadoMsg] = useState<string | null>(null);

  const [activeFilter, setActiveFilter] = useState<DashboardFilterKey>('todos');
  const [searchInput, setSearchInput] = useState('');
  const [appliedSearch, setAppliedSearch] = useState('');

  const [checklists, setChecklists] = useState<ChecklistResumoCard[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [sharingId, setSharingId] = useState<number | null>(null);
  const [pdfChecklist, setPdfChecklist] = useState<ChecklistResumoCard | null>(null);
  const [toast, setToast] = useState<ToastState | null>(null);

  const showToast = useCallback((message: string, variant: 'success' | 'error' = 'success') => {
    setToast({ message, variant });
  }, []);

  // Valida licença do módulo ao carregar o módulo
  useEffect(() => {
    let cancelled = false;
    apiClient.acesso
      .verificarModulo()
      .then((res) => {
        if (!cancelled) {
          setLicenca(res);
          setAcessoBloqueadoMsg(null);
        }
      })
      .catch((err) => {
        if (cancelled) return;
        if (err instanceof ChecklistApiError && err.code === 'MODULO_INATIVO') {
          setAcessoBloqueadoMsg(err.message);
        }
      });

    return () => {
      cancelled = true;
    };
  }, []);

  // Debounce leve para busca instantânea conforme o usuário digita
  useEffect(() => {
    const timer = window.setTimeout(() => {
      setAppliedSearch(searchInput);
    }, 200);
    return () => window.clearTimeout(timer);
  }, [searchInput]);

  const fetchChecklists = useCallback(async () => {
    if (acessoBloqueadoMsg) return;
    setLoading(true);
    setErrorMsg(null);
    try {
      const response = await apiClient.checklists.listar(
        buildQueryFromFilter(activeFilter, appliedSearch),
      );
      setChecklists(response.items);
      setTotal(response.total);
    } catch (err) {
      if (err instanceof ChecklistApiError && err.code === 'MODULO_INATIVO') {
        setAcessoBloqueadoMsg(err.message);
      } else {
        setErrorMsg(
          err instanceof Error
            ? err.message
            : 'Não foi possível carregar os checklists da oficina.',
        );
      }
    } finally {
      setLoading(false);
    }
  }, [activeFilter, appliedSearch, acessoBloqueadoMsg]);

  useEffect(() => {
    void fetchChecklists();
  }, [fetchChecklists]);

  const handleSearchSubmit = (e: FormEvent) => {
    e.preventDefault();
    setAppliedSearch(searchInput);
  };

  const handleResetFilters = () => {
    setSearchInput('');
    setAppliedSearch('');
    setActiveFilter('todos');
  };

  const handleNovoChecklist = () => {
    navigate('/novo');
  };

  const handleContinue = (item: ChecklistResumoCard) => {
    navigate(`/checklists/${item.cod_checklist}`);
  };

  const handleShareLink = async (item: ChecklistResumoCard) => {
    setSharingId(item.cod_checklist);
    try {
      let urlToCopy = `${window.location.origin}/checklists/${item.cod_checklist}`;
      let feedback = 'Link do checklist copiado para a área de transferência.';

      if (item.situacao === 'AGUARDANDO_CLIENTE' || item.tipo_checklist === 'APENAS_FOTOS') {
        const linkRes = await apiClient.checklists.gerarNovoLinkCliente(item.cod_checklist);
        urlToCopy = `${window.location.origin}${linkRes.url_relativa}`;
        feedback = 'Link público de envio de fotos copiado para o cliente.';
      } else if (item.situacao === 'CONCLUIDO' || item.situacao === 'IMPORTADO') {
        feedback = 'Link do relatório do checklist copiado.';
      }

      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(urlToCopy);
      }
      showToast(feedback);
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'Não foi possível copiar o link.',
        'error',
      );
    } finally {
      setSharingId(null);
    }
  };

  // Tela de bloqueio caso cod_cicom não possua licença ativa no sistema
  if (acessoBloqueadoMsg) {
    return (
      <div className="min-h-screen flex flex-col bg-light-surface">
        <DashboardHeader
          codCicom={ACTIVE_COD_CICOM}
          onNovoChecklist={() => showToast(acessoBloqueadoMsg, 'error')}
        />
        <main className="flex-1 max-w-2xl mx-auto px-page-margin py-gutter-xl flex items-center justify-center">
          <div className="rounded-md bg-light-surface-container-lowest border border-light-error p-gutter-xl text-center flex flex-col items-center gap-gutter-md">
            <span
              className="material-symbols-outlined text-[40px] text-light-error"
              aria-hidden="true"
            >
              lock
            </span>
            <h1 className="font-headline text-headline-md text-light-on-surface">
              Módulo Checklist não habilitado
            </h1>
            <p className="font-body text-body-md text-light-on-surface-variant">
              {acessoBloqueadoMsg}
            </p>
          </div>
        </main>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col bg-light-surface">
      {/* Top Application Header */}
      <DashboardHeader
        codCicom={licenca?.cod_cicom ?? ACTIVE_COD_CICOM}
        oficinaNome="Inspeção & Vistoria Automotiva"
        onNovoChecklist={handleNovoChecklist}
      />

      {/* Main Dashboard Content */}
      <main className="flex-1 w-full max-w-7xl mx-auto px-page-margin md:px-gutter-lg lg:px-gutter-xl py-gutter-lg flex flex-col gap-gutter-lg">
        {/* Page Title & Summary Bar */}
        <section className="flex flex-col sm:flex-row sm:items-end justify-between gap-gutter-sm">
          <div className="flex flex-col gap-gutter-xs">
            <h1 className="font-headline text-headline-md md:text-headline-lg text-light-on-surface">
              Vistorias da Oficina
            </h1>
            <p className="font-body text-body-md text-light-on-surface-variant text-pretty">
              Acompanhe checklists em andamento, vínculos com OS e links enviados aos clientes.
            </p>
          </div>
          <div className="flex items-center gap-gutter-sm">
            <span className="font-label text-label-md text-light-on-surface-variant tabular-nums">
              {loading
                ? 'Carregando...'
                : total === 1
                  ? '1 checklist exibido'
                  : `${total} checklists exibidos`}
            </span>
          </div>
        </section>

        {/* Filters & Search Section */}
        <section aria-label="Filtros e busca" className="flex flex-col gap-gutter-md">
          {/* Search Bar */}
          <form
            role="search"
            onSubmit={handleSearchSubmit}
            className="relative flex items-center w-full lg:max-w-xl rounded bg-light-surface-container-lowest border border-light-outline-variant focus-within:border-light-primary focus-within:ring-1 focus-within:ring-light-primary transition-colors duration-state-change ease-state-change"
          >
            <span
              className="material-symbols-outlined text-[20px] text-light-on-surface-variant pl-gutter-md pointer-events-none"
              aria-hidden="true"
            >
              search
            </span>
            <input
              type="search"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              aria-label="Buscar por placa, cliente ou nº da OS/Orçamento"
              placeholder="Buscar por Placa, Cliente ou nº da OS/Orçamento..."
              className="w-full border-0 bg-transparent py-gutter-sm pl-gutter-sm pr-gutter-md font-body text-body-md text-light-on-surface placeholder:text-light-on-surface-variant focus:ring-0"
            />
            <button
              type="submit"
              aria-label="Buscar"
              className="inline-flex items-center justify-center px-gutter-md py-gutter-sm text-light-primary hover:bg-light-surface-container-low rounded-r transition-colors duration-state-change ease-state-change"
            >
              <span className="font-label text-label-lg">Buscar</span>
            </button>
          </form>

          {/* Horizontal Scrollable Filter Pills */}
          <div
            role="group"
            aria-label="Filtrar por status"
            className="flex items-center gap-gutter-sm overflow-x-auto no-scrollbar pb-gutter-xs"
          >
            {FILTER_PILLS.map((pill) => {
              const isSelected = activeFilter === pill.key;
              return (
                <button
                  key={pill.key}
                  type="button"
                  aria-pressed={isSelected}
                  onClick={() => setActiveFilter(pill.key)}
                  className={`inline-flex items-center gap-gutter-xs rounded-full px-gutter-md py-gutter-xs whitespace-nowrap shrink-0 transition-colors duration-state-change ease-state-change border ${
                    isSelected
                      ? 'bg-light-primary text-light-on-primary border-light-primary'
                      : 'bg-light-surface-container-lowest text-light-on-surface-variant border-light-outline-variant hover:bg-light-surface-container-low hover:text-light-on-surface'
                  }`}
                >
                  <span className="font-label text-label-lg">{pill.label}</span>
                </button>
              );
            })}
          </div>
        </section>

        {/* Error State */}
        {errorMsg && (
          <div
            role="alert"
            className="rounded-md bg-light-error-container text-light-on-error-container border border-light-error p-gutter-md flex flex-wrap items-center justify-between gap-gutter-md"
          >
            <div className="flex items-center gap-gutter-sm">
              <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
                error
              </span>
              <span className="font-body text-body-md">{errorMsg}</span>
            </div>
            <button
              type="button"
              onClick={() => void fetchChecklists()}
              className="rounded px-gutter-md py-gutter-xs bg-light-surface-container-lowest text-light-on-surface border border-light-outline-variant font-label text-label-md"
            >
              Tentar novamente
            </button>
          </div>
        )}

        {/* Loading Skeletons */}
        {loading ? (
          <section
            aria-label="Carregando checklists"
            className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-gutter-md"
          >
            {Array.from({ length: 6 }).map((_, idx) => (
              <div
                key={idx}
                className="h-52 rounded-md bg-light-surface-container-lowest border border-light-outline-variant p-gutter-md animate-pulse flex flex-col justify-between"
              >
                <div className="flex justify-between gap-gutter-sm">
                  <div className="flex flex-col gap-gutter-sm flex-1">
                    <div className="h-5 w-3/4 rounded bg-light-surface-container-high" />
                    <div className="h-4 w-1/2 rounded bg-light-surface-container" />
                  </div>
                  <div className="h-6 w-16 rounded bg-light-surface-container" />
                </div>
                <div className="h-2 w-full rounded-full bg-light-surface-container-high" />
                <div className="h-10 w-full rounded bg-light-surface-container" />
              </div>
            ))}
          </section>
        ) : checklists.length > 0 ? (
          /* Checklist Cards Grid (Stacked on mobile, 2 cols on tablet, 3 cols on desktop) */
          <section
            aria-label="Lista de checklists"
            className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-gutter-md items-stretch"
          >
            {checklists.map((item) => (
              <ChecklistCard
                key={item.cod_checklist}
                checklist={item}
                sharing={sharingId === item.cod_checklist}
                onContinue={handleContinue}
                onShareLink={(c) => void handleShareLink(c)}
                onViewPdf={setPdfChecklist}
              />
            ))}
          </section>
        ) : (
          /* Empty State */
          <div className="rounded-md bg-light-surface-container-lowest border border-light-outline-variant p-gutter-xl flex flex-col items-center justify-center text-center gap-gutter-sm">
            <span
              className="material-symbols-outlined text-[36px] text-light-secondary"
              aria-hidden="true"
            >
              search_off
            </span>
            <h2 className="font-headline text-title-lg text-light-on-surface">
              Nenhum checklist encontrado
            </h2>
            <p className="font-body text-body-md text-light-on-surface-variant max-w-md">
              Tente buscar por outra placa, nome do cliente ou número da OS, ou limpe os filtros
              selecionados.
            </p>
            <button
              type="button"
              onClick={handleResetFilters}
              className="mt-gutter-xs inline-flex items-center justify-center rounded px-gutter-md py-gutter-sm bg-light-surface-container-low text-light-on-surface border border-light-outline-variant hover:bg-light-surface-container transition-colors duration-state-change ease-state-change"
            >
              <span className="font-label text-label-lg">Limpar filtros</span>
            </button>
          </div>
        )}
      </main>

      {/* Modal de Visualização PDF */}
      <PdfPreviewModal checklist={pdfChecklist} onClose={() => setPdfChecklist(null)} />

      {/* Toast Notification */}
      <ToastBanner toast={toast} onDismiss={() => setToast(null)} />
    </div>
  );
}

