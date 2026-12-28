# Módulo Checklist Veicular

Sistema completo de **Checklist Veicular** estruturado em **Monorepo (npm workspaces)** com backend REST API, aplicação Web responsiva (oficina, administração e link público do cliente final) e aplicativo Mobile nativo Android/iOS (Expo / React Native), compartilhando tipos, validações, cliente HTTP e Design Tokens.

- **Protótipo / Referência Visual (Figma):** [Checklist — Figma](https://www.figma.com/design/wCEtMv8Lr6MrRRP6vEMrdW/Checklist?node-id=0-1&t=9r3L9w6ILUkLCeQy-1) *(página utilizada: **Versão 02**)*

---

## 1. Arquitetura e Estrutura do Projeto

O projeto segue os princípios **SOLID** (serviços e rotas segmentados por subdomínio, interfaces de repositório segregadas em `contracts.ts` e injeção de dependências centralizada no *Composition Root* `apps/api/src/container.ts`).

```text
├── apps/
│   ├── api/                                  # @checklist/api — Backend REST API (Express 5 + TypeScript)
│   │   ├── database/migrations/              # Migrations SQL idempotentes para MySQL 8 (001 a 004)
│   │   ├── docs/API_CONTRACTS.md             # Documentação dos endpoints REST (/api/v1)
│   │   └── src/
│   │       ├── config/env.ts                 # Variáveis de ambiente e seleção de drivers
│   │       ├── container.ts                  # Composition Root (injeção de dependências)
│   │       ├── database/                     # Pool MySQL2 e executor de migrations
│   │       ├── middleware/                   # Validação de acesso ao módulo e tratamento de erros
│   │       ├── repositories/                 # Contratos segregados (contracts.ts) + adapters File/Memory e MySQL
│   │       ├── routes/                       # Routers modulares (public, vehicle, template, checklist, integration)
│   │       ├── services/                     # Serviços de domínio (execution, photo, public, import, retention, storage, token, image-validator)
│   │       └── workers/retention.worker.ts   # Rotina agendada (cron) de limpeza de checklists expirados
│   ├── web/                                  # @checklist/web — React 19 + Vite + TypeScript + Tailwind CSS
│   │   └── src/
│   │       ├── components/                   # Componentes de dashboard, execução, cadastro, link público e admin
│   │       ├── hooks/                        # Hooks de domínio (ex.: useChecklistExecution)
│   │       ├── pages/                        # Telas: Dashboard, Novo Checklist, Execução, Link Público, Admin Modelos e Admin Importação OS
│   │       └── services/                     # Cliente HTTP e compressão de imagens no navegador
│   └── mobile/                               # @checklist/mobile — Expo SDK 58 + React Native + NativeWind
│       └── src/
│           ├── components/                   # Componentes nativos alinhados ao Design System
│           ├── hooks/                        # Hooks de domínio (useChecklistExecution)
│           ├── screens/                      # Telas: Dashboard, Novo Checklist e Execução
│           └── services/                     # Cliente HTTP e captura/compressão de fotos (câmera/galeria)
├── packages/
│   └── shared/                               # @checklist/shared — Código compartilhado entre API, Web e Mobile
│       └── src/
│           ├── api/client.ts                 # Cliente HTTP tipado (createChecklistApiClient)
│           ├── business-rules/validation.ts  # Validações de conclusão, respostas por tipo, token e retenção
│           ├── schemas/checklist.schemas.ts  # Schemas Zod de entrada e saída
│           ├── tokens/                       # Design Tokens e Preset Tailwind/NativeWind
│           ├── types/database.ts             # Tipos e interfaces espelhando o banco de dados
│           └── utils/phone.ts                # Máscara e normalização de telefone BR
├── docker-compose.yml                        # Serviço MySQL 8.0 pronto para desenvolvimento local
└── package.json                              # Scripts globais do monorepo
```

---

## 2. Como Funciona o Sistema

### Fluxos Principais
1. **Isolamento por Empresa (`cod_cicom`)**: todas as operações autenticadas exigem o cabeçalho `x-cod-cicom` e isolam modelos, veículos, checklists e fotos por empresa.
2. **Gestão de Modelos (Web — `/admin/modelos`)**: cadastro de modelos de checklist por tipo de veículo (`CARRO`, `MOTO`, `CAMINHAO`, `UTILITARIO`, `OUTRO`) e modo (`COMPLETO` ou `APENAS_FOTOS`), com categorias ordenadas e itens nos formatos:
   - `CONFORME_NAO_CONFORME` (`OK`, `Atenção`, `Crítico`, `N/A`)
   - `SIM_NAO` (`Sim`, `Não`)
   - `FOTO` (foto obrigatória)
   - `TEXTO` (texto livre até 1.000 caracteres)
   - Alterar um modelo não afeta checklists já criados; modelos em uso não podem ser excluídos.
3. **Abertura de Checklist (Web e Mobile)**:
   - Busca rápida por placa (ou cadastro automático de cliente/veículo com máscara de telefone BR).
   - Escolha da finalidade imutável (`ENTRADA` ou `SAIDA`), quilometragem, nível de combustível em frações (`RESERVA`, `1/4`, `1/2`, `3/4`, `CHEIO`) e vínculo opcional com OS/Orçamento.
   - Ao criar, o sistema **clona** o modelo selecionado para as tabelas de execução (`checklist`, `categoria_checklist`, `item_categoria_checklist`), preservando o histórico.
4. **Execução da Vistoria (Web e Mobile)**:
   - Preenchimento de respostas com validação por tipo, observações por item e observação geral da vistoria.
   - Inclusão, renomeação e exclusão de **categorias e itens manuais** durante o preenchimento (identificados com `cod_modelo_categoria = NULL` / `cod_modelo_item = NULL`, incluindo itens informativos com `tipo_resposta = NULL`).
   - Captura/envio de **fotos obrigatórias** e **fotos livres/avarias** com compressão automática no navegador e no celular, e validação real de formato (`JPG`, `PNG`, `WEBP`) por *magic bytes* na API.
   - **Conclusão**: só é permitida quando todos os itens com tipo configurado possuem resposta válida e todas as fotos obrigatórias foram enviadas. Após `CONCLUIDO` ou `CANCELADO`, o checklist fica travado contra edições.
5. **Link Público do Cliente Final (Web — `/publico/fotos/:token`)**:
   - Fluxo sem login, exclusivo para modo `APENAS_FOTOS`, autenticado por token seguro (armazenado apenas como hash SHA-256 em `token_acesso_hash`, com prazo de expiração em `expira_acesso_em`).
   - O cliente envia as fotos obrigatórias e pode incluir até **5 fotos adicionais opcionais** + observação final.
   - A oficina pode gerar um novo link (invalidando o anterior) ou **revogar o link** a qualquer momento antes da expiração.
6. **Importação para OS / Orçamento e Retenção Automática (Web — `/admin/importacao`)**:
   - Checklists `CONCLUIDO` e sem vínculo podem ser importados para uma OS ou Orçamento (MECAUTO ou AUTOSERV), alterando a situação para `IMPORTADO` (travado definitivamente).
   - Uma rotina agendada (`retention.worker.ts`, padrão diário às `03:00`) remove automaticamente checklists **não concluídos e sem vínculo com OS/Orçamento** criados há mais de **10 dias**, apagando também os arquivos físicos de imagem no storage. Checklists concluídos ou vinculados a uma OS/Orçamento ficam protegidos.

---

## 3. Validação de Acesso ao Módulo e Pontos de Integração (Dados Simulados vs. Produção)

> **Importante:** Como ainda não uso conexão com a API nem com o cadastro externo de veículos/clientes em produção, **alguns dados hoje são simulados (seed local)** para permitir testar todos os cenários ponta a ponta.

### O que está simulado hoje (desenvolvimento)
1. **Licença do módulo por `cod_cicom`** (`moduleAccessMiddleware`):
   - A cada requisição autenticada, o middleware lê o header `x-cod-cicom` e consulta `LicenseRepository.obterLicencaModulo(codCicom)`.
   - Nos drivers locais (`DB_DRIVER=file` e `DB_DRIVER=memory`) e no seed MySQL (`002_seed_dev_data.sql` → tabela `licenca_modulo_checklist`), existem **3 empresas de teste pré-cadastradas**:

| `cod_cicom` | Nome de Teste | Módulo Ativo | Sistemas Ativos | Comportamento Esperado |
| :--- | :--- | :---: | :--- | :--- |
| `482` *(padrão)* | Oficina Automotiva & Funilaria | Sim | `AUTOSERV`, `MECAUTO` | Acesso completo (importação para ambos os sistemas) |
| `500` | Oficina MECAUTO Express | Sim | `MECAUTO` | Acesso completo (apenas MECAUTO habilitado) |
| `999` | Oficina Sem Módulo Checklist | **Não** | `MECAUTO` | Bloqueado com `HTTP 403` (`MODULO_INATIVO`) |

2. **Cadastro inicial de clientes/veículos e checklists de demonstração**:
   - O seed cria clientes, veículos (ex.: placas `FGH-5J89`, `ABC-1D23`, `BRA-2E19`, `DEF-4567`), 2 modelos padrão (`Vistoria Completa` e `Orçamento Rápido — Apenas Fotos`), checklists de exemplo em diferentes status e o link público de demonstração `demo-vw-polo`.
   - No modo `DB_DRIVER=mysql`, utiliza as tabelas auxiliares `cliente_checklist` e `veiculo_cliente_checklist` (criadas na migration `003`).

### Como integrar às APIs/serviços oficiais em produção (sem alterar regras ou telas)
Graças à segregação de interfaces (`apps/api/src/repositories/contracts.ts`) e ao Composition Root (`apps/api/src/container.ts`), basta substituir o adapter correspondente:

- **API oficial de validação de licença do módulo**:
  1. Crie um adapter (ex.: `apps/api/src/repositories/http-license.repository.ts`) implementando `LicenseRepository` (`obterLicencaModulo(codCicom)`), consultando o endpoint oficial da empresa (opcionalmente com cache curto em memória).
  2. Injete esse adapter no `createModuleAccessMiddleware(...)` e no `PublicChecklistService` dentro de `apps/api/src/container.ts`.
  - Nenhuma rota, serviço ou tela Web/Mobile precisa ser alterado.
- **Cadastro oficial de clientes e veículos**:
  - Implemente `VehicleRepository` (`buscarVeiculoPorPlaca`, `resolverOuCadastrarVeiculo`) apontando para o banco/API do ERP e conecte no `container.ts`.
- **Storage externo (AWS S3 / MinIO / Cloudflare R2)**:
  - Configure `STORAGE_DRIVER=s3`, `S3_ENDPOINT`, `S3_BUCKET`, `S3_PUBLIC_BASE_URL` e `S3_ACCESS_TOKEN` em `apps/api/.env`. O `container.ts` instancia automaticamente `S3CompatibleStorageService`.
- **Autenticação JWT**:
  - Os clientes Web e Mobile já suportam envio de `Authorization: Bearer <token>` via `getAuthToken` em `apps/web/src/services/api.ts` e `apps/mobile/src/services/api.ts`.

---

## 4. Como Clonar, Configurar e Executar

### Pré-requisitos
- **Node.js** `>= 20.0.0` e **npm** `>= 10`
- *(Opcional — Mobile)* App **Expo Go** instalado no Android ou iOS (mesma rede Wi-Fi do computador)
- *(Opcional — Banco MySQL)* **Docker Desktop** ou um servidor **MySQL 8.0** acessível

### Passo 1 — Clonar e instalar dependências

```bash
git clone <URL_DO_REPOSITORIO>
cd "CHECKLIST ATUALIZADO"
npm install
npm run build
```

> **Windows PowerShell:** se a política de execução bloquear `npm.ps1`, utilize `npm.cmd` no lugar de `npm` (ex.: `npm.cmd install`, `npm.cmd run build`).

---

### Passo 2 — Escolher o modo de persistência da API

#### Opção A — Modo Rápido sem MySQL *(padrão — `DB_DRIVER=file`)*
Não exige instalar banco de dados. A API salva automaticamente todo o estado em `apps/api/data/checklist-db.json` (com gravação atômica), mantendo **Web e App Mobile 100% sincronizados** entre reinícios.

```bash
node apps/api/dist/server.js
```
*(Para resetar para os dados iniciais de demonstração, basta apagar `apps/api/data/checklist-db.json` e reiniciar a API).*

#### Opção B — Persistência em MySQL 8 (`DB_DRIVER=mysql`)
1. Suba o MySQL via Docker (ou use seu servidor MySQL existente):
   ```bash
   docker compose up -d
   ```
2. Crie `apps/api/.env` a partir de `apps/api/.env.example` e ajuste as credenciais:
   ```env
   DB_DRIVER=mysql
   DB_HOST=127.0.0.1
   DB_PORT=3306
   DB_USER=root
   DB_PASSWORD=root
   DB_NAME=checklist_veicular
   ```
3. Aplique as migrations SQL (`001` a `004`, idempotentes):
   ```bash
   npm run db:migrate
   ```
4. Inicie a API:
   ```bash
   node apps/api/dist/server.js
   ```

Ao iniciar, a API escuta em `0.0.0.0:3333` e exibe no terminal o seu IP na rede local (ex.: `http://192.168.1.50:3333`).

---

### Passo 3 — Iniciar a Aplicação Web

Em um segundo terminal:

```bash
npm run dev:web
```

- Acesso local: `http://localhost:5173/`
- Acesso pelo celular na mesma rede Wi-Fi: `http://<IP_DA_MAQUINA>:5173/`
- Para testar o bloqueio de módulo inativo, crie `apps/web/.env` a partir de `apps/web/.env.example` e defina `VITE_COD_CICOM=999` (padrão: `482`).

---

### Passo 4 — Iniciar o App Mobile no Expo Go

1. Crie `apps/mobile/.env` copiando de `apps/mobile/.env.example` e informe o **IP da rede local** da máquina rodando a API e a Web (use o IP impresso no terminal da API):
   ```env
   EXPO_PUBLIC_API_BASE_URL=http://<IP_DA_MAQUINA>:3333
   EXPO_PUBLIC_WEB_BASE_URL=http://<IP_DA_MAQUINA>:5173
   EXPO_PUBLIC_COD_CICOM=482
   ```
2. Em um terceiro terminal, inicie o servidor Expo (no Windows com WSL instalado, defina `REACT_NATIVE_PACKAGER_HOSTNAME` para evitar que o Expo selecione o IP virtual do WSL):

   **PowerShell (Windows):**
   ```powershell
   $env:REACT_NATIVE_PACKAGER_HOSTNAME = '<IP_DA_MAQUINA>'
   cd apps/mobile
   npx.cmd expo start --lan --port 8081 --clear
   ```

   **Bash / macOS / Linux:**
   ```bash
   REACT_NATIVE_PACKAGER_HOSTNAME=<IP_DA_MAQUINA> npm run dev:mobile
   ```

3. No celular (conectado à mesma rede Wi-Fi), abra o **Expo Go** e escaneie o QR Code ou escolha **"Enter URL manually"** informando `exp://<IP_DA_MAQUINA>:8081`.
   - Tudo criado/alterado no App Mobile (inclusive fotos da câmera/galeria) fica imediatamente visível na Web e vice-versa.

---

## 5. URLs e Dados Prontos para Teste

| Recurso | URL / Valor |
| :--- | :--- |
| Health Check da API | `http://localhost:3333/health` |
| Dashboard Web (Oficina) | `http://localhost:5173/` |
| Novo Checklist (Web) | `http://localhost:5173/novo` |
| Admin — Modelos de Checklist | `http://localhost:5173/admin/modelos` |
| Admin — Importação OS & Retenção | `http://localhost:5173/admin/importacao` |
| Link Público Demo (Cliente Final) | `http://localhost:5173/publico/fotos/demo-vw-polo` |
| Placas pré-cadastradas para busca | `FGH-5J89`, `ABC-1D23`, `BRA-2E19`, `QWE-9R45`, `JKL-4M82`, `XYZ-7H10` |
| Empresas de teste (`cod_cicom`) | `482` (ativo), `500` (ativo só MECAUTO), `999` (inativo/bloqueado) |

---

## 6. Scripts Disponíveis

```bash
npm install                                             # Instala todas as dependências do monorepo
npm run build                                           # Compila @checklist/shared, @checklist/api e @checklist/web
npm run typecheck                                       # Valida TypeScript nos 4 workspaces
npm run db:migrate                                      # Executa migrations SQL (001–004) no MySQL
npm run dev:api                                         # API em modo watch (tsx)
npm run dev:web                                         # Web (Vite) com acesso na rede local (host: true)
npm run dev:mobile                                      # App Mobile (Expo)
npm run worker:retention --workspace=@checklist/api     # Execução avulsa da rotina de limpeza de 10 dias
```

Para detalhes de todos os endpoints REST, consulte [apps/api/docs/API_CONTRACTS.md](apps/api/docs/API_CONTRACTS.md).
