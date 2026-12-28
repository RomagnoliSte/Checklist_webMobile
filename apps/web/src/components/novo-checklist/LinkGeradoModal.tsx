import { useState } from 'react';
import { Link } from 'react-router-dom';

export interface LinkGeradoInfo {
  codChecklist: number;
  veiculoModelo: string;
  veiculoPlaca: string;
  clienteNome: string;
  clienteTelefone?: string | null;
  urlRelativa: string;
  expiraAcessoEm: string | null;
}

interface LinkGeradoModalProps {
  info: LinkGeradoInfo | null;
  onClose: () => void;
}

function formatExpiration(iso: string | null): string {
  if (!iso) return '72 horas';
  const dt = new Date(iso);
  if (Number.isNaN(dt.getTime())) return '72 horas';
  return dt.toLocaleString('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function LinkGeradoModal({ info, onClose }: LinkGeradoModalProps) {
  const [copied, setCopied] = useState(false);

  if (!info) return null;

  const fullUrl = `${window.location.origin}${info.urlRelativa}`;
  const digitsPhone = (info.clienteTelefone ?? '').replace(/\D/g, '');
  const whatsappText = encodeURIComponent(
    `Olá ${info.clienteNome}! Para agilizar o atendimento do seu ${info.veiculoModelo} (${info.veiculoPlaca}), envie as fotos pelo link seguro (sem login):\n${fullUrl}`,
  );
  const whatsappHref = digitsPhone
    ? `https://wa.me/55${digitsPhone}?text=${whatsappText}`
    : `https://wa.me/?text=${whatsappText}`;

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(fullUrl);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2400);
    } catch {
      // Fallback silencioso se clipboard API indisponível
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="link-gerado-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-light-on-surface/50 p-gutter-md"
    >
      <div className="w-full max-w-lg rounded-md bg-light-surface-container-lowest border border-light-outline-variant p-gutter-lg flex flex-col gap-gutter-md">
        <div className="flex items-start justify-between gap-gutter-sm">
          <div className="flex items-center gap-gutter-sm">
            <div className="w-10 h-10 rounded-full bg-status-success-bg text-status-success flex items-center justify-center shrink-0">
              <span className="material-symbols-outlined text-[22px]" aria-hidden="true">
                check_circle
              </span>
            </div>
            <div>
              <h2
                id="link-gerado-title"
                className="font-headline text-title-lg text-light-on-surface"
              >
                Link gerado para o cliente
              </h2>
              <p className="font-body text-body-sm text-light-on-surface-variant">
                Situação: <strong className="text-on-status-info-bg">Aguardando Cliente</strong>{' '}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar"
            className="w-9 h-9 rounded inline-flex items-center justify-center text-light-on-surface-variant hover:bg-light-surface-container-low"
          >
            <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
              close
            </span>
          </button>
        </div>

        <div className="rounded bg-light-surface-container-low border border-light-outline-variant p-gutter-md flex flex-col gap-gutter-xs">
          <span className="font-headline text-title-md text-light-on-surface">
            {info.veiculoModelo} •{' '}
            <span className="font-mono text-mono-md">{info.veiculoPlaca}</span>
          </span>
          <span className="font-body text-body-sm text-light-on-surface-variant">
            Cliente: {info.clienteNome} • Válido até {formatExpiration(info.expiraAcessoEm)}
          </span>
        </div>

        <div className="flex flex-col gap-gutter-xs">
          <label
            htmlFor="generated-public-url"
            className="font-label text-label-md text-light-on-surface"
          >
            Link público (sem login)
          </label>
          <div className="flex items-stretch gap-gutter-sm">
            <input
              id="generated-public-url"
              type="text"
              readOnly
              value={fullUrl}
              className="flex-1 min-w-0 rounded border border-light-outline-variant bg-light-surface px-gutter-sm py-gutter-sm font-mono text-mono-sm text-light-on-surface"
            />
            <button
              type="button"
              onClick={() => void handleCopy()}
              className="inline-flex items-center justify-center gap-gutter-xs rounded px-gutter-md py-gutter-sm bg-light-primary text-light-on-primary hover:bg-light-primary-container shrink-0 transition-colors duration-state-change ease-state-change"
            >
              <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                {copied ? 'check' : 'content_copy'}
              </span>
              <span className="font-label text-label-md">
                {copied ? 'Copiado!' : 'Copiar'}
              </span>
            </button>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-gutter-sm pt-gutter-sm border-t border-light-surface-container">
          <a
            href={whatsappHref}
            target="_blank"
            rel="noreferrer"
            className="flex-1 inline-flex items-center justify-center gap-gutter-xs rounded px-gutter-md py-gutter-sm bg-status-success text-on-status-success hover:opacity-95 font-label text-label-lg"
          >
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
              send
            </span>
            Enviar no WhatsApp
          </a>

          <Link
            to={info.urlRelativa}
            className="inline-flex items-center justify-center gap-gutter-xs rounded px-gutter-md py-gutter-sm bg-light-surface-container-lowest text-light-on-surface border border-light-outline-variant hover:bg-light-surface-container-low font-label text-label-lg"
          >
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
              open_in_new
            </span>
            Abrir Link
          </Link>

          <button
            type="button"
            onClick={onClose}
            className="inline-flex items-center justify-center rounded px-gutter-md py-gutter-sm bg-light-surface-container-low text-light-on-surface border border-light-outline-variant hover:bg-light-surface-container font-label text-label-lg"
          >
            Dashboard
          </button>
        </div>
      </div>
    </div>
  );
}

