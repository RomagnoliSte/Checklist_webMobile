import { useCallback, useEffect, useMemo, useState } from 'react';
import { Alert } from 'react-native';
import {
  ChecklistApiError,
  isChecklistEditavel,
  validarConclusaoChecklist,
  type ChecklistDetalhado,
  type FotoChecklist,
  type ItemComFotos,
  type ItemPendenteFoto,
  type ItemPendenteResposta,
  type NivelCombustivel,
  type TipoRespostaExecucao,
} from '@checklist/shared';
import { mobileApiClient } from '../services/api';
import { capturePhotoFromCamera, pickPhotoFromGallery } from '../services/media';
import type { ToastState } from '../components/ui/ToastBanner';

export type ExecutionTabKey = 'items' | 'required-photos' | 'free-photos';

/**
 * Hook de orquestração da execução do checklist no Mobile (SRP):
 * encapsula carregamento, mutações da API, validação de conclusão e captura/upload de fotos.
 */
export function useChecklistExecution(codChecklist: number) {
  const [checklist, setChecklist] = useState<ChecklistDetalhado | null>(null);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [activeTab, setActiveTab] = useState<ExecutionTabKey>('items');
  const [savingItemId, setSavingItemId] = useState<number | null>(null);
  const [uploadingItemId, setUploadingItemId] = useState<number | null>(null);
  const [uploadingFree, setUploadingFree] = useState(false);
  const [deletingPhotoId, setDeletingPhotoId] = useState<number | null>(null);
  const [mutatingStructure, setMutatingStructure] = useState(false);
  const [savingHeader, setSavingHeader] = useState(false);
  const [finishing, setFinishing] = useState(false);

  const [kmDraft, setKmDraft] = useState('');
  const [obsGeralDraft, setObsGeralDraft] = useState('');

  const [pendentesFoto, setPendentesFoto] = useState<ItemPendenteFoto[]>([]);
  const [pendentesResposta, setPendentesResposta] = useState<ItemPendenteResposta[]>([]);
  const [highlightedPendingIds, setHighlightedPendingIds] = useState<Set<number>>(new Set());
  const [toast, setToast] = useState<ToastState | null>(null);

  const showToast = useCallback((message: string, variant: 'success' | 'error' = 'success') => {
    setToast({ message, variant });
  }, []);

  const loadChecklist = useCallback(
    async (silent = false) => {
      if (!silent) {
        setLoading(true);
        setErrorMsg(null);
      }

      try {
        const data = await mobileApiClient.checklists.obter(codChecklist);
        setChecklist(data);
        setKmDraft(data.km_atual !== null ? data.km_atual.toLocaleString('pt-BR') : '');
        setObsGeralDraft(data.observacao ?? '');
        if (!silent) {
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
    [codChecklist],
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
    setSavingHeader(true);
    try {
      const updated = await mobileApiClient.checklists.atualizarCabecalho(
        checklist.cod_checklist,
        patch,
      );
      setChecklist(updated);
      showToast('Dados da vistoria salvos.');
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'Não foi possível atualizar os dados.',
        'error',
      );
    } finally {
      setSavingHeader(false);
    }
  };

  const handleRevokeClientLink = () => {
    if (!checklist || !editable) return;
    Alert.alert(
      'Revogar link do cliente?',
      'O link atual deixará de funcionar imediatamente e não poderá ser reutilizado.',
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Revogar',
          style: 'destructive',
          onPress: () => {
            void (async () => {
              setSavingHeader(true);
              try {
                await mobileApiClient.checklists.revogarLinkCliente(checklist.cod_checklist);
                await loadChecklist(true);
                showToast('Link do cliente revogado.');
              } catch (err) {
                showToast(
                  err instanceof Error ? err.message : 'Erro ao revogar link.',
                  'error',
                );
              } finally {
                setSavingHeader(false);
              }
            })();
          },
        },
      ],
    );
  };

  const handleCancelChecklist = () => {
    if (!checklist || !editable) return;
    Alert.alert(
      'Cancelar esta vistoria?',
      'Um checklist cancelado não poderá continuar sendo preenchido.',
      [
        { text: 'Voltar', style: 'cancel' },
        {
          text: 'Confirmar Cancelamento',
          style: 'destructive',
          onPress: () => {
            void (async () => {
              setSavingHeader(true);
              try {
                const canceled = await mobileApiClient.checklists.cancelar(
                  checklist.cod_checklist,
                );
                setChecklist(canceled);
                showToast('Checklist cancelado.');
              } catch (err) {
                showToast(
                  err instanceof Error ? err.message : 'Erro ao cancelar checklist.',
                  'error',
                );
              } finally {
                setSavingHeader(false);
              }
            })();
          },
        },
      ],
    );
  };

  const handleResponderItem = async (
    item: ItemComFotos,
    payload: { resposta?: string | null; observacao?: string | null },
  ) => {
    if (!checklist || !editable) return;
    setSavingItemId(item.cod_item_categoria);
    try {
      await mobileApiClient.checklists.responderItem(
        checklist.cod_checklist,
        item.cod_item_categoria,
        payload,
      );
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

  const handleAdicionarCategoria = async (titulo: string) => {
    if (!checklist || !editable) return;
    setMutatingStructure(true);
    try {
      await mobileApiClient.checklists.adicionarCategoria(checklist.cod_checklist, { titulo });
      await loadChecklist(true);
      showToast(`Categoria "${titulo}" adicionada.`);
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'Não foi possível adicionar a categoria.',
        'error',
      );
    } finally {
      setMutatingStructure(false);
    }
  };

  const handleRenomearCategoria = async (codCategoria: number, titulo: string) => {
    if (!checklist || !editable) return;
    setMutatingStructure(true);
    try {
      await mobileApiClient.checklists.atualizarCategoria(
        checklist.cod_checklist,
        codCategoria,
        { titulo },
      );
      await loadChecklist(true);
      showToast('Categoria renomeada.');
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'Não foi possível renomear a categoria.',
        'error',
      );
    } finally {
      setMutatingStructure(false);
    }
  };

  const handleExcluirCategoria = async (codCategoria: number) => {
    if (!checklist || !editable) return;
    setMutatingStructure(true);
    try {
      await mobileApiClient.checklists.excluirCategoria(checklist.cod_checklist, codCategoria);
      await loadChecklist(true);
      showToast('Categoria removida da vistoria.');
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'Não foi possível excluir a categoria.',
        'error',
      );
    } finally {
      setMutatingStructure(false);
    }
  };

  const handleAdicionarItem = async (
    codCategoria: number,
    payload: {
      descricao: string;
      tipo_resposta: TipoRespostaExecucao;
      foto_obrigatoria: 'S' | 'N';
    },
  ) => {
    if (!checklist || !editable) return;
    setMutatingStructure(true);
    try {
      await mobileApiClient.checklists.adicionarItem(
        checklist.cod_checklist,
        codCategoria,
        payload,
      );
      await loadChecklist(true);
      showToast('Item manual adicionado.');
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'Não foi possível adicionar o item.',
        'error',
      );
    } finally {
      setMutatingStructure(false);
    }
  };

  const handleExcluirItem = async (codItemCategoria: number) => {
    if (!checklist || !editable) return;
    setMutatingStructure(true);
    try {
      await mobileApiClient.checklists.excluirItem(checklist.cod_checklist, codItemCategoria);
      await loadChecklist(true);
      showToast('Item removido da vistoria.');
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'Não foi possível excluir o item.',
        'error',
      );
    } finally {
      setMutatingStructure(false);
    }
  };

  const handlePickAndUploadRequiredPhoto = async (
    item: ItemComFotos,
    source: 'camera' | 'gallery',
    replaceExisting: boolean,
  ) => {
    if (!checklist || !editable) return;
    setUploadingItemId(item.cod_item_categoria);
    try {
      const captured =
        source === 'camera' ? await capturePhotoFromCamera() : await pickPhotoFromGallery();
      if (!captured) return;

      if (replaceExisting && item.fotos.length > 0) {
        for (const oldPhoto of item.fotos) {
          await mobileApiClient.checklists.removerFoto(
            checklist.cod_checklist,
            oldPhoto.cod_foto_checklist,
          );
        }
      }

      await mobileApiClient.checklists.enviarFoto(checklist.cod_checklist, {
        file: {
          uri: captured.uri,
          name: captured.name,
          type: captured.type,
          bytes: captured.bytes,
        },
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
      console.error('[Mobile Required Photo Error]', err);
      showToast(
        err instanceof Error ? err.message : 'Erro ao capturar/enviar foto.',
        'error',
      );
    } finally {
      setUploadingItemId(null);
    }
  };

  const handleAddFreePhoto = async (source: 'camera' | 'gallery') => {
    if (!checklist || !editable) return;
    setUploadingFree(true);
    try {
      const captured =
        source === 'camera' ? await capturePhotoFromCamera() : await pickPhotoFromGallery();
      if (!captured) return;

      await mobileApiClient.checklists.enviarFoto(checklist.cod_checklist, {
        file: {
          uri: captured.uri,
          name: captured.name,
          type: captured.type,
          bytes: captured.bytes,
        },
        cod_item_categoria: null,
        descricao: '',
      });
      await loadChecklist(true);
      showToast('Foto de avaria/detalhe adicionada!');
    } catch (err) {
      console.error('[Mobile Free Photo Error]', err);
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
      await mobileApiClient.checklists.atualizarFoto(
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
      await mobileApiClient.checklists.removerFoto(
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
      const concluido = await mobileApiClient.checklists.concluir(checklist.cod_checklist);
      setChecklist(concluido);
      setHighlightedPendingIds(new Set());
      showToast('Checklist finalizado e concluído com sucesso!');
    } catch (err) {
      if (
        err instanceof ChecklistApiError &&
        (err.code === 'PENDENCIAS_CONCLUSAO' || err.code === 'FOTOS_OBRIGATORIAS_PENDENTES')
      ) {
        const details = err.details as
          | {
              itens_pendentes_foto?: ItemPendenteFoto[];
              itens_pendentes_resposta?: ItemPendenteResposta[];
            }
          | undefined;
        const fotosPend = details?.itens_pendentes_foto ?? [];
        const respPend = details?.itens_pendentes_resposta ?? [];
        if (fotosPend.length > 0 || respPend.length > 0) {
          setPendentesFoto(fotosPend);
          setPendentesResposta(respPend);
          setHighlightedPendingIds(new Set(fotosPend.map((p) => p.cod_item_categoria)));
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
    mutatingStructure,
    savingHeader,
    finishing,
    kmDraft,
    setKmDraft,
    obsGeralDraft,
    setObsGeralDraft,
    pendentesFoto,
    pendentesResposta,
    clearPendingModal,
    highlightedPendingIds,
    toast,
    dismissToast: () => setToast(null),
    handleSaveHeaderField,
    handleRevokeClientLink,
    handleCancelChecklist,
    handleResponderItem,
    handleAdicionarCategoria,
    handleRenomearCategoria,
    handleExcluirCategoria,
    handleAdicionarItem,
    handleExcluirItem,
    handlePickAndUploadRequiredPhoto,
    handleAddFreePhoto,
    handleUpdateFreePhotoDescription,
    handleDeleteFreePhoto,
    handleFinish,
  };
}

