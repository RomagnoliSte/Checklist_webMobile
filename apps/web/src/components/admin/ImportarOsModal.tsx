import { useEffect, useState, type FormEvent } from 'react';
import type {
  ChecklistResumoCard,
  ImportarChecklistInput,
  SistemaOrigem,
} from '@checklist/shared';

interface ImportarOsModalProps {
  checklist: ChecklistResumoCard | null;
  sistemasAtivos: SistemaOrigem[];
  submitting: boolean;
  onClose: () => void;
  onConfirm: (codChecklist: number, payload: ImportarChecklistInput) => Promise<void>;
}

export function ImportarOsModal({
  checklist,
  sistemasAtivos,
  submitting,
  onClose,
  onConfirm,
}: ImportarOsModalProps) {
  const availableSystems: SistemaOrigem[] =
    sistemasAtivos.length > 0 ? sistemasAtivos : ['MECAUTO', 'AUTOSERV'];

  const [sistema, setSistema] = useState<SistemaOrigem>(availableSystems[0] ?? 'MECAUTO');
  const [tipoVinculo, setTipoVinculo] = useState<'OS' | 'ORCAMENTO'>('OS');
  const [numero, setNumero] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!checklist) return;
    setSistema(availableSystems[0] ?? 'MECAUTO');
    setTipoVinculo('OS');
    setNumero('');
    setErrorMsg(null);
  }, [checklist]);

  if (!checklist) return null;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    const parsed = Number(numero.replace(/\D/g, ''));
    if (!Number.isInteger(parsed) || parsed <= 0) {
      setErrorMsg(
        `Informe um número válido para ${tipoVinculo === 'OS' ? 'a Ordem de Serviço' : 'o Orçamento'}.`,
      );
      return;
    }

    const payload: ImportarChecklistInput =
      tipoVinculo === 'OS'
        ? { sistema_origem: sistema, cod_os: parsed, cod_orcamento: null }
        : { sistema_origem: sistema, cod_os: null, cod_orcamento: parsed };

    try {
      await onConfirm(checklist.cod_checklist, payload);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Erro ao importar checklist.');
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="importar-os-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-light-on-surface/50 p-gutter-md"
      onClick={onClose}
    >
      <form
        onSubmit={(e) => void handleSubmit(e)}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-lg rounded-md bg-light-surface-container-lowest border border-light-outline-variant p-gutter-lg flex flex-col gap-gutter-md"
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-gutter-sm border-b border-light-surface-container pb-gutter-md">
          <div className="flex items-center gap-gutter-sm">
            <div className="w-10 h-10 rounded bg-light-primary text-light-on-primary flex items-center justify-center shrink-0">
              <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
                link
              </span>
            </div>
            <div>
              <h2
                id="importar-os-title"
                className="font-headline text-title-lg text-light-on-surface"
              >
                Importar Checklist #{checklist.cod_checklist}
              </h2>
              <p className="font-body text-body-sm text-light-on-surface-variant">
                {checklist.veiculo_modelo} •{' '}
                <span className="font-mono text-mono-sm text-light-on-surface">
                  {checklist.veiculo_placa}
                </span>{' '}
                • {checklist.cliente_nome}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar modal"
            className="w-9 h-9 rounded inline-flex items-center justify-center text-light-on-surface-variant hover:bg-light-surface-container-low"
          >
            <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
              close
            </span>
          </button>
        </div>

        {errorMsg && (
          <div
            role="alert"
            className="rounded bg-light-error-container text-light-on-error-container border border-light-error px-gutter-md py-gutter-sm font-body text-body-sm"
          >
            {errorMsg}
          </div>
        )}

        {/* Sistema de Origem */}
        <div className="flex flex-col gap-gutter-xs">
          <span className="font-label text-label-md text-light-on-surface">
            Sistema de Destino
          </span>
          <div className="grid grid-cols-2 gap-gutter-sm">
            {availableSystems.map((sys) => {
              const active = sistema === sys;
              return (
                <button
                  key={sys}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setSistema(sys)}
                  className={`rounded px-gutter-md py-gutter-sm font-label text-label-lg transition-colors duration-state-change ease-state-change ${
                    active
                      ? 'border-2 border-light-primary bg-light-secondary-container text-light-on-secondary-container'
                      : 'border border-light-outline-variant bg-light-surface text-light-on-surface-variant hover:bg-light-surface-container-low'
                  }`}
                >
                  {sys}
                </button>
              );
            })}
          </div>
        </div>

        {/* Tipo de Vínculo */}
        <div className="flex flex-col gap-gutter-xs">
          <span className="font-label text-label-md text-light-on-surface">
            Vincular a
          </span>
          <div className="grid grid-cols-2 gap-gutter-sm">
            <button
              type="button"
              aria-pressed={tipoVinculo === 'OS'}
              onClick={() => setTipoVinculo('OS')}
              className={`rounded px-gutter-md py-gutter-sm font-label text-label-md transition-colors duration-state-change ease-state-change ${
                tipoVinculo === 'OS'
                  ? 'border-2 border-light-primary bg-light-secondary-container text-light-on-secondary-container'
                  : 'border border-light-outline-variant bg-light-surface text-light-on-surface-variant hover:bg-light-surface-container-low'
              }`}
            >
              Ordem de Serviço (OS)
            </button>
            <button
              type="button"
              aria-pressed={tipoVinculo === 'ORCAMENTO'}
              onClick={() => setTipoVinculo('ORCAMENTO')}
              className={`rounded px-gutter-md py-gutter-sm font-label text-label-md transition-colors duration-state-change ease-state-change ${
                tipoVinculo === 'ORCAMENTO'
                  ? 'border-2 border-light-primary bg-light-secondary-container text-light-on-secondary-container'
                  : 'border border-light-outline-variant bg-light-surface text-light-on-surface-variant hover:bg-light-surface-container-low'
              }`}
            >
              Orçamento
            </button>
          </div>
        </div>

        {/* Número da OS / Orçamento */}
        <div className="flex flex-col gap-gutter-xs">
          <label
            htmlFor="import-os-number"
            className="font-label text-label-md text-light-on-surface"
          >
            {tipoVinculo === 'OS' ? 'Número da OS' : 'Número do Orçamento'}
          </label>
          <input
            id="import-os-number"
            type="text"
            inputMode="numeric"
            autoFocus
            value={numero}
            onChange={(e) => setNumero(e.target.value.replace(/\D/g, ''))}
            placeholder={tipoVinculo === 'OS' ? 'Ex.: 4850' : 'Ex.: 1120'}
            className="w-full rounded border border-light-outline-variant bg-light-surface px-gutter-sm py-gutter-sm font-mono text-mono-md text-light-on-surface placeholder:text-light-on-surface-variant focus:border-light-primary focus:ring-1 focus:ring-light-primary"
          />
        </div>

        {/* Lock Notice */}
        <div className="rounded bg-status-info-bg text-on-status-info-bg px-gutter-sm py-gutter-sm flex items-start gap-gutter-sm">
          <span className="material-symbols-outlined text-[18px] shrink-0" aria-hidden="true">
            lock
          </span>
          <span className="font-body text-body-sm">
            Ao confirmar, o checklist passará para <strong>IMPORTADO</strong>, será protegido da
            rotina de exclusão e ficará travado contra novas edições.
          </span>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-end gap-gutter-sm pt-gutter-sm border-t border-light-surface-container">
          <button
            type="button"
            onClick={onClose}
            className="rounded px-gutter-md py-gutter-sm bg-light-surface-container-lowest text-light-on-surface border border-light-outline-variant hover:bg-light-surface-container-low font-label text-label-lg"
          >
            Cancelar
          </button>
          <button
            type="submit"
            disabled={submitting}
            className="inline-flex items-center gap-gutter-xs rounded px-gutter-lg py-gutter-sm bg-light-primary text-light-on-primary hover:bg-light-primary-container disabled:opacity-60 font-label text-label-lg"
          >
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
              check_circle
            </span>
            {submitting ? 'Importando...' : 'Confirmar Importação'}
          </button>
        </div>
      </form>
    </div>
  );
}

