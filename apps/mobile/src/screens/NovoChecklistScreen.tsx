import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
} from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';
import {
  ChecklistApiError,
  themeColors,
  DIAS_RETENCAO_CHECKLIST,
  formatarTelefoneBR,
  isTelefoneBROpcionalValido,
  NIVEIS_COMBUSTIVEL,
  normalizarTelefoneCadastroBR,
  type FinalidadeChecklist,
  type ModeloChecklistCompleto,
  type NivelCombustivel,
  type TipoChecklist,
} from '@checklist/shared';
import { ACTIVE_COD_CICOM, mobileApiClient } from '../services/api';
import { ToastBanner, type ToastState } from '../components/ui/ToastBanner';
import {
  LinkGeradoModal,
  type LinkGeradoInfo,
} from '../components/novo-checklist/LinkGeradoModal';

type FillMode = 'workshop' | 'client';

const FINALIDADE_OPTIONS: Array<{
  value: FinalidadeChecklist;
  title: string;
  subtitle: string;
}> = [
    { value: 'ENTRADA', title: 'Entrada', subtitle: 'Recebimento na oficina' },
    { value: 'SAIDA', title: 'Saída', subtitle: 'Entrega ao cliente' },
  ];

const COMBUSTIVEL_LABELS: Record<NivelCombustivel, string> = {
  RESERVA: 'Reserva',
  '1/4': '1/4',
  '1/2': '1/2',
  '3/4': '3/4',
  CHEIO: 'Cheio',
};

function parseOsOrOrcamento(raw: string): {
  cod_os: number | null;
  cod_orcamento: number | null;
} {
  const trimmed = raw.trim();
  if (!trimmed) return { cod_os: null, cod_orcamento: null };

  const digits = trimmed.replace(/\D/g, '');
  const num = Number(digits);
  if (!Number.isInteger(num) || num <= 0) {
    return { cod_os: null, cod_orcamento: null };
  }

  const normalized = trimmed.toLowerCase();
  if (normalized.includes('orç') || normalized.includes('orc')) {
    return { cod_os: null, cod_orcamento: num };
  }
  return { cod_os: num, cod_orcamento: null };
}

function parseKm(raw: string): number | null {
  const digits = raw.replace(/\D/g, '');
  if (!digits) return null;
  const num = Number(digits);
  return Number.isFinite(num) && num >= 0 ? num : null;
}

function formatKmInput(raw: string): string {
  const digits = raw.replace(/\D/g, '');
  if (!digits) return '';
  return Number(digits).toLocaleString('pt-BR');
}

interface NovoChecklistScreenProps {
  onBack: () => void;
  onChecklistCreated: (codChecklist: number) => void;
}

