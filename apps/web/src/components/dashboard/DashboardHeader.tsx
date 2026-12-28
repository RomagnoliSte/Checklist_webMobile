import { Link, useLocation } from 'react-router-dom';

interface DashboardHeaderProps {
  codCicom: number;
  oficinaNome?: string;
  ctaLabel?: string;
  ctaIcon?: string;
  onNovoChecklist: () => void;
}

const NAV_ITEMS = [
  { to: '/', label: 'Vistorias', icon: 'dashboard' },
  { to: '/admin/modelos', label: 'Modelos', icon: 'tune' },
  { to: '/admin/importacao', label: 'Importação OS', icon: 'link' },
] as const;

export function DashboardHeader({
  codCicom,
  oficinaNome,
  ctaLabel = 'Novo Checklist',
  ctaIcon = 'add',
  onNovoChecklist,
}: DashboardHeaderProps) {
  const location = useLocation();
  const formattedCicom = String(codCicom).padStart(4, '0');

  return (
    <header className="sticky top-0 z-30 bg-light-surface-container-lowest border-b border-light-outline-variant">
      <div className="max-w-7xl mx-auto px-page-margin md:px-gutter-lg lg:px-gutter-xl py-gutter-md flex flex-wrap items-center justify-between gap-gutter-md">
        {/* Left: App Logo & Workshop Badge (CODIGO CICOM) */}
        <div className="flex flex-wrap items-center gap-gutter-md">
          <Link
            to="/"
            className="flex items-center gap-gutter-sm focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-light-primary rounded"
          >
            <div className="w-10 h-10 rounded bg-light-primary text-light-on-primary flex items-center justify-center shrink-0">
              <span className="material-symbols-outlined text-[22px]" aria-hidden="true">
                fact_check
              </span>
            </div>
            <div className="flex flex-col">
              <span className="font-headline text-title-lg text-light-on-surface leading-tight">
                Checklist Veicular
              </span>
              <span className="font-body text-body-sm text-light-on-surface-variant">
                {oficinaNome ?? 'Inspeção & Vistoria Automotiva'}
              </span>
            </div>
          </Link>

          <span
            role="status"
            className="inline-flex items-center gap-gutter-xs rounded px-gutter-sm py-gutter-xs bg-badge-neutral-bg text-on-badge-neutral-bg border border-light-outline-variant"
          >
            <span
              className="material-symbols-outlined text-[16px] text-light-secondary"
              aria-hidden="true"
            >
              garage
            </span>
            <span className="font-mono text-mono-sm text-on-badge-neutral-bg">
              CODIGO CICOM: {formattedCicom}
            </span>
          </span>
        </div>

        {/* Center/Right: Admin Web Navigation + Primary CTA */}
        <div className="flex flex-wrap items-center gap-gutter-md">
          <nav
            aria-label="Navegação principal"
            className="flex items-center gap-gutter-xs rounded bg-light-surface-container-low p-gutter-xs border border-light-outline-variant"
          >
            {NAV_ITEMS.map((nav) => {
              const active =
                nav.to === '/'
                  ? location.pathname === '/'
                  : location.pathname.startsWith(nav.to);
              return (
                <Link
                  key={nav.to}
                  to={nav.to}
                  className={`inline-flex items-center gap-gutter-xs rounded px-gutter-sm py-gutter-xs font-label text-label-md transition-colors duration-state-change ease-state-change ${active
                    ? 'bg-light-surface-container-lowest text-light-primary border border-light-outline-variant'
                    : 'text-light-on-surface-variant hover:text-light-on-surface border border-transparent'
                    }`}
                >
                  <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                    {nav.icon}
                  </span>
                  <span>{nav.label}</span>
                </Link>
              );
            })}
          </nav>

          <button
            type="button"
            onClick={onNovoChecklist}
            className="inline-flex items-center justify-center gap-gutter-xs rounded px-gutter-md py-gutter-sm bg-light-primary text-light-on-primary hover:bg-light-primary-container focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-light-primary active:scale-[0.99] transition-colors duration-state-change ease-state-change"
          >
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
              {ctaIcon}
            </span>
            <span className="font-label text-label-lg">{ctaLabel}</span>
          </button>
        </div>
      </div>
    </header>
  );
}
