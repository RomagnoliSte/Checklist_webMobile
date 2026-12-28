import { useCallback, useEffect, useState } from 'react';
import {
  FlatList,
  Pressable,
  RefreshControl,
  ScrollView,
  Share,
  Text,
  TextInput,
  useWindowDimensions,
  View,
} from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';
import {
  ChecklistApiError,
  themeColors,
  type ModuloChecklistAcesso,
  type ChecklistResumoCard,
  type ListarChecklistsQuery,
} from '@checklist/shared';
import {
  ACTIVE_COD_CICOM,
  mobileApiClient,
  PUBLIC_WEB_BASE_URL,
} from '../services/api';
import { DashboardHeader } from '../components/dashboard/DashboardHeader';
import { ChecklistCard } from '../components/dashboard/ChecklistCard';
import { ReportPreviewModal } from '../components/dashboard/ReportPreviewModal';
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

interface DashboardScreenProps {
  onNavigateNovo: () => void;
  onNavigateExecucao: (codChecklist: number) => void;
}

export function DashboardScreen({
  onNavigateNovo,
  onNavigateExecucao,
}: DashboardScreenProps) {
  const { width } = useWindowDimensions();
  const numColumns = width >= 768 ? 2 : 1;

  const [licenca, setLicenca] = useState<ModuloChecklistAcesso | null>(null);
  const [acessoBloqueadoMsg, setAcessoBloqueadoMsg] = useState<string | null>(null);

  const [activeFilter, setActiveFilter] = useState<DashboardFilterKey>('todos');
  const [searchInput, setSearchInput] = useState('');
  const [appliedSearch, setAppliedSearch] = useState('');

  const [checklists, setChecklists] = useState<ChecklistResumoCard[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [sharingId, setSharingId] = useState<number | null>(null);
  const [pdfChecklist, setPdfChecklist] = useState<ChecklistResumoCard | null>(null);
  const [toast, setToast] = useState<ToastState | null>(null);

  const showToast = useCallback((message: string, variant: 'success' | 'error' = 'success') => {
    setToast({ message, variant });
  }, []);

  // Valida licença do módulo da oficina
  useEffect(() => {
    let cancelled = false;
    mobileApiClient.acesso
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

  // Debounce leve para busca instantânea
  useEffect(() => {
    const timer = setTimeout(() => {
      setAppliedSearch(searchInput);
    }, 250);
    return () => clearTimeout(timer);
  }, [searchInput]);

  const fetchChecklists = useCallback(
    async (isRefresh = false) => {
      if (acessoBloqueadoMsg) return;
      if (isRefresh) {
        setRefreshing(true);
      } else {
        setLoading(true);
      }
      setErrorMsg(null);

      try {
        const response = await mobileApiClient.checklists.listar(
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
        setRefreshing(false);
      }
    },
    [activeFilter, appliedSearch, acessoBloqueadoMsg],
  );

  useEffect(() => {
    void fetchChecklists(false);
  }, [fetchChecklists]);

  const handleResetFilters = () => {
    setSearchInput('');
    setAppliedSearch('');
    setActiveFilter('todos');
  };

  const handleShareLink = async (item: ChecklistResumoCard) => {
    setSharingId(item.cod_checklist);
    try {
      let urlToShare = `${PUBLIC_WEB_BASE_URL}/checklists/${item.cod_checklist}`;
      let shareTitle = `Checklist ${item.veiculo_modelo} (${item.veiculo_placa})`;

      if (item.situacao === 'AGUARDANDO_CLIENTE' || item.tipo_checklist === 'APENAS_FOTOS') {
        const linkRes = await mobileApiClient.checklists.gerarNovoLinkCliente(
          item.cod_checklist,
        );
        urlToShare = `${PUBLIC_WEB_BASE_URL}${linkRes.url_relativa}`;
        shareTitle = `Envio de fotos — ${item.veiculo_modelo} (${item.veiculo_placa})`;
      }

      await Share.share({
        title: shareTitle,
        message: `${shareTitle}\n${urlToShare}`,
        url: urlToShare,
      });
      showToast('Link compartilhado com sucesso.');
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'Não foi possível compartilhar o link.',
        'error',
      );
    } finally {
      setSharingId(null);
    }
  };

  if (acessoBloqueadoMsg) {
    return (
      <View className="flex-1 bg-light-surface">
        <DashboardHeader
          codCicom={ACTIVE_COD_CICOM}
          onNovoChecklist={() => showToast(acessoBloqueadoMsg, 'error')}
        />
        <View className="flex-1 items-center justify-center p-gutter-lg">
          <View className="w-full max-w-md rounded-md bg-light-surface-container-lowest border border-light-error p-gutter-xl items-center gap-gutter-md">
            <MaterialIcons name="lock" size={40} color={themeColors['light-error']} />
            <Text className="text-headline-md font-bold text-light-on-surface text-center">
              Módulo Checklist não habilitado
            </Text>
            <Text className="text-body-md text-light-on-surface-variant text-center">
              {acessoBloqueadoMsg}
            </Text>
          </View>
        </View>
      </View>
    );
  }

  const listHeader = (
    <View className="gap-gutter-lg mb-gutter-md">
      {/* Page Title & Summary Bar */}
      <View className="gap-gutter-xs">
        <View className="flex-row items-end justify-between gap-gutter-sm">
          <Text className="text-headline-md font-bold text-light-on-surface flex-1">
            Vistorias da Oficina
          </Text>
          <Text className="text-label-md font-semibold text-light-on-surface-variant">
            {loading
              ? 'Carregando...'
              : total === 1
                ? '1 checklist exibido'
                : `${total} checklists exibidos`}
          </Text>
        </View>
        <Text className="text-body-md text-light-on-surface-variant">
          Acompanhe checklists em andamento, vínculos com OS e links enviados aos clientes.
        </Text>
      </View>

      {/* Search Bar & Filter Pills */}
      <View className="gap-gutter-md">
        <View className="flex-row items-center rounded bg-light-surface-container-lowest border border-light-outline-variant pl-gutter-md overflow-hidden">
          <MaterialIcons
            name="search"
            size={20}
            color={themeColors['light-on-surface-variant']}
          />
          <TextInput
            value={searchInput}
            onChangeText={setSearchInput}
            onSubmitEditing={() => setAppliedSearch(searchInput)}
            returnKeyType="search"
            placeholder="Buscar por Placa, Cliente ou nº da OS/Orçamento..."
            placeholderTextColor={themeColors['light-on-surface-variant']}
            className="flex-1 py-gutter-sm px-gutter-sm text-body-md text-light-on-surface"
          />
          <Pressable
            accessibilityRole="button"
            onPress={() => setAppliedSearch(searchInput)}
            className="px-gutter-md py-gutter-sm active:bg-light-surface-container-low"
          >
            <Text className="text-label-lg font-semibold text-light-primary">Buscar</Text>
          </Pressable>
        </View>

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerClassName="flex-row items-center gap-gutter-sm pb-gutter-xs"
        >
          {FILTER_PILLS.map((pill) => {
            const isSelected = activeFilter === pill.key;
            return (
              <Pressable
                key={pill.key}
                accessibilityRole="button"
                accessibilityState={{ selected: isSelected }}
                onPress={() => setActiveFilter(pill.key)}
                className={`rounded-full px-gutter-md py-gutter-xs border ${
                  isSelected
                    ? 'bg-light-primary border-light-primary'
                    : 'bg-light-surface-container-lowest border-light-outline-variant active:bg-light-surface-container-low'
                }`}
              >
                <Text
                  className={`text-label-lg font-semibold ${
                    isSelected ? 'text-light-on-primary' : 'text-light-on-surface-variant'
                  }`}
                >
                  {pill.label}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>
      </View>

      {/* Error Alert */}
      {errorMsg ? (
        <View className="rounded-md bg-light-error-container border border-light-error p-gutter-md flex-row items-center justify-between gap-gutter-sm">
          <View className="flex-row items-center gap-gutter-sm flex-1">
            <MaterialIcons
              name="error"
              size={20}
              color={themeColors['light-on-error-container']}
            />
            <Text className="flex-1 text-body-md text-light-on-error-container">
              {errorMsg}
            </Text>
          </View>
          <Pressable
            onPress={() => void fetchChecklists(false)}
            className="rounded px-gutter-sm py-gutter-xs bg-light-surface-container-lowest border border-light-outline-variant"
          >
            <Text className="text-label-md font-semibold text-light-on-surface">
              Tentar novamente
            </Text>
          </Pressable>
        </View>
      ) : null}
    </View>
  );

  const emptyComponent = loading ? (
    <View className="gap-gutter-md">
      {[0, 1, 2].map((idx) => (
        <View
          key={idx}
          className="h-44 rounded-md bg-light-surface-container-lowest border border-light-outline-variant p-gutter-md justify-between"
        >
          <View className="flex-row justify-between gap-gutter-sm">
            <View className="gap-gutter-sm flex-1">
              <View className="h-5 w-3/4 rounded bg-light-surface-container-high" />
              <View className="h-4 w-1/2 rounded bg-light-surface-container" />
            </View>
            <View className="h-6 w-16 rounded bg-light-surface-container" />
          </View>
          <View className="h-2 w-full rounded-full bg-light-surface-container-high" />
          <View className="h-10 w-full rounded bg-light-surface-container" />
        </View>
      ))}
    </View>
  ) : (
    <View className="rounded-md bg-light-surface-container-lowest border border-light-outline-variant p-gutter-xl items-center gap-gutter-sm">
      <MaterialIcons
        name="search-off"
        size={36}
        color={themeColors['light-secondary']}
      />
      <Text className="text-title-lg font-bold text-light-on-surface text-center">
        Nenhum checklist encontrado
      </Text>
      <Text className="text-body-md text-light-on-surface-variant text-center">
        Tente buscar por outra placa, nome do cliente ou número da OS, ou limpe os filtros
        selecionados.
      </Text>
      <Pressable
        accessibilityRole="button"
        onPress={handleResetFilters}
        className="mt-gutter-xs rounded px-gutter-md py-gutter-sm bg-light-surface-container-low border border-light-outline-variant active:bg-light-surface-container"
      >
        <Text className="text-label-lg font-semibold text-light-on-surface">
          Limpar filtros
        </Text>
      </Pressable>
    </View>
  );

  return (
    <View className="flex-1 bg-light-surface">
      <DashboardHeader
        codCicom={licenca?.cod_cicom ?? ACTIVE_COD_CICOM}
        onNovoChecklist={onNavigateNovo}
      />

      <FlatList
        key={`cols-${numColumns}`}
        data={loading ? [] : checklists}
        numColumns={numColumns}
        keyExtractor={(item) => String(item.cod_checklist)}
        contentContainerStyle={{
          padding: 16,
          paddingBottom: 40,
          gap: 16,
        }}
        columnWrapperStyle={numColumns > 1 ? { gap: 16 } : undefined}
        ListHeaderComponent={listHeader}
        ListEmptyComponent={emptyComponent}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => void fetchChecklists(true)}
            tintColor={themeColors['light-primary']}
          />
        }
        renderItem={({ item }) => (
          <View className="flex-1">
            <ChecklistCard
              checklist={item}
              sharing={sharingId === item.cod_checklist}
              onContinue={(c) => onNavigateExecucao(c.cod_checklist)}
              onShareLink={(c) => void handleShareLink(c)}
              onViewPdf={setPdfChecklist}
            />
          </View>
        )}
      />

      <ReportPreviewModal
        checklist={pdfChecklist}
        onClose={() => setPdfChecklist(null)}
      />

      <ToastBanner toast={toast} onDismiss={() => setToast(null)} />
    </View>
  );
}

