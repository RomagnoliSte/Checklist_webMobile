# Contratos de API REST — Módulo Checklist Veicular 

Base URL: `/api/v1`

## Headers Padrão (Rotas Autenticadas da Oficina)
- `Authorization: Bearer <jwt>`
- `x-cod-cicom: <int>` (Código CICOM identificador da empresa)

> **Controle de Acesso:** Todas as rotas autenticadas passam pelo middleware `moduleAccessMiddleware`. Se o `cod_cicom` não possuir o módulo Checklist ativo (AUTOSERV completo ou MECAUTO), a API retorna `403 Forbidden` com `code: "MODULO_INATIVO"`.

---

## 1. Acesso e Licenciamento

| Método | Endpoint | Descrição |
|---|---|---|
| `GET` | `/api/v1/acesso/modulo-checklist` | Retorna status de ativação do módulo e sistemas ativos (`MECAUTO` / `AUTOSERV`) para o `cod_cicom`. |

---

## 2. Modelos de Checklist (Templates)

| Método | Endpoint | Descrição |
|---|---|---|
| `GET` | `/api/v1/modelos` | Lista modelos cadastrados do `cod_cicom` com suas categorias e itens. |
| `GET` | `/api/v1/modelos/:codModelo` | Obtém um modelo completo por ID. |
| `POST` | `/api/v1/modelos` | Cria um novo modelo com categorias e itens. |
| `PUT` | `/api/v1/modelos/:codModelo` | Atualiza um modelo existente sem afetar checklists já criados. |
| `DELETE` | `/api/v1/modelos/:codModelo` | Exclui um modelo (bloqueado se houver checklists vinculados). |

---

## 3. Checklists — Oficina

| Método | Endpoint | Descrição |
|---|---|---|
| `GET` | `/api/v1/checklists` | Lista checklists paginados com busca (`q`), filtros (`situacao`, `finalidade`, `tipo_checklist`, `sem_vinculo_os`) e `dias_para_expiracao`. |
| `POST` | `/api/v1/checklists` | **Clona** o `modelo_checklist` para `checklist`, `categoria_checklist` e `item_categoria_checklist`. Exige `cod_cliente`, `cod_veiculo_cliente` e `finalidade` (`ENTRADA` ou `SAIDA`). `cod_os` é opcional. Se `tipo_checklist = 'APENAS_FOTOS'`, cria com `situacao = 'AGUARDANDO_CLIENTE'` e devolve `link_publico` com token único (armazenando apenas o hash SHA-256). |
| `GET` | `/api/v1/checklists/:codChecklist` | Retorna o checklist detalhado com categorias, itens, fotos vinculadas, fotos livres e progresso calculado. |
| `PATCH` | `/api/v1/checklists/:codChecklist` | Atualiza cabeçalho (`km_atual`, `nivel_combustivel`, `observacao`, `cod_profissional`). `finalidade` é imutável após criação. Bloqueado se `CONCLUIDO` / `IMPORTADO` / `CANCELADO`. |
| `POST` | `/api/v1/checklists/:codChecklist/categorias` | Adiciona uma categoria manual na execução (`cod_modelo_categoria = NULL`). |
| `PATCH` | `/api/v1/checklists/:codChecklist/categorias/:codCategoria` | Edita título ou ordem de uma categoria da execução. |
| `DELETE` | `/api/v1/checklists/:codChecklist/categorias/:codCategoria` | Exclui categoria da execução, seus itens e fotos vinculadas. |
| `POST` | `/api/v1/checklists/:codChecklist/categorias/:codCategoria/itens` | Adiciona um item manual em uma categoria da execução (`cod_modelo_item = NULL`, `tipo_resposta` opcional). |
| `PATCH` | `/api/v1/checklists/:codChecklist/itens/:codItem/config` | Edita configuração de um item da execução. |
| `DELETE` | `/api/v1/checklists/:codChecklist/itens/:codItem` | Exclui item da execução e fotos vinculadas. |
| `PATCH` | `/api/v1/checklists/:codChecklist/itens/:codItem` | Atualiza resposta (`OK`, `ATENCAO`, `CRITICO`, `NA`, `SIM`, `NAO` ou texto livre até 1.000 caracteres) e observação de um item. |
| `POST` | `/api/v1/checklists/:codChecklist/fotos` | Upload `multipart/form-data` (`foto`, `cod_item_categoria?`, `descricao?`). Valida formato real (`JPG`, `PNG`, `WEBP`) e tamanho (máx. 10MB). |
| `PATCH` | `/api/v1/checklists/:codChecklist/fotos/:codFoto` | Atualiza observação/descrição de uma foto. |
| `DELETE` | `/api/v1/checklists/:codChecklist/fotos/:codFoto` | Remove o registro em `foto_checklist` e o arquivo físico no storage. |
| `POST` | `/api/v1/checklists/:codChecklist/concluir` | Valida via `@checklist/shared` que todos os itens com tipo configurado possuem resposta válida e todas as fotos obrigatórias foram enviadas. Caso contrário retorna `422 Unprocessable Entity` (`PENDENCIAS_CONCLUSAO`). Se válido, altera `situacao` para `CONCLUIDO` e grava `data_conclusao`. |
| `POST` | `/api/v1/checklists/:codChecklist/cancelar` | Cancela um checklist em andamento e revoga eventual link público. |
| `POST` | `/api/v1/checklists/:codChecklist/link-cliente` | Gera/rotaciona token público (`token_acesso_hash` + `expira_acesso_em`), invalidando o anterior. |
| `DELETE` | `/api/v1/checklists/:codChecklist/link-cliente` | Revoga o link público ativo antes da expiração. |

