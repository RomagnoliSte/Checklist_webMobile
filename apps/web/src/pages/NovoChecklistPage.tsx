import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ChecklistApiError,
  DIAS_RETENCAO_CHECKLIST,
  NIVEIS_COMBUSTIVEL,
  formatarTelefoneBR,
  isTelefoneBROpcionalValido,
  normalizarTelefoneCadastroBR,
  type FinalidadeChecklist,
  type ModeloChecklistCompleto,
  type NivelCombustivel,
  type TipoChecklist,
} from '@checklist/shared';
import { ACTIVE_COD_CICOM, apiClient } from '../services/api';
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

export function NovoChecklistPage() {
  const navigate = useNavigate();

  // Modelos disponíveis
  const [modelos, setModelos] = useState<ModeloChecklistCompleto[]>([]);
  const [selectedModeloId, setSelectedModeloId] = useState<number | null>(null);

  // Dados Veículo e Cliente
  const [placa, setPlaca] = useState('');
  const [marcaModelo, setMarcaModelo] = useState('');
  const [kmInput, setKmInput] = useState('');
  const [nivelCombustivel, setNivelCombustivel] = useState<NivelCombustivel | null>('1/2');
  const [clienteNome, setClienteNome] = useState('');
  const [clienteTelefone, setClienteTelefone] = useState('');
  const [foundVehicleIds, setFoundVehicleIds] = useState<{
    cod_veiculo_cliente: number;
    cod_cliente: number;
  } | null>(null);
  const [searchingPlate, setSearchingPlate] = useState(false);

  // Tipo de Vistoria
  const [finalidade, setFinalidade] = useState<FinalidadeChecklist>('ENTRADA');

  // Vínculo com OS / Orçamento
  const [osLinked, setOsLinked] = useState(true);
  const [osInput, setOsInput] = useState('');

  // Modo de Preenchimento
  const [fillMode, setFillMode] = useState<FillMode>('workshop');

  // UI Feedback
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [toast, setToast] = useState<ToastState | null>(null);
  const [linkGerado, setLinkGerado] = useState<LinkGeradoInfo | null>(null);

  const formattedCicom = String(ACTIVE_COD_CICOM).padStart(4, '0');
  const tipoChecklist: TipoChecklist = fillMode === 'client' ? 'APENAS_FOTOS' : 'COMPLETO';

  const showToast = useCallback((message: string, variant: 'success' | 'error' = 'success') => {
    setToast({ message, variant });
  }, []);

  // Carrega modelos da oficina
  useEffect(() => {
    let cancelled = false;
    apiClient.modelos
      .listar()
      .then((list) => {
        if (!cancelled) {
          setModelos(list);
        }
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

  // Auto-seleciona modelo compatível ao alternar modo Oficina vs Link Cliente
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
      const cadastro = await apiClient.veiculos.buscarPorPlaca(trimmed);
      setPlaca(cadastro.veiculo.placa);
      setMarcaModelo(cadastro.veiculo.marca_modelo);
      setClienteNome(cadastro.cliente.nome);
      setClienteTelefone(normalizarTelefoneCadastroBR(cadastro.cliente.telefone));
      setFoundVehicleIds({
        cod_veiculo_cliente: cadastro.veiculo.cod_veiculo_cliente,
        cod_cliente: cadastro.cliente.cod_cliente,
      });
      showToast('Dados do veículo localizados no cadastro.');
    } catch (err) {
      setFoundVehicleIds(null);
      if (err instanceof ChecklistApiError && err.status === 404) {
        showToast(
          'Placa não cadastrada ainda — preencha os campos para cadastrar automaticamente.',
        );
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

  const handleSubmit = async (e?: FormEvent) => {
    e?.preventDefault();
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
      // Resolve ou cadastra o veículo/cliente para garantir cod_veiculo_cliente
      // Também atualiza o cadastro se o telefone foi preenchido/ajustado
      const resolved = await apiClient.veiculos.resolverOuCadastrar({
        placa: trimmedPlate,
        marca_modelo: marcaModelo.trim(),
        cliente_nome: clienteNome.trim(),
        cliente_telefone: telefoneTratado || null,
      });
      const codVeiculo = resolved.veiculo.cod_veiculo_cliente;
      const codCliente = resolved.cliente.cod_cliente;

      // Clona modelo e cria checklist
      const response = await apiClient.checklists.criar({
        cod_modelo_checklist: selectedModeloId,
        cod_cliente: codCliente,
        cod_veiculo_cliente: codVeiculo,
        finalidade,
        tipo_checklist: tipoChecklist,
        cod_os: osParsed.cod_os,
        cod_orcamento: osParsed.cod_orcamento,
        km_atual: fillMode === 'client' ? null : parseKm(kmInput),
        nivel_combustivel: fillMode === 'client' ? null : nivelCombustivel,
        expira_em_horas: 72,
      });

      if (fillMode === 'client' && response.link_publico) {
        const fullUrl = `${window.location.origin}${response.link_publico.url_relativa}`;
        if (navigator.clipboard?.writeText) {
          navigator.clipboard.writeText(fullUrl).catch(() => { });
        }
        setLinkGerado({
          codChecklist: response.checklist.cod_checklist,
          veiculoModelo: marcaModelo.trim(),
          veiculoPlaca: trimmedPlate,
          clienteNome: clienteNome.trim(),
          clienteTelefone: telefoneTratado || null,
          urlRelativa: response.link_publico.url_relativa,
          expiraAcessoEm: response.link_publico.expira_acesso_em,
        });
        showToast('Link de vistoria gerado e copiado!');
      } else {
        showToast('Checklist criado! Abrindo execução...');
        navigate(`/checklists/${response.checklist.cod_checklist}`);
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

  const ctaIcon = fillMode === 'client' ? 'share' : 'play_arrow';
  const ctaLabel = submitting
    ? 'Criando checklist...'
    : fillMode === 'client'
      ? 'Gerar Link para Cliente'
      : 'Iniciar Checklist';

  return (
    <div className="min-h-screen flex flex-col bg-light-surface">
      {/* Sticky Task Flow Header */}
      <header className="sticky top-0 z-30 bg-light-surface-container-lowest border-b border-light-outline-variant">
        <div className="max-w-5xl mx-auto px-page-margin md:px-gutter-lg lg:px-gutter-xl py-gutter-sm lg:py-gutter-md flex items-center justify-between gap-gutter-sm">
          <div className="flex items-center gap-gutter-sm">
            <Link
              to="/"
              aria-label="Voltar para o dashboard"
              className="inline-flex items-center justify-center w-10 h-10 rounded text-light-on-surface hover:bg-light-surface-container-low focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-light-primary shrink-0 transition-colors duration-state-change ease-state-change"
            >
              <span className="material-symbols-outlined text-[22px]" aria-hidden="true">
                arrow_back
              </span>
            </Link>
            <div className="flex flex-col">
              <h1 className="font-headline text-title-lg text-light-on-surface leading-tight">
                Novo Checklist
              </h1>
              <span className="font-body text-body-sm text-light-on-surface-variant">
                Cadastro rápido de vistoria
              </span>
            </div>
          </div>

          <span
            role="status"
            className="inline-flex items-center gap-gutter-xs rounded px-gutter-sm py-gutter-xs bg-badge-neutral-bg text-on-badge-neutral-bg border border-light-outline-variant shrink-0"
          >
            <span className="font-mono text-mono-sm text-on-badge-neutral-bg">
              CODIGO CICOM: {formattedCicom}
            </span>
          </span>
        </div>
      </header>

      {/* Main Responsive Form: 1 col Mobile/Tablet, 2 cols (7/5) Desktop */}
      <form
        onSubmit={(e) => void handleSubmit(e)}
        className="flex-1 w-full max-w-2xl lg:max-w-5xl mx-auto px-page-margin md:px-gutter-lg lg:px-gutter-xl py-gutter-lg lg:py-gutter-xl pb-28 lg:pb-gutter-xl"
      >
        {formError && (
          <div
            role="alert"
            className="mb-gutter-lg rounded-md bg-light-error-container text-light-on-error-container border border-light-error px-gutter-md py-gutter-sm flex items-center gap-gutter-sm"
          >
            <span className="material-symbols-outlined text-[20px] shrink-0" aria-hidden="true">
              error
            </span>
            <span className="font-body text-body-md">{formError}</span>
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-lg items-start">
          {/* Left Column (7 cols on desktop): Veículo/Cliente + Vínculo OS */}
          <div className="lg:col-span-7 flex flex-col gap-gutter-lg">
            {/* Section 1: Veículo e Cliente */}
            <section className="rounded-md bg-light-surface-container-lowest border border-light-outline-variant p-gutter-md lg:p-gutter-lg flex flex-col gap-gutter-md">
              <div className="flex items-center justify-between gap-gutter-sm">
                <div className="flex items-center gap-gutter-sm">
                  <span
                    className="material-symbols-outlined text-[20px] text-light-primary"
                    aria-hidden="true"
                  >
                    directions_car
                  </span>
                  <h2 className="font-headline text-title-md text-light-on-surface">
                    Veículo e Cliente
                  </h2>
                </div>
                {foundVehicleIds && (
                  <span className="inline-flex items-center gap-gutter-xs rounded px-gutter-sm py-gutter-xs bg-status-success-bg text-on-status-success-bg font-label text-label-sm">
                    <span className="material-symbols-outlined text-[14px]" aria-hidden="true">
                      verified
                    </span>
                    Cadastro Localizado
                  </span>
                )}
              </div>

              {/* Placa + Buscar */}
              <div className="flex flex-col gap-gutter-xs">
                <label
                  htmlFor="input-plate"
                  className="font-label text-label-lg text-light-on-surface"
                >
                  Placa do Veículo
                </label>
                <div className="flex items-stretch gap-gutter-sm">
                  <input
                    id="input-plate"
                    type="text"
                    value={placa}
                    onChange={(e) => {
                      setPlaca(e.target.value.toUpperCase());
                      setFoundVehicleIds(null);
                    }}
                    placeholder="Ex.: FGH-5J89 ou ABC-1D23"
                    maxLength={10}
                    className="flex-1 min-w-0 rounded border border-light-outline-variant bg-light-surface px-gutter-sm py-gutter-sm font-mono text-mono-md text-light-on-surface uppercase placeholder:text-light-on-surface-variant focus:border-light-primary focus:ring-1 focus:ring-light-primary"
                  />
                  <button
                    type="button"
                    disabled={searchingPlate}
                    onClick={() => void handleLookupPlate()}
                    className="inline-flex items-center justify-center gap-gutter-xs rounded px-gutter-md py-gutter-sm bg-light-surface-container-low text-light-primary border border-light-outline-variant hover:bg-light-surface-container disabled:opacity-60 transition-colors duration-state-change ease-state-change shrink-0"
                  >
                    <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                      search
                    </span>
                    <span className="font-label text-label-md">
                      {searchingPlate ? 'Buscando...' : 'Buscar'}
                    </span>
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-md">
                <div className="flex flex-col gap-gutter-xs">
                  <label
                    htmlFor="input-model"
                    className="font-label text-label-lg text-light-on-surface"
                  >
                    Marca / Modelo
                  </label>
                  <input
                    id="input-model"
                    type="text"
                    value={marcaModelo}
                    onChange={(e) => setMarcaModelo(e.target.value)}
                    placeholder="Ex.: Chevrolet Onix Plus 2024"
                    className="w-full rounded border border-light-outline-variant bg-light-surface px-gutter-sm py-gutter-sm font-body text-body-md text-light-on-surface placeholder:text-light-on-surface-variant focus:border-light-primary focus:ring-1 focus:ring-light-primary"
                  />
                </div>

                <div className="flex flex-col gap-gutter-xs">
                  <label
                    htmlFor="input-km"
                    className="font-label text-label-lg text-light-on-surface"
                  >
                    Hodômetro (km){' '}
                    {fillMode === 'client' && (
                      <span className="font-body text-body-sm text-light-on-surface-variant">
                        (não exigido)
                      </span>
                    )}
                  </label>
                  <input
                    id="input-km"
                    type="text"
                    inputMode="numeric"
                    disabled={fillMode === 'client'}
                    value={fillMode === 'client' ? '' : kmInput}
                    onChange={(e) => setKmInput(formatKmInput(e.target.value))}
                    placeholder={
                      fillMode === 'client'
                        ? 'Dispensado no link do cliente'
                        : 'Ex.: 42.180'
                    }
                    className="w-full rounded border border-light-outline-variant bg-light-surface px-gutter-sm py-gutter-sm font-mono text-mono-md text-light-on-surface tabular-nums placeholder:text-light-on-surface-variant focus:border-light-primary focus:ring-1 focus:ring-light-primary disabled:opacity-60 disabled:bg-light-surface-container-low"
                  />
                </div>
              </div>

              {/* Nível de Combustível em frações do tanque */}
              {fillMode !== 'client' && (
                <div className="flex flex-col gap-gutter-xs">
                  <span className="font-label text-label-lg text-light-on-surface">
                    Nível de Combustível
                  </span>
                  <div
                    role="radiogroup"
                    aria-label="Nível de combustível"
                    className="grid grid-cols-5 gap-gutter-xs"
                  >
                    {NIVEIS_COMBUSTIVEL.map((frac) => {
                      const active = nivelCombustivel === frac;
                      return (
                        <button
                          key={frac}
                          type="button"
                          role="radio"
                          aria-checked={active}
                          onClick={() => setNivelCombustivel(active ? null : frac)}
                          className={`rounded py-gutter-sm px-gutter-xs font-label text-label-md text-center transition-colors duration-state-change ease-state-change ${active
                              ? 'border-2 border-light-primary bg-light-secondary-container text-light-on-secondary-container'
                              : 'border border-light-outline-variant bg-light-surface text-light-on-surface-variant hover:bg-light-surface-container-low'
                            }`}
                        >
                          {frac}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-md">
                <div className="flex flex-col gap-gutter-xs">
                  <label
                    htmlFor="input-customer"
                    className="font-label text-label-lg text-light-on-surface"
                  >
                    Nome do Cliente
                  </label>
                  <input
                    id="input-customer"
                    type="text"
                    value={clienteNome}
                    onChange={(e) => setClienteNome(e.target.value)}
                    placeholder="Nome completo ou empresa"
                    className="w-full rounded border border-light-outline-variant bg-light-surface px-gutter-sm py-gutter-sm font-body text-body-md text-light-on-surface placeholder:text-light-on-surface-variant focus:border-light-primary focus:ring-1 focus:ring-light-primary"
                  />
                </div>

                <div className="flex flex-col gap-gutter-xs">
                  <label
                    htmlFor="input-phone"
                    className="font-label text-label-lg text-light-on-surface"
                  >
                    WhatsApp / Telefone
                  </label>
                  <input
                    id="input-phone"
                    type="tel"
                    inputMode="numeric"
                    maxLength={15}
                    value={clienteTelefone}
                    onChange={(e) => setClienteTelefone(formatarTelefoneBR(e.target.value))}
                    onBlur={() => setClienteTelefone((prev) => normalizarTelefoneCadastroBR(prev))}
                    placeholder="(00) 00000-0000"
                    className="w-full rounded border border-light-outline-variant bg-light-surface px-gutter-sm py-gutter-sm font-mono text-mono-md text-light-on-surface tabular-nums placeholder:text-light-on-surface-variant focus:border-light-primary focus:ring-1 focus:ring-light-primary"
                  />
                </div>
              </div>
            </section>

            {/* Section 3 (on desktop under Left Column): Vínculo com OS / Orçamento */}
            <section className="rounded-md bg-light-surface-container-lowest border border-light-outline-variant p-gutter-md lg:p-gutter-lg flex flex-col gap-gutter-md">
              <div className="flex items-center gap-gutter-sm">
                <span
                  className="material-symbols-outlined text-[20px] text-light-primary"
                  aria-hidden="true"
                >
                  assignment
                </span>
                <h2 className="font-headline text-title-md text-light-on-surface">
                  Vínculo com OS / Orçamento
                </h2>
              </div>

              <div className="grid grid-cols-2 gap-gutter-sm">
                <button
                  type="button"
                  aria-pressed={osLinked}
                  onClick={() => setOsLinked(true)}
                  className={`rounded px-gutter-sm py-gutter-sm font-label text-label-md text-center transition-colors duration-state-change ease-state-change ${osLinked
                      ? 'border-2 border-light-primary bg-light-secondary-container text-light-on-secondary-container'
                      : 'border border-light-outline-variant bg-light-surface text-light-on-surface-variant hover:bg-light-surface-container-low'
                    }`}
                >
                  Vincular OS / Orç.
                </button>
                <button
                  type="button"
                  aria-pressed={!osLinked}
                  onClick={() => setOsLinked(false)}
                  className={`rounded px-gutter-sm py-gutter-sm font-label text-label-md text-center transition-colors duration-state-change ease-state-change ${!osLinked
                      ? 'border-2 border-light-primary bg-light-secondary-container text-light-on-secondary-container'
                      : 'border border-light-outline-variant bg-light-surface text-light-on-surface-variant hover:bg-light-surface-container-low'
                    }`}
                >
                  Sem vínculo agora
                </button>
              </div>

              {osLinked ? (
                <div className="flex flex-col gap-gutter-xs">
                  <label
                    htmlFor="input-os"
                    className="font-label text-label-lg text-light-on-surface"
                  >
                    Número da OS ou Orçamento
                  </label>
                  <input
                    id="input-os"
                    type="text"
                    value={osInput}
                    onChange={(e) => setOsInput(e.target.value)}
                    placeholder="Ex.: OS #4835 ou Orç. #1098"
                    className="w-full rounded border border-light-outline-variant bg-light-surface px-gutter-sm py-gutter-sm font-mono text-mono-md text-light-on-surface placeholder:text-light-on-surface-variant focus:border-light-primary focus:ring-1 focus:ring-light-primary"
                  />
                </div>
              ) : (
                <div className="rounded bg-status-warning-bg text-on-status-warning-bg px-gutter-sm py-gutter-sm flex items-center gap-gutter-sm">
                  <span
                    className="material-symbols-outlined text-[18px] shrink-0"
                    aria-hidden="true"
                  >
                    schedule
                  </span>
                  <span className="font-body text-body-sm">
                    Checklists sem vínculo com OS expiram automaticamente em{' '}
                    {DIAS_RETENCAO_CHECKLIST} dias.
                  </span>
                </div>
              )}
            </section>
          </div>

          {/* Right Column (5 cols on desktop): Tipo de Vistoria + Modo + Desktop CTA */}
          <div className="lg:col-span-5 flex flex-col gap-gutter-lg">
            {/* Section 2: Tipo de Vistoria */}
            <section className="rounded-md bg-light-surface-container-lowest border border-light-outline-variant p-gutter-md lg:p-gutter-lg flex flex-col gap-gutter-md">
              <div className="flex items-center gap-gutter-sm">
                <span
                  className="material-symbols-outlined text-[20px] text-light-primary"
                  aria-hidden="true"
                >
                  fact_check
                </span>
                <h2 className="font-headline text-title-md text-light-on-surface">
                  Tipo de Vistoria
                </h2>
              </div>

              <div
                className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 gap-gutter-sm"
                role="radiogroup"
                aria-label="Tipo de vistoria"
              >
                {FINALIDADE_OPTIONS.map((opt) => {
                  const active = finalidade === opt.value;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      role="radio"
                      aria-checked={active}
                      onClick={() => setFinalidade(opt.value)}
                      className={`rounded p-gutter-sm text-left flex flex-col lg:flex-row lg:items-center lg:justify-between gap-gutter-xs transition-colors duration-state-change ease-state-change ${active
                          ? 'border-2 border-light-primary bg-light-secondary-container'
                          : 'border border-light-outline-variant bg-light-surface hover:bg-light-surface-container-low'
                        }`}
                    >
                      <div className="flex items-center justify-between lg:flex-col lg:items-start gap-gutter-xs flex-1">
                        <span
                          className={`font-label text-label-lg ${active
                              ? 'text-light-on-secondary-container'
                              : 'text-light-on-surface'
                            }`}
                        >
                          {opt.title}
                        </span>
                        <span
                          className={`material-symbols-outlined text-[18px] lg:hidden ${active ? 'text-light-primary' : 'text-light-outline-variant'
                            }`}
                          aria-hidden="true"
                        >
                          {active ? 'check_circle' : 'radio_button_unchecked'}
                        </span>
                        <span
                          className={`hidden lg:inline font-body text-body-sm ${active
                              ? 'text-light-on-secondary-container'
                              : 'text-light-on-surface-variant'
                            }`}
                        >
                          {opt.subtitle}
                        </span>
                      </div>
                      <span
                        className={`lg:hidden font-body text-body-sm ${active
                            ? 'text-light-on-secondary-container'
                            : 'text-light-on-surface-variant'
                          }`}
                      >
                        {opt.subtitle}
                      </span>
                      <span
                        className={`hidden lg:inline-block material-symbols-outlined text-[20px] shrink-0 ${active ? 'text-light-primary' : 'text-light-outline-variant'
                          }`}
                        aria-hidden="true"
                      >
                        {active ? 'check_circle' : 'radio_button_unchecked'}
                      </span>
                    </button>
                  );
                })}
              </div>
            </section>

            {/* Section 4: Quem vai preencher? + Modelo + Desktop CTA */}
            <section className="rounded-md bg-light-surface-container-lowest border border-light-outline-variant p-gutter-md lg:p-gutter-lg flex flex-col gap-gutter-md">
              <div className="flex items-center gap-gutter-sm">
                <span
                  className="material-symbols-outlined text-[20px] text-light-primary"
                  aria-hidden="true"
                >
                  send_to_mobile
                </span>
                <h2 className="font-headline text-title-md text-light-on-surface">
                  Quem vai preencher?
                </h2>
              </div>

              <div
                className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 gap-gutter-sm"
                role="radiogroup"
                aria-label="Modo de preenchimento"
              >
                <button
                  type="button"
                  role="radio"
                  aria-checked={fillMode === 'workshop'}
                  onClick={() => setFillMode('workshop')}
                  className={`rounded p-gutter-sm text-left flex items-center gap-gutter-sm transition-colors duration-state-change ease-state-change ${fillMode === 'workshop'
                      ? 'border-2 border-light-primary bg-light-secondary-container'
                      : 'border border-light-outline-variant bg-light-surface hover:bg-light-surface-container-low'
                    }`}
                >
                  <span
                    className={`material-symbols-outlined text-[22px] shrink-0 ${fillMode === 'workshop' ? 'text-light-primary' : 'text-light-secondary'
                      }`}
                    aria-hidden="true"
                  >
                    build
                  </span>
                  <div className="flex flex-col">
                    <span
                      className={`font-label text-label-lg ${fillMode === 'workshop'
                          ? 'text-light-on-secondary-container'
                          : 'text-light-on-surface'
                        }`}
                    >
                      Preencher na Oficina
                    </span>
                    <span
                      className={`font-body text-body-sm ${fillMode === 'workshop'
                          ? 'text-light-on-secondary-container'
                          : 'text-light-on-surface-variant'
                        }`}
                    >
                      Iniciar vistoria técnica agora
                    </span>
                  </div>
                </button>

                <button
                  type="button"
                  role="radio"
                  aria-checked={fillMode === 'client'}
                  onClick={() => setFillMode('client')}
                  className={`rounded p-gutter-sm text-left flex items-center gap-gutter-sm transition-colors duration-state-change ease-state-change ${fillMode === 'client'
                      ? 'border-2 border-light-primary bg-light-secondary-container'
                      : 'border border-light-outline-variant bg-light-surface hover:bg-light-surface-container-low'
                    }`}
                >
                  <span
                    className={`material-symbols-outlined text-[22px] shrink-0 ${fillMode === 'client' ? 'text-light-primary' : 'text-light-secondary'
                      }`}
                    aria-hidden="true"
                  >
                    share
                  </span>
                  <div className="flex flex-col">
                    <span
                      className={`font-label text-label-lg ${fillMode === 'client'
                          ? 'text-light-on-secondary-container'
                          : 'text-light-on-surface'
                        }`}
                    >
                      Enviar Link ao Cliente
                    </span>
                    <span
                      className={`font-body text-body-sm ${fillMode === 'client'
                          ? 'text-light-on-secondary-container'
                          : 'text-light-on-surface-variant'
                        }`}
                    >
                      Cliente envia fotos sem login
                    </span>
                  </div>
                </button>
              </div>

              {/* Modelo de Checklist a ser clonado */}
              {modelosCompativeis.length > 0 && (
                <div className="flex flex-col gap-gutter-xs pt-gutter-xs border-t border-light-surface-container">
                  <label
                    htmlFor="select-modelo"
                    className="font-label text-label-md text-light-on-surface-variant"
                  >
                    Modelo de Checklist (clonado na criação)
                  </label>
                  <select
                    id="select-modelo"
                    value={selectedModeloId ?? ''}
                    onChange={(e) => setSelectedModeloId(Number(e.target.value))}
                    className="w-full rounded border border-light-outline-variant bg-light-surface px-gutter-sm py-gutter-sm font-body text-body-md text-light-on-surface focus:border-light-primary focus:ring-1 focus:ring-light-primary"
                  >
                    {modelosCompativeis.map((m) => (
                      <option key={m.cod_modelo_checklist} value={m.cod_modelo_checklist}>
                        {m.nome}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {/* Desktop inline primary CTA */}
              <button
                type="submit"
                disabled={submitting}
                className="hidden lg:inline-flex mt-gutter-sm w-full items-center justify-center gap-gutter-sm rounded px-gutter-md py-gutter-md bg-light-primary text-light-on-primary hover:bg-light-primary-container focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-light-primary active:scale-[0.99] disabled:opacity-60 transition-colors duration-state-change ease-state-change"
              >
                <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
                  {ctaIcon}
                </span>
                <span className="font-label text-label-lg">{ctaLabel}</span>
              </button>
            </section>
          </div>
        </div>
      </form>

      {/* Fixed Bottom CTA (Mobile & Tablet) */}
      <footer className="lg:hidden fixed bottom-0 left-0 right-0 z-30 bg-light-surface-container-lowest border-t border-light-outline-variant">
        <div className="max-w-2xl mx-auto px-page-margin md:px-gutter-lg py-gutter-md">
          <button
            type="button"
            disabled={submitting}
            onClick={() => void handleSubmit()}
            className="w-full inline-flex items-center justify-center gap-gutter-sm rounded px-gutter-md py-gutter-md bg-light-primary text-light-on-primary hover:bg-light-primary-container focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-light-primary active:scale-[0.99] disabled:opacity-60 transition-colors duration-state-change ease-state-change"
          >
            <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
              {ctaIcon}
            </span>
            <span className="font-label text-label-lg">{ctaLabel}</span>
          </button>
        </div>
      </footer>

      {/* Modal Link Público Gerado */}
      <LinkGeradoModal
        info={linkGerado}
        onClose={() => {
          setLinkGerado(null);
          navigate('/');
        }}
      />

      {/* Toast Notification */}
      <ToastBanner toast={toast} onDismiss={() => setToast(null)} />
    </div>
  );
}

