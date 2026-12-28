import { useEffect, useState, type FormEvent } from 'react';
import type {
  CriarModeloChecklistInput,
  FlagSimNao,
  ModeloChecklistCompleto,
  TipoChecklist,
  TipoRespostaItem,
  TipoVeiculo,
} from '@checklist/shared';

interface DraftItem {
  key: string;
  descricao: string;
  tipo_resposta: TipoRespostaItem;
  foto_obrigatoria: FlagSimNao;
}

interface DraftCategory {
  key: string;
  titulo: string;
  itens: DraftItem[];
}

interface ModeloEditorModalProps {
  open: boolean;
  mode: 'create' | 'edit' | 'duplicate';
  initialModel: ModeloChecklistCompleto | null;
  saving: boolean;
  onClose: () => void;
  onSave: (payload: CriarModeloChecklistInput) => Promise<void>;
}

const TIPO_VEICULO_OPTIONS: Array<{ value: TipoVeiculo; label: string }> = [
  { value: 'CARRO', label: 'Carro' },
  { value: 'MOTO', label: 'Moto' },
  { value: 'CAMINHAO', label: 'Caminhão' },
  { value: 'UTILITARIO', label: 'Utilitário' },
  { value: 'OUTRO', label: 'Outro' },
];

const TIPO_RESPOSTA_OPTIONS: Array<{ value: TipoRespostaItem; label: string }> = [
  { value: 'CONFORME_NAO_CONFORME', label: 'OK / Atenção / Crítico / N/A' },
  { value: 'SIM_NAO', label: 'Sim / Não' },
  { value: 'FOTO', label: 'Foto Obrigatória' },
  { value: 'TEXTO', label: 'Texto Livre' },
];

let uidCounter = 0;
function nextKey(prefix: string): string {
  uidCounter += 1;
  return `${prefix}-${Date.now()}-${uidCounter}`;
}

function createEmptyItem(tipoChecklist: TipoChecklist): DraftItem {
  return {
    key: nextKey('item'),
    descricao: '',
    tipo_resposta: tipoChecklist === 'APENAS_FOTOS' ? 'FOTO' : 'CONFORME_NAO_CONFORME',
    foto_obrigatoria: tipoChecklist === 'APENAS_FOTOS' ? 'S' : 'N',
  };
}

function createEmptyCategory(tipoChecklist: TipoChecklist): DraftCategory {
  return {
    key: nextKey('cat'),
    titulo: tipoChecklist === 'APENAS_FOTOS' ? 'Fotos Solicitadas ao Cliente' : '',
    itens: [createEmptyItem(tipoChecklist)],
  };
}