export function NovoChecklistScreen({
  onBack,
  onChecklistCreated,
}: NovoChecklistScreenProps) {
  const [modelos, setModelos] = useState<ModeloChecklistCompleto[]>([]);
  const [selectedModeloId, setSelectedModeloId] = useState<number | null>(null);

  // Veículo e Cliente
  const [placa, setPlaca] = useState('');
  const [marcaModelo, setMarcaModelo] = useState('');
  const [kmInput, setKmInput] = useState('');
  const [nivelCombustivel, setNivelCombustivel] = useState<NivelCombustivel | null>(null);
  const [clienteNome, setClienteNome] = useState('');
  const [clienteTelefone, setClienteTelefone] = useState('');
  const [foundInRegistry, setFoundInRegistry] = useState(false);
  const [searchingPlate, setSearchingPlate] = useState(false);

  // Tipo de Vistoria
  const [finalidade, setFinalidade] = useState<FinalidadeChecklist>('ENTRADA');

  // Vínculo com OS / Orçamento
  const [osLinked, setOsLinked] = useState(true);
  const [osInput, setOsInput] = useState('');

  // Modo de Preenchimento
  const [fillMode, setFillMode] = useState<FillMode>('workshop');

  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [toast, setToast] = useState<ToastState | null>(null);
  const [linkGerado, setLinkGerado] = useState<LinkGeradoInfo | null>(null);

  const formattedCicom = String(ACTIVE_COD_CICOM).padStart(4, '0');
  const tipoChecklist: TipoChecklist = fillMode === 'client' ? 'APENAS_FOTOS' : 'COMPLETO';

  const showToast = useCallback((message: string, variant: 'success' | 'error' = 'success') => {
    setToast({ message, variant });
  }, []);

  useEffect(() => {
    let cancelled = false;
    mobileApiClient.modelos
      .listar()
      .then((list) => {
        if (!cancelled) setModelos(list);
      })
      .catch(() => {
        if (!cancelled) {
          showToast('Não foi possível carregar os modelos de checklist.', 'error');
        }
      });
    return () => {
      cancelled = true;
    };
  }, [showToast]);

  const modelosCompativeis = useMemo(() => {
    const filtered = modelos.filter((m) => m.tipo_checklist === tipoChecklist);
    return filtered.length > 0 ? filtered : modelos;
  }, [modelos, tipoChecklist]);

  useEffect(() => {
    const first = modelosCompativeis[0];
    if (!first) return;
    if (!modelosCompativeis.some((m) => m.cod_modelo_checklist === selectedModeloId)) {
      setSelectedModeloId(first.cod_modelo_checklist);
    }
  }, [modelosCompativeis, selectedModeloId]);

  const handleLookupPlate = async () => {
    const trimmed = placa.trim().toUpperCase();
    if (trimmed.length < 7) {
      showToast('Informe a placa completa para buscar (ex.: FGH-5J89).', 'error');
      return;
    }

    setSearchingPlate(true);
    setFormError(null);
    try {
      const cadastro = await mobileApiClient.veiculos.buscarPorPlaca(trimmed);
      setPlaca(cadastro.veiculo.placa);
      setMarcaModelo(cadastro.veiculo.marca_modelo);
      setClienteNome(cadastro.cliente.nome);
      setClienteTelefone(normalizarTelefoneCadastroBR(cadastro.cliente.telefone));
      setFoundInRegistry(true);
      showToast('Dados do veículo localizados no cadastro.');
    } catch (err) {
      setFoundInRegistry(false);
      if (err instanceof ChecklistApiError && err.status === 404) {
        showToast('Placa não cadastrada — preencha os campos para cadastrar automaticamente.');
      } else {
        showToast(
          err instanceof Error ? err.message : 'Erro ao consultar placa.',
          'error',
        );
      }
    } finally {
      setSearchingPlate(false);
    }
  };

  const handleSubmit = async () => {
    setFormError(null);

    const trimmedPlate = placa.trim().toUpperCase();
    if (trimmedPlate.length < 7) {
      setFormError('Informe a placa do veículo (obrigatória para vínculo).');
      return;
    }
    if (!marcaModelo.trim()) {
      setFormError('Informe a marca / modelo do veículo.');
      return;
    }
    if (!clienteNome.trim()) {
      setFormError('Informe o nome do cliente.');
      return;
    }

    const telefoneTratado = normalizarTelefoneCadastroBR(clienteTelefone);
    if (!isTelefoneBROpcionalValido(telefoneTratado)) {
      setFormError(
        'Telefone inválido. Informe com DDD no formato (00) 00000-0000 (celular) ou (00) 0000-0000 (fixo).',
      );
      return;
    }
    if (telefoneTratado !== clienteTelefone) {
      setClienteTelefone(telefoneTratado);
    }

    if (!selectedModeloId) {
      setFormError('Nenhum modelo de checklist disponível para esta oficina.');
      return;
    }

    const osParsed = osLinked
      ? parseOsOrOrcamento(osInput)
      : { cod_os: null, cod_orcamento: null };

    if (osLinked && !osParsed.cod_os && !osParsed.cod_orcamento) {
      setFormError(
        'Informe o número da OS ou Orçamento (ex.: OS #4835) ou selecione "Sem vínculo agora".',
      );
      return;
    }

    setSubmitting(true);
    try {
      const resolved = await mobileApiClient.veiculos.resolverOuCadastrar({
        placa: trimmedPlate,
        marca_modelo: marcaModelo.trim(),
        cliente_nome: clienteNome.trim(),
        cliente_telefone: telefoneTratado || null,
      });

      const response = await mobileApiClient.checklists.criar({
        cod_modelo_checklist: selectedModeloId,
        cod_cliente: resolved.cliente.cod_cliente,
        cod_veiculo_cliente: resolved.veiculo.cod_veiculo_cliente,
        finalidade,
        tipo_checklist: tipoChecklist,
        cod_os: osParsed.cod_os,
        cod_orcamento: osParsed.cod_orcamento,
        km_atual: fillMode === 'client' ? null : parseKm(kmInput),
        nivel_combustivel: fillMode === 'client' ? null : nivelCombustivel,
        expira_em_horas: 72,
      });

      if (fillMode === 'client' && response.link_publico) {
        setLinkGerado({
          codChecklist: response.checklist.cod_checklist,
          veiculoModelo: marcaModelo.trim(),
          veiculoPlaca: trimmedPlate,
          clienteNome: clienteNome.trim(),
          clienteTelefone: telefoneTratado || null,
          urlRelativa: response.link_publico.url_relativa,
          expiraAcessoEm: response.link_publico.expira_acesso_em,
        });
        showToast('Link de vistoria gerado!');
      } else {
        showToast('Checklist criado! Abrindo execução...');
        onChecklistCreated(response.checklist.cod_checklist);
      }
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : 'Não foi possível criar o checklist.';
      setFormError(msg);
      showToast(msg, 'error');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      className="flex-1 bg-light-surface"
    >
      {/* Sticky Task Flow Header */}
      <View className="bg-light-surface-container-lowest border-b border-light-outline-variant px-page-margin py-gutter-sm flex-row items-center justify-between gap-gutter-sm">
        <View className="flex-row items-center gap-gutter-sm flex-1">
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Voltar para o dashboard"
            onPress={onBack}
            className="w-10 h-10 rounded items-center justify-center active:bg-light-surface-container-low"
          >
            <MaterialIcons
              name="arrow-back"
              size={22}
              color={themeColors['light-on-surface']}
            />
          </Pressable>
          <View className="flex-1">
            <Text className="text-title-lg font-bold text-light-on-surface">
              Novo Checklist
            </Text>
            <Text className="text-body-sm text-light-on-surface-variant">
              Cadastro rápido de vistoria
            </Text>
          </View>
        </View>

        <View className="rounded px-gutter-sm py-gutter-xs bg-badge-neutral-bg border border-light-outline-variant">
          <Text className="font-mono text-mono-sm font-semibold text-on-badge-neutral-bg">
            CODIGO CICOM: {formattedCicom}
          </Text>
        </View>
      </View>

      {/* Main Scrollable Form */}
      <ScrollView
        className="flex-1"
        contentContainerStyle={{ padding: 16, paddingBottom: 32, gap: 16 }}
        keyboardShouldPersistTaps="handled"
      >
        {formError ? (
          <View className="rounded-md bg-light-error-container border border-light-error px-gutter-md py-gutter-sm flex-row items-center gap-gutter-sm">
            <MaterialIcons
              name="error"
              size={20}
              color={themeColors['light-on-error-container']}
            />
            <Text className="flex-1 text-body-md text-light-on-error-container">
              {formError}
            </Text>
          </View>
        ) : null}

        {/* Section 1: Veículo e Cliente */}
        <View className="rounded-md bg-light-surface-container-lowest border border-light-outline-variant p-gutter-md gap-gutter-md">
          <View className="flex-row items-center justify-between gap-gutter-sm">
            <View className="flex-row items-center gap-gutter-sm">
              <MaterialIcons
                name="directions-car"
                size={20}
                color={themeColors['light-primary']}
              />
              <Text className="text-title-md font-bold text-light-on-surface">
                Veículo e Cliente
              </Text>
            </View>
            {foundInRegistry ? (
              <View className="flex-row items-center gap-gutter-xs rounded px-gutter-sm py-gutter-xs bg-status-success-bg">
                <MaterialIcons
                  name="verified"
                  size={14}
                  color={themeColors['on-status-success-bg']}
                />
                <Text className="text-label-sm font-semibold text-on-status-success-bg">
                  Cadastro Localizado
                </Text>
              </View>
            ) : null}
          </View>

          {/* Placa + Buscar */}
          <View className="gap-gutter-xs">
            <Text className="text-label-lg font-semibold text-light-on-surface">
              Placa do Veículo
            </Text>
            <View className="flex-row items-stretch gap-gutter-sm">
              <TextInput
                value={placa}
                onChangeText={(txt) => {
                  setPlaca(txt.toUpperCase());
                  setFoundInRegistry(false);
                }}
                autoCapitalize="characters"
                maxLength={10}
                placeholder="Ex.: FGH-5J89"
                placeholderTextColor={themeColors['light-on-surface-variant']}
                className="flex-1 rounded border border-light-outline-variant bg-light-surface px-gutter-sm py-gutter-sm font-mono text-mono-md text-light-on-surface"
              />
              <Pressable
                accessibilityRole="button"
                disabled={searchingPlate}
                onPress={() => void handleLookupPlate()}
                className="flex-row items-center justify-center gap-gutter-xs rounded px-gutter-md py-gutter-sm bg-light-surface-container-low border border-light-outline-variant active:bg-light-surface-container"
              >
                {searchingPlate ? (
                  <ActivityIndicator size="small" color={themeColors['light-primary']} />
                ) : (
                  <MaterialIcons
                    name="search"
                    size={18}
                    color={themeColors['light-primary']}
                  />
                )}
                <Text className="text-label-md font-semibold text-light-primary">
                  Buscar
                </Text>
              </Pressable>
            </View>
          </View>

          <View className="gap-gutter-xs">
            <Text className="text-label-lg font-semibold text-light-on-surface">
              Marca / Modelo
            </Text>
            <TextInput
              value={marcaModelo}
              onChangeText={setMarcaModelo}
              placeholder="Ex.: Chevrolet Onix Plus 2024"
              placeholderTextColor={themeColors['light-on-surface-variant']}
              className="rounded border border-light-outline-variant bg-light-surface px-gutter-sm py-gutter-sm text-body-md text-light-on-surface"
            />
          </View>

          <View className="gap-gutter-xs">
            <Text className="text-label-lg font-semibold text-light-on-surface">
              Hodômetro (km){fillMode === 'client' ? ' (não exigido)' : ''}
            </Text>
            <TextInput
              editable={fillMode !== 'client'}
              keyboardType="numeric"
              value={fillMode === 'client' ? '' : kmInput}
              onChangeText={(txt) => setKmInput(formatKmInput(txt))}
              placeholder={
                fillMode === 'client'
                  ? 'Dispensado no link do cliente'
                  : 'Ex.: 42.180'
              }
              placeholderTextColor={themeColors['light-on-surface-variant']}
              className={`rounded border border-light-outline-variant px-gutter-sm py-gutter-sm font-mono text-mono-md text-light-on-surface ${fillMode === 'client' ? 'bg-light-surface-container-low opacity-60' : 'bg-light-surface'
                }`}
            />
          </View>

          <View className="gap-gutter-xs">
            <Text className="text-label-lg font-semibold text-light-on-surface">
              Nível de Combustível{fillMode === 'client' ? ' (não exigido)' : ''}
            </Text>
            <View className="flex-row gap-gutter-xs">
              {NIVEIS_COMBUSTIVEL.map((nivel) => {
                const selected = fillMode !== 'client' && nivelCombustivel === nivel;
                return (
                  <Pressable
                    key={nivel}
                    disabled={fillMode === 'client'}
                    accessibilityRole="button"
                    accessibilityState={{ selected }}
                    onPress={() =>
                      setNivelCombustivel((prev) => (prev === nivel ? null : nivel))
                    }
                    className={`flex-1 rounded py-gutter-sm px-1 border items-center justify-center ${fillMode === 'client'
                        ? 'bg-light-surface-container-low border-light-outline-variant opacity-50'
                        : selected
                          ? 'bg-light-primary border-light-primary'
                          : 'bg-light-surface border-light-outline-variant'
                      }`}
                  >
                    <Text
                      numberOfLines={1}
                      className={`text-label-sm font-semibold ${selected ? 'text-light-on-primary' : 'text-light-on-surface'
                        }`}
                    >
                      {COMBUSTIVEL_LABELS[nivel]}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </View>

          <View className="gap-gutter-xs">
            <Text className="text-label-lg font-semibold text-light-on-surface">
              Nome do Cliente
            </Text>
            <TextInput
              value={clienteNome}
              onChangeText={setClienteNome}
              placeholder="Nome completo ou empresa"
              placeholderTextColor={themeColors['light-on-surface-variant']}
              className="rounded border border-light-outline-variant bg-light-surface px-gutter-sm py-gutter-sm text-body-md text-light-on-surface"
            />
          </View>

          <View className="gap-gutter-xs">
            <Text className="text-label-lg font-semibold text-light-on-surface">
              WhatsApp / Telefone
            </Text>
            <TextInput
              keyboardType="phone-pad"
              maxLength={15}
              value={clienteTelefone}
              onChangeText={(txt) => setClienteTelefone(formatarTelefoneBR(txt))}
              onBlur={() => setClienteTelefone((prev) => normalizarTelefoneCadastroBR(prev))}
              placeholder="(00) 00000-0000"
              placeholderTextColor={themeColors['light-on-surface-variant']}
              className="rounded border border-light-outline-variant bg-light-surface px-gutter-sm py-gutter-sm font-mono text-mono-md text-light-on-surface"
            />
          </View>
        </View>

        {/* Section 2: Tipo de Vistoria */}
        <View className="rounded-md bg-light-surface-container-lowest border border-light-outline-variant p-gutter-md gap-gutter-md">
          <View className="flex-row items-center gap-gutter-sm">
            <MaterialIcons
              name="fact-check"
              size={20}
              color={themeColors['light-primary']}
            />
            <Text className="text-title-md font-bold text-light-on-surface">
              Tipo de Vistoria
            </Text>
          </View>

          <View className="gap-gutter-sm">
            {FINALIDADE_OPTIONS.map((opt) => {
              const active = finalidade === opt.value;
              return (
                <Pressable
                  key={opt.value}
                  accessibilityRole="radio"
                  accessibilityState={{ checked: active }}
                  onPress={() => setFinalidade(opt.value)}
                  className={`rounded p-gutter-sm flex-row items-center justify-between gap-gutter-sm ${active
                      ? 'border-2 border-light-primary bg-light-secondary-container'
                      : 'border border-light-outline-variant bg-light-surface active:bg-light-surface-container-low'
                    }`}
                >
                  <View className="flex-1">
                    <Text
                      className={`text-label-lg font-semibold ${active
                          ? 'text-light-on-secondary-container'
                          : 'text-light-on-surface'
                        }`}
                    >
                      {opt.title}
                    </Text>
                    <Text
                      className={`text-body-sm ${active
                          ? 'text-light-on-secondary-container'
                          : 'text-light-on-surface-variant'
                        }`}
                    >
                      {opt.subtitle}
                    </Text>
                  </View>
                  <MaterialIcons
                    name={active ? 'check-circle' : 'radio-button-unchecked'}
                    size={20}
                    color={
                      active
                        ? themeColors['light-primary']
                        : themeColors['light-outline-variant']
                    }
                  />
                </Pressable>
              );
            })}
          </View>
        </View>

        {/* Section 3: Vínculo com OS / Orçamento */}
        <View className="rounded-md bg-light-surface-container-lowest border border-light-outline-variant p-gutter-md gap-gutter-md">
          <View className="flex-row items-center gap-gutter-sm">
            <MaterialIcons
              name="assignment"
              size={20}
              color={themeColors['light-primary']}
            />
            <Text className="text-title-md font-bold text-light-on-surface">
              Vínculo com OS / Orçamento
            </Text>
          </View>

          <View className="flex-row gap-gutter-sm">
            <Pressable
              accessibilityRole="button"
              onPress={() => setOsLinked(true)}
              className={`flex-1 rounded px-gutter-sm py-gutter-sm items-center ${osLinked
                  ? 'border-2 border-light-primary bg-light-secondary-container'
                  : 'border border-light-outline-variant bg-light-surface'
                }`}
            >
              <Text
                className={`text-label-md font-semibold ${osLinked
                    ? 'text-light-on-secondary-container'
                    : 'text-light-on-surface-variant'
                  }`}
              >
                Vincular OS / Orç.
              </Text>
            </Pressable>

            <Pressable
              accessibilityRole="button"
              onPress={() => setOsLinked(false)}
              className={`flex-1 rounded px-gutter-sm py-gutter-sm items-center ${!osLinked
                  ? 'border-2 border-light-primary bg-light-secondary-container'
                  : 'border border-light-outline-variant bg-light-surface'
                }`}
            >
              <Text
                className={`text-label-md font-semibold ${!osLinked
                    ? 'text-light-on-secondary-container'
                    : 'text-light-on-surface-variant'
                  }`}
              >
                Sem vínculo agora
              </Text>
            </Pressable>
          </View>

          {osLinked ? (
            <View className="gap-gutter-xs">
              <Text className="text-label-lg font-semibold text-light-on-surface">
                Número da OS ou Orçamento
              </Text>
              <TextInput
                value={osInput}
                onChangeText={setOsInput}
                placeholder="Ex.: OS #4835 ou Orç. #1098"
                placeholderTextColor={themeColors['light-on-surface-variant']}
                className="rounded border border-light-outline-variant bg-light-surface px-gutter-sm py-gutter-sm font-mono text-mono-md text-light-on-surface"
              />
            </View>
          ) : (
            <View className="rounded bg-status-warning-bg px-gutter-sm py-gutter-sm flex-row items-center gap-gutter-sm">
              <MaterialIcons
                name="schedule"
                size={18}
                color={themeColors['on-status-warning-bg']}
              />
              <Text className="flex-1 text-body-sm text-on-status-warning-bg">
                Checklists não concluídos e sem vínculo com OS expiram automaticamente após{' '}
                {DIAS_RETENCAO_CHECKLIST} dias.
              </Text>
            </View>
          )}
        </View>

        {/* Section 4: Quem vai preencher? */}
        <View className="rounded-md bg-light-surface-container-lowest border border-light-outline-variant p-gutter-md gap-gutter-md">
          <View className="flex-row items-center gap-gutter-sm">
            <MaterialIcons
              name="send-to-mobile"
              size={20}
              color={themeColors['light-primary']}
            />
            <Text className="text-title-md font-bold text-light-on-surface">
              Quem vai preencher?
            </Text>
          </View>

          <View className="gap-gutter-sm">
            <Pressable
              accessibilityRole="radio"
              accessibilityState={{ checked: fillMode === 'workshop' }}
              onPress={() => setFillMode('workshop')}
              className={`rounded p-gutter-sm flex-row items-center gap-gutter-sm ${fillMode === 'workshop'
                  ? 'border-2 border-light-primary bg-light-secondary-container'
                  : 'border border-light-outline-variant bg-light-surface'
                }`}
            >
              <MaterialIcons
                name="build"
                size={22}
                color={
                  fillMode === 'workshop'
                    ? themeColors['light-primary']
                    : themeColors['light-secondary']
                }
              />
              <View className="flex-1">
                <Text
                  className={`text-label-lg font-semibold ${fillMode === 'workshop'
                      ? 'text-light-on-secondary-container'
                      : 'text-light-on-surface'
                    }`}
                >
                  Preencher na Oficina
                </Text>
                <Text
                  className={`text-body-sm ${fillMode === 'workshop'
                      ? 'text-light-on-secondary-container'
                      : 'text-light-on-surface-variant'
                    }`}
                >
                  Iniciar vistoria técnica agora
                </Text>
              </View>
            </Pressable>

            <Pressable
              accessibilityRole="radio"
              accessibilityState={{ checked: fillMode === 'client' }}
              onPress={() => setFillMode('client')}
              className={`rounded p-gutter-sm flex-row items-center gap-gutter-sm ${fillMode === 'client'
                  ? 'border-2 border-light-primary bg-light-secondary-container'
                  : 'border border-light-outline-variant bg-light-surface'
                }`}
            >
              <MaterialIcons
                name="share"
                size={22}
                color={
                  fillMode === 'client'
                    ? themeColors['light-primary']
                    : themeColors['light-secondary']
                }
              />
              <View className="flex-1">
                <Text
                  className={`text-label-lg font-semibold ${fillMode === 'client'
                      ? 'text-light-on-secondary-container'
                      : 'text-light-on-surface'
                    }`}
                >
                  Enviar Link ao Cliente
                </Text>
                <Text
                  className={`text-body-sm ${fillMode === 'client'
                      ? 'text-light-on-secondary-container'
                      : 'text-light-on-surface-variant'
                    }`}
                >
                  Cliente envia fotos sem login
                </Text>
              </View>
            </Pressable>
          </View>

          {modelosCompativeis.length > 0 ? (
            <View className="gap-gutter-xs pt-gutter-xs border-t border-light-surface-container">
              <Text className="text-label-md font-semibold text-light-on-surface-variant">
                Modelo clonado na criação
              </Text>
              <View className="gap-gutter-xs">
                {modelosCompativeis.map((m) => {
                  const selected = m.cod_modelo_checklist === selectedModeloId;
                  return (
                    <Pressable
                      key={m.cod_modelo_checklist}
                      onPress={() => setSelectedModeloId(m.cod_modelo_checklist)}
                      className={`rounded px-gutter-sm py-gutter-sm border flex-row items-center justify-between ${selected
                          ? 'border-light-primary bg-light-surface-container-low'
                          : 'border-light-outline-variant bg-light-surface'
                        }`}
                    >
                      <Text className="flex-1 text-body-md text-light-on-surface">
                        {m.nome}
                      </Text>
                      {selected ? (
                        <MaterialIcons
                          name="check"
                          size={18}
                          color={themeColors['light-primary']}
                        />
                      ) : null}
                    </Pressable>
                  );
                })}
              </View>
            </View>
          ) : null}
        </View>
      </ScrollView>

      {/* Fixed Bottom CTA */}
      <View className="bg-light-surface-container-lowest border-t border-light-outline-variant px-page-margin py-gutter-md">
        <Pressable
          accessibilityRole="button"
          disabled={submitting}
          onPress={() => void handleSubmit()}
          className="w-full flex-row items-center justify-center gap-gutter-sm rounded px-gutter-md py-gutter-md bg-light-primary active:bg-light-primary-container"
        >
          {submitting ? (
            <ActivityIndicator size="small" color={themeColors['light-on-primary']} />
          ) : (
            <MaterialIcons
              name={fillMode === 'client' ? 'share' : 'play-arrow'}
              size={20}
              color={themeColors['light-on-primary']}
            />
          )}
          <Text className="text-label-lg font-semibold text-light-on-primary">
            {submitting
              ? 'Criando checklist...'
              : fillMode === 'client'
                ? 'Gerar Link para Cliente'
                : 'Iniciar Checklist'}
          </Text>
        </Pressable>
      </View>

      <LinkGeradoModal
        info={linkGerado}
        onClose={() => {
          setLinkGerado(null);
          onBack();
        }}
      />

      <ToastBanner toast={toast} onDismiss={() => setToast(null)} />
    </KeyboardAvoidingView>
  );
}

