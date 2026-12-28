import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ChecklistApiError,
  isChecklistEditavel,
  validarConclusaoChecklist,
  type ChecklistDetalhado,
  type CriarItemExecucaoInput,
  type FotoChecklist,
  type ItemComFotos,
  type ItemPendenteFoto,
  type ItemPendenteResposta,
  type NivelCombustivel,
} from '@checklist/shared';
import { apiClient } from '../services/api';
import { compressChecklistPhotoWeb } from '../services/image-compression';
import type { ToastState } from '../components/ui/ToastBanner';

export type ExecutionTabKey = 'items' | 'required-photos' | 'free-photos';

/**
 * Hook de orquestração da execução do checklist na Web (SRP):
 * encapsula carregamento, mutações da API, validação de conclusão e upload de mídias,
 * mantendo ExecucaoChecklistPage focada exclusivamente na renderização da interface.
 */
export function useChecklistExecution(checklistId: number) {
  const [checklist, setChecklist] = useState<ChecklistDetalhado | null>(null);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [activeTab, setActiveTab] = useState<ExecutionTabKey>('items');
  const [savingItemId, setSavingItemId] = useState<number | null>(null);
  const [uploadingItemId, setUploadingItemId] = useState<number | null>(null);
  const [uploadingFree, setUploadingFree] = useState(false);
  const [deletingPhotoId, setDeletingPhotoId] = useState<number | null>(null);
  const [finishing, setFinishing] = useState(false);

  const [kmDraft, setKmDraft] = useState('');
  const [obsGeralDraft, setObsGeralDraft] = useState('');

  const [pendentesFoto, setPendentesFoto] = useState<ItemPendenteFoto[]>([]);
  const [pendentesResposta, setPendentesResposta] = useState<ItemPendenteResposta[]>([]);
  const [highlightedPendingIds, setHighlightedPendingIds] = useState<Set<number>>(new Set());
  const [highlightedAnswerIds, setHighlightedAnswerIds] = useState<Set<number>>(new Set());
  const [toast, setToast] = useState<ToastState | null>(null);

  const showToast = useCallback((message: string, variant: 'success' | 'error' = 'success') => {
    setToast({ message, variant });
  }, []);

  const loadChecklist = useCallback(
    async (silent = false) => {
      if (!Number.isInteger(checklistId) || checklistId <= 0) {
        setErrorMsg('Código de checklist inválido.');
        setLoading(false);
        return;
      }

      if (!silent) {
        setLoading(true);
        setErrorMsg(null);
      }

      try {
        const data = await apiClient.checklists.obter(checklistId);
        setChecklist(data);
        if (!silent) {
          setKmDraft(data.km_atual != null ? data.km_atual.toLocaleString('pt-BR') : '');
          setObsGeralDraft(data.observacao ?? '');
          const hasTextItems = data.categorias.some((c) =>
            c.itens.some((i) => i.tipo_resposta !== 'FOTO'),
          );
          if (!hasTextItems) {
            setActiveTab('required-photos');
          }
        }
      } catch (err) {
        setErrorMsg(
          err instanceof Error ? err.message : 'Não foi possível carregar o checklist.',
        );
      } finally {
        if (!silent) setLoading(false);
      }
    },
    [checklistId],
  );

  useEffect(() => {
    void loadChecklist(false);
  }, [loadChecklist]);

  const editable = useMemo(
    () => (checklist ? isChecklistEditavel(checklist.situacao) : false),
    [checklist],
  );

  const handleSaveHeaderField = async (patch: {
    km_atual?: number | null;
    nivel_combustivel?: NivelCombustivel | null;
    observacao?: string | null;
  }) => {
    if (!checklist || !editable) return;
    try {
      const updated = await apiClient.checklists.atualizarCabecalho(
        checklist.cod_checklist,
        patch,
      );
      setChecklist(updated);
      showToast('Dados da vistoria atualizados.');
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'Erro ao atualizar dados da vistoria.',
        'error',
      );
    }
  };

  const handleRevokeLink = async () => {
    if (!checklist) return;
    const confirmed = window.confirm(
      'Deseja revogar o link público enviado ao cliente? O link atual deixará de funcionar imediatamente.',
    );
    if (!confirmed) return;
    try {
      await apiClient.checklists.revogarLinkCliente(checklist.cod_checklist);
      await loadChecklist(true);
      showToast('Link público revogado com sucesso.');
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'Não foi possível revogar o link.',
        'error',
      );
    }
  };

  const handleCancelChecklist = async () => {
    if (!checklist || !editable) return;
    const confirmed = window.confirm(
      'Deseja cancelar este checklist? Após cancelado ele não poderá mais ser preenchido.',
    );
    if (!confirmed) return;
    try {
      const cancelado = await apiClient.checklists.cancelar(checklist.cod_checklist);
      setChecklist(cancelado);
      showToast('Checklist cancelado.');
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'Não foi possível cancelar o checklist.',
        'error',
      );
    }
  };

  const handleResponderItem = async (
    item: ItemComFotos,
    payload: { resposta?: string | null; observacao?: string | null },
  ) => {
    if (!checklist || !editable) return;
    setSavingItemId(item.cod_item_categoria);
    try {
      await apiClient.checklists.responderItem(
        checklist.cod_checklist,
        item.cod_item_categoria,
        payload,
      );
      setHighlightedAnswerIds((prev) => {
        if (!prev.has(item.cod_item_categoria)) return prev;
        const next = new Set(prev);
        next.delete(item.cod_item_categoria);
        return next;
      });
      await loadChecklist(true);
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'Erro ao salvar resposta do item.',
        'error',
      );
    } finally {
      setSavingItemId(null);
    }
  };

  const handleAddCategory = async (titulo: string) => {
    if (!checklist || !editable) return;
    try {
      await apiClient.checklists.adicionarCategoria(checklist.cod_checklist, { titulo });
      await loadChecklist(true);
      showToast(`Categoria "${titulo}" adicionada à vistoria.`);
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'Erro ao adicionar categoria.',
        'error',
      );
    }
  };

  const handleRenameCategory = async (codCategoria: number, titulo: string) => {
    if (!checklist || !editable) return;
    try {
      await apiClient.checklists.atualizarCategoria(checklist.cod_checklist, codCategoria, {
        titulo,
      });
      await loadChecklist(true);
      showToast('Categoria atualizada.');
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'Erro ao renomear categoria.',
        'error',
      );
    }
  };

  const handleDeleteCategory = async (codCategoria: number, titulo: string) => {
    if (!checklist || !editable) return;
    const confirmed = window.confirm(
      `Excluir a categoria "${titulo}"? Todos os itens e fotos vinculados a ela serão removidos desta execução. O modelo original permanece intacto.`,
    );
    if (!confirmed) return;
    try {
      await apiClient.checklists.excluirCategoria(checklist.cod_checklist, codCategoria);
      await loadChecklist(true);
      showToast(`Categoria "${titulo}" excluída.`);
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'Erro ao excluir categoria.',
        'error',
      );
    }
  };

  const handleAddItem = async (codCategoria: number, payload: CriarItemExecucaoInput) => {
    if (!checklist || !editable) return;
    try {
      await apiClient.checklists.adicionarItem(checklist.cod_checklist, codCategoria, payload);
      await loadChecklist(true);
      showToast('Item adicionado à vistoria.');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Erro ao adicionar item.', 'error');
    }
  };

  const handleDeleteItem = async (item: ItemComFotos) => {
    if (!checklist || !editable) return;
    const confirmed = window.confirm(
      `Excluir o item "${item.descricao}" desta execução? Fotos vinculadas a este item também serão removidas.`,
    );
    if (!confirmed) return;
    try {
      await apiClient.checklists.excluirItem(checklist.cod_checklist, item.cod_item_categoria);
      await loadChecklist(true);
      showToast('Item excluído.');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Erro ao excluir item.', 'error');
    }
  };

  const handleUploadRequiredPhoto = async (
    item: ItemComFotos,
    rawFile: File,
    replaceExisting: boolean,
  ) => {
    if (!checklist || !editable) return;
    setUploadingItemId(item.cod_item_categoria);
    try {
      const compressed = await compressChecklistPhotoWeb(rawFile);

      if (replaceExisting && item.fotos.length > 0) {
        for (const oldPhoto of item.fotos) {
          await apiClient.checklists.removerFoto(
            checklist.cod_checklist,
            oldPhoto.cod_foto_checklist,
          );
        }
      }

      await apiClient.checklists.enviarFoto(checklist.cod_checklist, {
        file: compressed,
        fileName: compressed.name || `item-${item.cod_item_categoria}.jpg`,
        cod_item_categoria: item.cod_item_categoria,
        descricao: item.descricao,
      });

      setHighlightedPendingIds((prev) => {
        if (!prev.has(item.cod_item_categoria)) return prev;
        const next = new Set(prev);
        next.delete(item.cod_item_categoria);
        return next;
      });

      await loadChecklist(true);
      showToast(`Foto "${item.descricao}" enviada com sucesso!`);
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'Erro ao comprimir/enviar foto.',
        'error',
      );
    } finally {
      setUploadingItemId(null);
    }
  };

  const handleAddFreePhoto = async (rawFile: File) => {
    if (!checklist || !editable) return;
    setUploadingFree(true);
    try {
      const compressed = await compressChecklistPhotoWeb(rawFile);
      await apiClient.checklists.enviarFoto(checklist.cod_checklist, {
        file: compressed,
        fileName: compressed.name || `avaria-${Date.now()}.jpg`,
        cod_item_categoria: null,
        descricao: '',
      });
      await loadChecklist(true);
      showToast('Foto de avaria/detalhe adicionada!');
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'Erro ao enviar foto de avaria.',
        'error',
      );
    } finally {
      setUploadingFree(false);
    }
  };

  const handleUpdateFreePhotoDescription = async (foto: FotoChecklist, descricao: string) => {
    if (!checklist || !editable) return;
    try {
      await apiClient.checklists.atualizarFoto(
        checklist.cod_checklist,
        foto.cod_foto_checklist,
        { descricao: descricao || null },
      );
      await loadChecklist(true);
      showToast('Observação da avaria salva.');
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'Não foi possível salvar a observação.',
        'error',
      );
    }
  };

  const handleDeleteFreePhoto = async (foto: FotoChecklist) => {
    if (!checklist || !editable) return;
    setDeletingPhotoId(foto.cod_foto_checklist);
    try {
      await apiClient.checklists.removerFoto(
        checklist.cod_checklist,
        foto.cod_foto_checklist,
      );
      await loadChecklist(true);
      showToast('Foto de avaria removida.');
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'Não foi possível remover a foto.',
        'error',
      );
    } finally {
      setDeletingPhotoId(null);
    }
  };

  const handleFinish = async () => {
    if (!checklist || !editable) return;

    const validacao = validarConclusaoChecklist(checklist, checklist.categorias);
    if (!validacao.podeConcluir) {
      if (
        validacao.itensPendentesFoto.length > 0 ||
        validacao.itensPendentesResposta.length > 0
      ) {
        setPendentesFoto(validacao.itensPendentesFoto);
        setPendentesResposta(validacao.itensPendentesResposta);
        setHighlightedPendingIds(
          new Set(validacao.itensPendentesFoto.map((p) => p.cod_item_categoria)),
        );
        setHighlightedAnswerIds(
          new Set(validacao.itensPendentesResposta.map((p) => p.cod_item_categoria)),
        );
      } else {
        showToast(
          validacao.motivosBloqueio[0] ?? 'Não foi possível finalizar o checklist.',
          'error',
        );
      }
      return;
    }

    setFinishing(true);
    try {
      const concluido = await apiClient.checklists.concluir(checklist.cod_checklist);
      setChecklist(concluido);
      setHighlightedPendingIds(new Set());
      setHighlightedAnswerIds(new Set());
      showToast('Checklist finalizado e concluído com sucesso!');
    } catch (err) {
      if (err instanceof ChecklistApiError && err.code === 'PENDENCIAS_CONCLUSAO') {
        const details = err.details as
          | {
              itens_pendentes_foto?: ItemPendenteFoto[];
              itens_pendentes_resposta?: ItemPendenteResposta[];
            }
          | undefined;
        const pFoto = details?.itens_pendentes_foto ?? [];
        const pResp = details?.itens_pendentes_resposta ?? [];
        if (pFoto.length > 0 || pResp.length > 0) {
          setPendentesFoto(pFoto);
          setPendentesResposta(pResp);
          setHighlightedPendingIds(new Set(pFoto.map((p) => p.cod_item_categoria)));
          setHighlightedAnswerIds(new Set(pResp.map((p) => p.cod_item_categoria)));
          return;
        }
      }
      showToast(
        err instanceof Error ? err.message : 'Erro ao finalizar checklist.',
        'error',
      );
    } finally {
      setFinishing(false);
    }
  };

  const clearPendingModal = () => {
    setPendentesFoto([]);
    setPendentesResposta([]);
  };

  return {
    checklist,
    loading,
    errorMsg,
    editable,
    activeTab,
    setActiveTab,
    savingItemId,
    uploadingItemId,
    uploadingFree,
    deletingPhotoId,
    finishing,
    kmDraft,
    setKmDraft,
    obsGeralDraft,
    setObsGeralDraft,
    pendentesFoto,
    pendentesResposta,
    clearPendingModal,
    highlightedPendingIds,
    highlightedAnswerIds,
    toast,
    dismissToast: () => setToast(null),
    handleSaveHeaderField,
    handleRevokeLink,
    handleCancelChecklist,
    handleResponderItem,
    handleAddCategory,
    handleRenameCategory,
    handleDeleteCategory,
    handleAddItem,
    handleDeleteItem,
    handleUploadRequiredPhoto,
    handleAddFreePhoto,
    handleUpdateFreePhotoDescription,
    handleDeleteFreePhoto,
    handleFinish,
  };
}