---

## 4. Link Público — Cliente Final (`APENAS_FOTOS`)

> Rotas **sem login** (sem `Authorization` / `x-cod-cicom`). Autenticação exclusivamente via token opaco da URL validado contra `token_acesso_hash`.

| Método | Endpoint | Descrição |
|---|---|---|
| `GET` | `/api/v1/public/checklists/:token` | Retorna dados simplificados (`PublicChecklistView`): oficina, veículo/placa, lista de fotos obrigatórias, fotos extras (até 5) e status. Não expõe `km_atual` nem `nivel_combustivel`. |
| `POST` | `/api/v1/public/checklists/:token/fotos` | Envia foto vinculada a um `cod_item_categoria` ou foto extra (máximo 5). Bloqueado com `409 Conflict` se já concluído ou `410 Gone` se expirado/cancelado. |
| `PATCH` | `/api/v1/public/checklists/:token/fotos/:codFoto` | Atualiza legenda de foto extra antes da finalização. |
| `DELETE` | `/api/v1/public/checklists/:token/fotos/:codFoto` | Permite trocar/remover foto antes da finalização. |
| `POST` | `/api/v1/public/checklists/:token/finalizar` | Valida fotos obrigatórias, grava observação opcional do cliente, altera `situacao = 'CONCLUIDO'`, grava `data_conclusao` e trava novas edições via token. |

---

## 5. Integração de Importação — MECAUTO / AUTOSERV

| Método | Endpoint | Descrição |
|---|---|---|
| `GET` | `/api/v1/integracao/veiculos/:codVeiculoCliente/checklists-elegiveis` | Retorna checklists do `cod_veiculo_cliente` com `situacao = 'CONCLUIDO'` e sem vínculo (`cod_os IS NULL` ou `-1` e `cod_orcamento IS NULL` ou `-1`). |
| `POST` | `/api/v1/integracao/checklists/:codChecklist/importar` | Vincula `cod_os` ou `cod_orcamento` e altera `situacao` para `'IMPORTADO'`, travando definitivamente qualquer edição futura. |

---

## 6. Rotina de Retenção / Exclusão Automática

- Executada diariamente pelo worker `apps/api/src/workers/retention.worker.ts` (padrão `0 3 * * *`) e também exponível via endpoint administrativo interno `POST /api/v1/admin/jobs/retencao-limpeza`.
- Critério SQL equivalente:
```sql
SELECT cod_cicom, cod_checklist
FROM checklist
WHERE criado_em < DATE_SUB(NOW(), INTERVAL 10 DAY)
  AND situacao NOT IN ('CONCLUIDO', 'IMPORTADO')
  AND (cod_os IS NULL OR cod_os <= 0)
  AND (cod_orcamento IS NULL OR cod_orcamento <= 0);
```
- Para cada registro selecionado: busca todas as `foto_checklist`, remove cada arquivo físico do Storage (`StorageService.delete(chave)`) e exclui o checklist (cascade nas categorias, itens e fotos).