export function ModeloEditorModal({
  open,
  mode,
  initialModel,
  saving,
  onClose,
  onSave,
}: ModeloEditorModalProps) {
  const [nome, setNome] = useState('');
  const [descricao, setDescricao] = useState('');
  const [tipoVeiculo, setTipoVeiculo] = useState<TipoVeiculo>('CARRO');
  const [tipoChecklist, setTipoChecklist] = useState<TipoChecklist>('COMPLETO');
  const [categorias, setCategorias] = useState<DraftCategory[]>([]);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setErrorMsg(null);

    if (initialModel) {
      setNome(mode === 'duplicate' ? `${initialModel.nome} (Cópia)` : initialModel.nome);
      setDescricao(initialModel.descricao ?? '');
      setTipoVeiculo(initialModel.tipo_veiculo);
      setTipoChecklist(initialModel.tipo_checklist);
      setCategorias(
        initialModel.categorias.map((cat) => ({
          key: nextKey('cat'),
          titulo: cat.titulo,
          itens: cat.itens.map((item) => ({
            key: nextKey('item'),
            descricao: item.descricao,
            tipo_resposta: item.tipo_resposta,
            foto_obrigatoria: item.tipo_resposta === 'FOTO' ? 'S' : item.foto_obrigatoria,
          })),
        })),
      );
    } else {
      setNome('');
      setDescricao('');
      setTipoVeiculo('CARRO');
      setTipoChecklist('COMPLETO');
      setCategorias([createEmptyCategory('COMPLETO')]);
    }
  }, [open, initialModel, mode]);

  if (!open) return null;

  const totalItens = categorias.reduce((acc, cat) => acc + cat.itens.length, 0);
  const totalFotosObr = categorias.reduce(
    (acc, cat) =>
      acc +
      cat.itens.filter((i) => i.foto_obrigatoria === 'S' || i.tipo_resposta === 'FOTO').length,
    0,
  );

  const moveCategory = (index: number, delta: -1 | 1) => {
    const target = index + delta;
    if (target < 0 || target >= categorias.length) return;
    setCategorias((prev) => {
      const next = [...prev];
      const [moved] = next.splice(index, 1);
      if (moved) next.splice(target, 0, moved);
      return next;
    });
  };

  const moveItem = (catIndex: number, itemIndex: number, delta: -1 | 1) => {
    setCategorias((prev) =>
      prev.map((cat, idx) => {
        if (idx !== catIndex) return cat;
        const target = itemIndex + delta;
        if (target < 0 || target >= cat.itens.length) return cat;
        const nextItens = [...cat.itens];
        const [moved] = nextItens.splice(itemIndex, 1);
        if (moved) nextItens.splice(target, 0, moved);
        return { ...cat, itens: nextItens };
      }),
    );
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (nome.trim().length < 2) {
      setErrorMsg('Informe o nome do modelo de checklist.');
      return;
    }
    if (categorias.length === 0) {
      setErrorMsg('Adicione pelo menos 1 categoria.');
      return;
    }

    for (const [cIdx, cat] of categorias.entries()) {
      if (cat.titulo.trim().length < 2) {
        setErrorMsg(`Informe o título da categoria #${cIdx + 1}.`);
        return;
      }
      if (cat.itens.length === 0) {
        setErrorMsg(`A categoria "${cat.titulo}" precisa de ao menos 1 item.`);
        return;
      }
      for (const [iIdx, item] of cat.itens.entries()) {
        if (item.descricao.trim().length < 2) {
          setErrorMsg(
            `Informe a descrição do item #${iIdx + 1} na categoria "${cat.titulo}".`,
          );
          return;
        }
      }
    }

    const payload: CriarModeloChecklistInput = {
      nome: nome.trim(),
      descricao: descricao.trim() || null,
      tipo_veiculo: tipoVeiculo,
      tipo_checklist: tipoChecklist,
      categorias: categorias.map((cat, cIdx) => ({
        titulo: cat.titulo.trim(),
        ordem: cIdx + 1,
        itens: cat.itens.map((item, iIdx) => ({
          descricao: item.descricao.trim(),
          tipo_resposta: item.tipo_resposta,
          foto_obrigatoria: item.tipo_resposta === 'FOTO' ? 'S' : item.foto_obrigatoria,
          ordem: iIdx + 1,
        })),
      })),
    };

    try {
      await onSave(payload);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Erro ao salvar modelo.');
    }
  };

  const modalTitle =
    mode === 'edit'
      ? `Editar Modelo #${initialModel?.cod_modelo_checklist}`
      : mode === 'duplicate'
        ? 'Duplicar Modelo de Checklist'
        : 'Novo Modelo de Checklist';

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="modelo-editor-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-light-on-surface/50 p-gutter-md"
      onClick={onClose}
    >
      <form
        onSubmit={(e) => void handleSubmit(e)}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-4xl max-h-[90vh] flex flex-col rounded-md bg-light-surface-container-lowest border border-light-outline-variant overflow-hidden"
      >
        {/* Modal Header */}
        <div className="px-gutter-lg py-gutter-md border-b border-light-outline-variant flex items-center justify-between gap-gutter-md bg-light-surface-container-low">
          <div>
            <h2
              id="modelo-editor-title"
              className="font-headline text-title-lg text-light-on-surface"
            >
              {modalTitle}
            </h2>
            <p className="font-body text-body-sm text-light-on-surface-variant">
              {categorias.length} categoria(s) • {totalItens} item(ns) • {totalFotosObr} foto(s)
              obrigatória(s)
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar editor"
            className="w-9 h-9 rounded inline-flex items-center justify-center text-light-on-surface-variant hover:bg-light-surface-container"
          >
            <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
              close
            </span>
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 overflow-y-auto p-gutter-lg flex flex-col gap-gutter-lg">
          {errorMsg && (
            <div
              role="alert"
              className="rounded bg-light-error-container text-light-on-error-container border border-light-error px-gutter-md py-gutter-sm flex items-center gap-gutter-sm"
            >
              <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                error
              </span>
              <span className="font-body text-body-md">{errorMsg}</span>
            </div>
          )}

          {/* Dados Gerais */}
          <section className="grid grid-cols-1 md:grid-cols-12 gap-gutter-md">
            <div className="md:col-span-6 flex flex-col gap-gutter-xs">
              <label
                htmlFor="modelo-nome"
                className="font-label text-label-md text-light-on-surface"
              >
                Nome do Modelo *
              </label>
              <input
                id="modelo-nome"
                type="text"
                value={nome}
                onChange={(e) => setNome(e.target.value)}
                placeholder="Ex.: Vistoria Completa — Motos"
                className="w-full rounded border border-light-outline-variant bg-light-surface px-gutter-sm py-gutter-sm font-body text-body-md text-light-on-surface focus:border-light-primary focus:ring-1 focus:ring-light-primary"
              />
            </div>

            <div className="md:col-span-3 flex flex-col gap-gutter-xs">
              <label
                htmlFor="modelo-veiculo"
                className="font-label text-label-md text-light-on-surface"
              >
                Tipo de Veículo
              </label>
              <select
                id="modelo-veiculo"
                value={tipoVeiculo}
                onChange={(e) => setTipoVeiculo(e.target.value as TipoVeiculo)}
                className="w-full rounded border border-light-outline-variant bg-light-surface px-gutter-sm py-gutter-sm font-body text-body-md text-light-on-surface focus:border-light-primary focus:ring-1 focus:ring-light-primary"
              >
                {TIPO_VEICULO_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="md:col-span-3 flex flex-col gap-gutter-xs">
              <label
                htmlFor="modelo-modo"
                className="font-label text-label-md text-light-on-surface"
              >
                Modo
              </label>
              <select
                id="modelo-modo"
                value={tipoChecklist}
                onChange={(e) => setTipoChecklist(e.target.value as TipoChecklist)}
                className="w-full rounded border border-light-outline-variant bg-light-surface px-gutter-sm py-gutter-sm font-body text-body-md text-light-on-surface focus:border-light-primary focus:ring-1 focus:ring-light-primary"
              >
                <option value="COMPLETO">Oficina (Completo)</option>
                <option value="APENAS_FOTOS">Link Cliente (Apenas Fotos)</option>
              </select>
            </div>

            <div className="md:col-span-12 flex flex-col gap-gutter-xs">
              <label
                htmlFor="modelo-descricao"
                className="font-label text-label-md text-light-on-surface"
              >
                Descrição (opcional)
              </label>
              <input
                id="modelo-descricao"
                type="text"
                value={descricao}
                onChange={(e) => setDescricao(e.target.value)}
                placeholder="Breve descrição de quando a equipe deve utilizar este modelo..."
                className="w-full rounded border border-light-outline-variant bg-light-surface px-gutter-sm py-gutter-sm font-body text-body-md text-light-on-surface focus:border-light-primary focus:ring-1 focus:ring-light-primary"
              />
            </div>
          </section>

          {/* Categorias e Itens */}
          <section className="flex flex-col gap-gutter-md">
            <div className="flex items-center justify-between gap-gutter-sm">
              <h3 className="font-headline text-title-md text-light-on-surface">
                Categorias e Itens do Modelo
              </h3>
              <button
                type="button"
                onClick={() =>
                  setCategorias((prev) => [...prev, createEmptyCategory(tipoChecklist)])
                }
                className="inline-flex items-center gap-gutter-xs rounded px-gutter-md py-gutter-xs bg-light-surface-container-low text-light-primary border border-light-outline-variant hover:bg-light-surface-container font-label text-label-md"
              >
                <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                  add
                </span>
                Adicionar Categoria
              </button>
            </div>

            {categorias.map((cat, catIdx) => (
              <div
                key={cat.key}
                className="rounded-md border border-light-outline-variant bg-light-surface overflow-hidden"
              >
                {/* Category Header */}
                <div className="px-gutter-md py-gutter-sm bg-light-surface-container-low border-b border-light-outline-variant flex items-center gap-gutter-sm">
                  <span className="font-mono text-mono-sm text-light-on-surface-variant shrink-0">
                    #{catIdx + 1}
                  </span>
                  <input
                    type="text"
                    value={cat.titulo}
                    onChange={(e) =>
                      setCategorias((prev) =>
                        prev.map((c, idx) =>
                          idx === catIdx ? { ...c, titulo: e.target.value } : c,
                        ),
                      )
                    }
                    placeholder="Título da categoria (ex.: Iluminação, Fotos Obrigatórias)"
                    className="flex-1 min-w-0 rounded border border-light-outline-variant bg-light-surface-container-lowest px-gutter-sm py-gutter-xs font-headline text-title-md text-light-on-surface focus:border-light-primary focus:ring-1 focus:ring-light-primary"
                  />
                  <div className="flex items-center gap-gutter-xs shrink-0">
                    <button
                      type="button"
                      disabled={catIdx === 0}
                      onClick={() => moveCategory(catIdx, -1)}
                      aria-label="Mover categoria para cima"
                      className="w-8 h-8 rounded inline-flex items-center justify-center text-light-on-surface-variant hover:bg-light-surface-container disabled:opacity-30"
                    >
                      <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                        arrow_upward
                      </span>
                    </button>
                    <button
                      type="button"
                      disabled={catIdx === categorias.length - 1}
                      onClick={() => moveCategory(catIdx, 1)}
                      aria-label="Mover categoria para baixo"
                      className="w-8 h-8 rounded inline-flex items-center justify-center text-light-on-surface-variant hover:bg-light-surface-container disabled:opacity-30"
                    >
                      <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                        arrow_downward
                      </span>
                    </button>
                    <button
                      type="button"
                      disabled={categorias.length <= 1}
                      onClick={() =>
                        setCategorias((prev) => prev.filter((_, idx) => idx !== catIdx))
                      }
                      aria-label="Remover categoria"
                      className="w-8 h-8 rounded inline-flex items-center justify-center text-light-error hover:bg-light-error-container disabled:opacity-30"
                    >
                      <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                        delete
                      </span>
                    </button>
                  </div>
                </div>

                {/* Items List */}
                <div className="p-gutter-md flex flex-col gap-gutter-sm">
                  {cat.itens.map((item, itemIdx) => {
                    const isFotoType = item.tipo_resposta === 'FOTO';
                    return (
                      <div
                        key={item.key}
                        className="grid grid-cols-1 md:grid-cols-12 gap-gutter-sm items-center rounded bg-light-surface-container-lowest border border-light-surface-container p-gutter-sm"
                      >
                        <div className="md:col-span-5">
                          <input
                            type="text"
                            value={item.descricao}
                            onChange={(e) =>
                              setCategorias((prev) =>
                                prev.map((c, ci) =>
                                  ci !== catIdx
                                    ? c
                                    : {
                                        ...c,
                                        itens: c.itens.map((it, ii) =>
                                          ii === itemIdx
                                            ? { ...it, descricao: e.target.value }
                                            : it,
                                        ),
                                      },
                                ),
                              )
                            }
                            placeholder={`Descrição do item #${itemIdx + 1}...`}
                            className="w-full rounded border border-light-outline-variant bg-light-surface px-gutter-sm py-gutter-xs font-body text-body-md text-light-on-surface focus:border-light-primary focus:ring-1 focus:ring-light-primary"
                          />
                        </div>

                        <div className="md:col-span-3">
                          <select
                            value={item.tipo_resposta}
                            onChange={(e) => {
                              const nextType = e.target.value as TipoRespostaItem;
                              setCategorias((prev) =>
                                prev.map((c, ci) =>
                                  ci !== catIdx
                                    ? c
                                    : {
                                        ...c,
                                        itens: c.itens.map((it, ii) =>
                                          ii === itemIdx
                                            ? {
                                                ...it,
                                                tipo_resposta: nextType,
                                                foto_obrigatoria:
                                                  nextType === 'FOTO' ? 'S' : it.foto_obrigatoria,
                                              }
                                            : it,
                                        ),
                                      },
                                ),
                              );
                            }}
                            className="w-full rounded border border-light-outline-variant bg-light-surface px-gutter-sm py-gutter-xs font-body text-body-sm text-light-on-surface focus:border-light-primary focus:ring-1 focus:ring-light-primary"
                          >
                            {TIPO_RESPOSTA_OPTIONS.map((opt) => (
                              <option key={opt.value} value={opt.value}>
                                {opt.label}
                              </option>
                            ))}
                          </select>
                        </div>

                        <div className="md:col-span-2 flex items-center">
                          <label className="inline-flex items-center gap-gutter-xs cursor-pointer select-none">
                            <input
                              type="checkbox"
                              disabled={isFotoType}
                              checked={isFotoType || item.foto_obrigatoria === 'S'}
                              onChange={(e) => {
                                const flag: FlagSimNao = e.target.checked ? 'S' : 'N';
                                setCategorias((prev) =>
                                  prev.map((c, ci) =>
                                    ci !== catIdx
                                      ? c
                                      : {
                                          ...c,
                                          itens: c.itens.map((it, ii) =>
                                            ii === itemIdx
                                              ? { ...it, foto_obrigatoria: flag }
                                              : it,
                                          ),
                                        },
                                  ),
                                );
                              }}
                              className="rounded border-light-outline-variant text-light-primary focus:ring-light-primary disabled:opacity-60"
                            />
                            <span className="font-label text-label-sm text-light-on-surface-variant">
                              Foto obrig.
                            </span>
                          </label>
                        </div>

                        <div className="md:col-span-2 flex items-center justify-end gap-gutter-xs">
                          <button
                            type="button"
                            disabled={itemIdx === 0}
                            onClick={() => moveItem(catIdx, itemIdx, -1)}
                            aria-label="Mover item para cima"
                            className="w-8 h-8 rounded inline-flex items-center justify-center text-light-on-surface-variant hover:bg-light-surface-container-low disabled:opacity-30"
                          >
                            <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                              arrow_upward
                            </span>
                          </button>
                          <button
                            type="button"
                            disabled={itemIdx === cat.itens.length - 1}
                            onClick={() => moveItem(catIdx, itemIdx, 1)}
                            aria-label="Mover item para baixo"
                            className="w-8 h-8 rounded inline-flex items-center justify-center text-light-on-surface-variant hover:bg-light-surface-container-low disabled:opacity-30"
                          >
                            <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                              arrow_downward
                            </span>
                          </button>
                          <button
                            type="button"
                            disabled={cat.itens.length <= 1}
                            onClick={() =>
                              setCategorias((prev) =>
                                prev.map((c, ci) =>
                                  ci !== catIdx
                                    ? c
                                    : {
                                        ...c,
                                        itens: c.itens.filter((_, ii) => ii !== itemIdx),
                                      },
                                ),
                              )
                            }
                            aria-label="Excluir item"
                            className="w-8 h-8 rounded inline-flex items-center justify-center text-light-error hover:bg-light-error-container disabled:opacity-30"
                          >
                            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                              delete
                            </span>
                          </button>
                        </div>
                      </div>
                    );
                  })}

                  <button
                    type="button"
                    onClick={() =>
                      setCategorias((prev) =>
                        prev.map((c, ci) =>
                          ci === catIdx
                            ? { ...c, itens: [...c.itens, createEmptyItem(tipoChecklist)] }
                            : c,
                        ),
                      )
                    }
                    className="self-start inline-flex items-center gap-gutter-xs rounded px-gutter-sm py-gutter-xs text-light-primary hover:bg-light-surface-container-low font-label text-label-md"
                  >
                    <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                      add_circle_outline
                    </span>
                    Adicionar Item
                  </button>
                </div>
              </div>
            ))}
          </section>
        </div>

        {/* Modal Footer */}
        <div className="px-gutter-lg py-gutter-md border-t border-light-outline-variant bg-light-surface-container-lowest flex items-center justify-end gap-gutter-sm">
          <button
            type="button"
            onClick={onClose}
            className="rounded px-gutter-md py-gutter-sm bg-light-surface-container-lowest text-light-on-surface border border-light-outline-variant hover:bg-light-surface-container-low font-label text-label-lg"
          >
            Cancelar
          </button>
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-gutter-xs rounded px-gutter-lg py-gutter-sm bg-light-primary text-light-on-primary hover:bg-light-primary-container disabled:opacity-60 font-label text-label-lg"
          >
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
              save
            </span>
            {saving ? 'Salvando...' : 'Salvar Modelo'}
          </button>
        </div>
      </form>
    </div>
  );
}

