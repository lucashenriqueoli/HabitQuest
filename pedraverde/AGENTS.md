# AGENTS.md — Pedraverde

Instruções para agentes que continuarem este projeto. Fica em `pedraverde/`.
Este arquivo descreve o estado mais recente; se `CONTEXTO.md` ou `README.md` disserem outra coisa,
vale este (o `README.md` está desatualizado). Na dúvida, o código manda.

## 1. Objetivos

**Do usuário:** aprender, ser desafiado, aprofundar conceitos e conhecer práticas atuais de produto e
tecnologia. Entregar funcionando não basta: ele precisa entender o que foi feito.

**Do produto:** app web responsivo, gamificado e com tema medieval, para hábitos e listas de tarefas.
Deve ajudar a criar hábitos, manter uma rotina previsível, organizar tarefas e melhorar sono, estudo,
exercício, água, alimentação e leitura.

## 2. Como trabalhar com o usuário

- Responder em português.
- Nível técnico básico, com boa lógica. Conhece C, HTML, CSS e o básico de GitHub. Está aprendendo
  TypeScript, React, Cloudflare Workers e SQL. Explicar conceitos novos, comparando com C quando ajudar.
- Consultar nas decisões de produto e avançar por módulos.
- Ele usa Windows. Dizer com clareza o que vai no **terminal** e o que vai em um **arquivo**, em passos curtos.
- Propor pequenos desafios sobre o código ajuda no aprendizado.
- Dizer sempre o que foi e o que não foi testado.
- Se você não puder editar o repositório: entregar um `.zip` só com arquivos novos e alterados, mais a
  lista do que apagar.

### Não sobrescrever
- `package.json` (raiz e pacotes) e `pnpm-lock.yaml`: mudar por comandos `pnpm`.
- `pnpm-workspace.yaml`: contém aprovações de build (`esbuild`, `workerd`).
- `apps/api/wrangler.jsonc`: contém o `database_id` real e o bloco `ratelimits`.
- `apps/api/.dev.vars`: segredos. Nunca commitar, exibir ou pedir no chat.
- Se o usuário pode ter alterado um arquivo, pedir o conteúdo atual antes de editar.
- Antes de implementar ou publicar, verificar o que a plataforma real exige (limites e APIs do runtime,
  schema remoto, documentação oficial). Teste local em SQLite não reproduz limites do Workers, e uma
  migration registrada pode divergir do schema real. Não presumir: conferir e, quando depender de
  produção, validar com consulta remota antes do deploy.

## 3. Stack

| Área | Tecnologia |
|---|---|
| Monorepo | pnpm 12 (`packageManager` em `pedraverde/package.json`), Turborepo |
| Front | React 19, Vite 8, TypeScript 7, CSS puro (Tailwind 4 é opcional e não usado) |
| Back | Cloudflare Workers, Wrangler 4, banco D1 (SQLite). Sem Node, Express ou Fastify |
| Login | Google OAuth 2.0 / OpenID Connect, sem bibliotecas |
| Testes | Vitest 5 |
| CI | GitHub Actions em `.github/workflows/ci.yml` (na raiz do repositório) |
| Qualidade (a configurar) | ESLint 10, oxlint (type-aware), knip, jscpd, dpdm, lint-staged |
| Testes de interface (planejado) | Testing Library, `@vitest/browser-playwright`, Playwright |

O TypeScript fica na versão atual dos `package.json` (decisão do usuário).
Fastify é alternativa só para produtos que precisem de Node.

## 4. Estrutura

```
.github/workflows/ci.yml   CI do GitHub Actions (na raiz do repositório)
pedraverde/
  apps/web/        React; public/ (_headers, theme.js); worker/index.ts (repassa /api)
    src/screens/   Login, ChooseUsername, Today, Tasks, Path, Profile, Settings
    src/components/ HabitForm, HabitRow, TaskForm, TaskRow, DeleteButton, XpBar, ProgressCalendar
    src/useApp.ts  todo o estado e as chamadas à API
  apps/api/        Worker: src/ (rotas e regras), migrations/, test/
  packages/shared/ tipos e regras de XP usados pelos dois lados
```

As telas de referência de design ficam em `design-references/`. O antigo `prototipo.html` e o
`CONTEXTO.md` não refletem mais o estado real; os textos das cenas do Caminho estão em `NODES` de
`apps/web/src/screens/Path.tsx`.

## 5. Comandos (em `pedraverde/`)

```
pnpm install
pnpm dev          # front em localhost:5173, API em localhost:8787
pnpm typecheck    # não cobre apps/api/test
pnpm test         # API + shared
pnpm build
```

Node 26.15.1 (versão local e da CI). Evitar Node 22 com `node:sqlite`: ele falha em `?1`/`?2`
(placeholders numerados usados pela API) com `column index out of range`.
No PowerShell, se scripts forem bloqueados, usar o Prompt de Comando.

Banco (em `apps/api`):
```
pnpm exec wrangler d1 migrations apply pedraverde-db --local
pnpm exec wrangler d1 migrations apply pedraverde-db --remote
```

Segredos: `GOOGLE_CLIENT_ID` e `GOOGLE_CLIENT_SECRET` (`wrangler secret put` em produção).
No `.dev.vars`, além deles, `APP_URL=http://localhost:5173`.

### CI (integração contínua)

A cada `push` e `pull_request`, o GitHub Actions roda `.github/workflows/ci.yml` em um Ubuntu
temporário, com `working-directory: pedraverde`:
1. baixa o código (`actions/checkout@v7`);
2. configura pnpm (`pnpm/action-setup@v6`, versão lida de `pedraverde/package.json`) e Node 26.15.1
   (`actions/setup-node@v7`) com cache do pnpm;
3. instala com `pnpm install --frozen-lockfile`;
4. roda `pnpm typecheck`, `pnpm test` e `pnpm build`.

O workflow só lê o repositório (`permissions: contents: read`) e não publica nada. Se qualquer etapa
falhar, o push/PR fica marcado como vermelho. Não há branch protection configurada no GitHub; isso é
feito no painel do repositório.

## 6. Arquitetura e deploy

- Dois Workers: **`habitquest`** (site) e **`pedraverde-api`** (API, sem URL pública). O site repassa
  `/api/*` por service binding. A API continua acessível através do site.
- Publicar nesta ordem: migrations remotas (quando houver) → API (`pnpm exec wrangler deploy` em
  `apps/api`) → commit e push (a Cloudflare publica o site).
- Sempre que a API mudar (mesmo sem migration), publicar a API antes do site, para o front não
  chamar rotas que ainda não existem em produção.
- Antes de publicar, conferir novamente os limites reais do runtime e, se houver migration,
  inspecionar o schema remoto em vez de assumir que ele bate com o arquivo local.
- O projeto é uma subpasta do repositório. Build na Cloudflare: raiz `/pedraverde`; build
  `pnpm install && pnpm --filter @pedraverde/web build`; deploy
  `pnpm --filter @pedraverde/web exec wrangler deploy` (conferir no painel).
- O app do Google está em modo de teste: só os usuários de teste cadastrados devem entrar.
- Excluir conta Google exige `auth_time` recente (até 5 minutos) no ID token e falha fechado se
  ausente ou antigo. Isso depende do recurso de Session age claims / `auth_time` no Google Auth
  Platform; em modo de teste o campo pode não vir, e nesse caso a exclusão Google é recusada com
  segurança. O retorno usa o mesmo `/api/auth/callback`, diferenciado pelo cookie
  `account_delete_state`.

### API
| Rota | Função |
|---|---|
| `GET /api/health` | verificação |
| `GET /api/auth/login`, `GET /api/auth/callback`, `POST /api/auth/logout` | sessão Google e saída |
| `POST /api/auth/register`, `POST /api/auth/login`, `POST /api/auth/recover`, `POST /api/auth/guest` | conta local, recuperação e convidado |
| `POST /api/security/recovery-codes` | gerar novos códigos de recuperação (senha atual) |
| `POST /api/account/sessions/revoke` | encerrar outras sessões, mantendo a atual |
| `POST /api/account/delete`, `POST /api/account/delete/google` | excluir conta com reautenticação |
| `GET /api/state` | retrato completo do app |
| `GET /api/progress?from=&to=` | progresso diário de hábitos (calculado no servidor) |
| `POST /api/habits`, `PUT`/`DELETE /api/habits/:id`, `PUT /api/habits/:id/today` | criar, editar, arquivar e marcar hábitos |
| `POST /api/lists`, `PUT`/`DELETE /api/lists/:id`, `POST /api/lists/:id/tasks` | criar, renomear, arquivar listas e criar tarefas |
| `PUT`/`DELETE /api/tasks/:id`, `PUT /api/tasks/:id/done` | editar, arquivar e concluir tarefas |
| `PUT /api/profile/username`, `GET`/`PUT`/`DELETE /api/profile/avatar` | perfil |

As alterações devolvem o `AppState` completo (exceto logout, sessões, exclusão e `GET /api/progress`).

### Banco
`users`, `avatars`, `sessions`, `local_credentials`, `guest_devices`, `recovery_code_entries`,
`habits`, `habit_schedules`, `habit_logs`, `task_lists`, `tasks`.
Mudanças de estrutura sempre em **nova migration** com o próximo número sequencial (última: `0007`);
não editar as antigas.
A tabela `recovery_codes` da migration `0006` pode existir em produção com schema divergente e
não é usada pelo Worker; os códigos ficam em `recovery_code_entries` (`0007`).

## 7. Regras de negócio

- XP: fácil 5, médio 15, difícil 35, muito difícil 50 (só tarefas).
- XP só na **primeira** conclusão: por dia para hábitos, uma única vez para tarefas. Desmarcar não retira.
- Excluir apenas arquiva; o XP e o histórico ficam.
- XP para sair do nível `n`: `round(100 * 1.15^(n-1))`. Nível é calculado, não armazenado.
- "Hoje" e XP são decididos no servidor. Fuso fixo `America/Sao_Paulo` (por usuário: pendente).
- Sem marcação retroativa.
- Hábito: nome, descrição, dificuldade, cor e dias da semana (padrão: todos). Sem contador nem meta
  semanal. Editar os dias cria nova linha em `habit_schedules` para preservar o histórico; hábitos
  ativos não podem repetir nome (comparação sem caixa, espaços externos e forma unicode).
- Tarefa: fica em uma lista nomeada; nome, descrição, dificuldade e dia limite opcional. Atrasada só avisa.
  Editar a tarefa altera apenas nome, descrição, dificuldade e prazo; `done` e o XP já ganho ficam intactos.
- Lista de tarefas: nome de 1 a 50 caracteres; pode ser criada, renomeada e arquivada (não apaga dados).
- Aba Tarefas em dois níveis: mostra só os cartões das listas nomeadas (com resumo e progresso); ao
  clicar em uma lista, abre a tela daquela lista com suas tarefas, edição do nome da lista e ações.
- Progresso: `GET /api/progress` calcula no servidor usando a agenda válida em cada data. No Perfil há
  o gráfico dos últimos 7 dias e o calendário de dias completos por mês.
- Caminho: mapa SVG com 8 paradas (aldeia, Bram, rato, ponte, slime, anciã Mira, orla, primeiro goblin).
  Cada nível destrava uma parada; tocar nas já alcançadas abre a cena. Combate é só narrativa.
- Username único (sem diferenciar maiúsculas), 3 a 20 letras sem acento, números ou `_`.
- Contas locais: 10 códigos de recuperação de uso único (guardar só hash), rotação em Ajustes com
  senha atual, recuperação redefine a senha e revoga todas as sessões antigas. Contas Google/convidadas
  usam OAuth/Google ou o cookie do aparelho, respectivamente.
- Encerrar outras sessões mantém a sessão atual e só apaga sessões da própria conta.
- Excluir conta exige confirmação `APAGAR` + reautenticação (senha local, Google com `auth_time`
  recente, ou confirmação do convidado), apaga todos os dados da conta em uma transação e revoga todas
  as sessões. Exportação de dados está fora do escopo.
- Foto: recortada e reduzida a 256 px no navegador, JPEG guardado no D1.
- Tema claro/escuro: por aparelho (`localStorage`); sem escolha, segue o sistema.
- Exclusão em dois toques, sem diálogos do navegador.
- Abas atuais: Hoje, Tarefas, Caminho, Perfil e Ajustes (5). A barra de XP aparece só em Hoje e Tarefas;
  o Perfil tem a sua própria. No celular, a navegação fica fixa embaixo.

## 8. Segurança (não regredir)

- Toda consulta a dados filtra pelo dono; recurso alheio responde 404.
- Validar toda entrada no servidor, mesmo que o formulário já valide.
- SQL sempre com parâmetros (`bind`), nunca concatenando dados.
- Sessão: cookie HttpOnly, SameSite=Lax, 30 dias; no banco só o hash do token.
- Senhas: PBKDF2-SHA-256 com salt; Cloudflare Workers rejeita acima de 100.000 iterações (não subir
  esse valor sem confirmar o limite real do runtime).
- Alterações exigem `Origin` igual ao do app (CSRF).
- Tetos por conta em `limits.ts` (200 hábitos, 100 listas, 2000 tarefas, contando excluídos).
- Limite por IP: `LOGIN_LIMIT` (10/min, namespace 1001) e `API_LIMIT` (120/min, namespace 1002).
- CSP em `apps/web/public/_headers`: sem script inline; de fora, só Google Fonts. Ao usar um recurso
  externo novo, atualizar o CSP. Ele não vale no `pnpm dev`.
- O aviso de CSP sobre o beacon do Cloudflare Insights é externo e não deve ser resolvido afrouxando a CSP.

## 9. Padrões de teste

- Testes em `apps/api/test` e `packages/shared/src/*.test.ts`. Atualmente: 57 testes na API e 3 em shared.
- `helpers.ts` roda o Worker real com SQLite em memória (`node:sqlite`) no lugar do D1, aplicando as
  migrations, com Google falso e limitadores falsos. Cada `createApp()` começa vazio.
- Nomes dos testes em português, descrevendo o comportamento.
- Toda rota nova precisa de teste de: acesso por outra conta, sem sessão e entrada inválida.
- Toda regra de XP ou data precisa de teste nas bordas. Usar relógio falso para datas.
- Ao corrigir um bug, escrever antes o teste que falha.
- Se a API passar a usar outro método do D1, atualizar o banco falso.
- A CI roda `typecheck`, testes e build a cada push/PR; manter tudo verde.

## 10. Padrões de código

- TypeScript estrito (`strict`, `noUncheckedIndexedAccess`).
- Tipos compartilhados em `packages/shared`.
- Componentes pequenos; telas em `screens/`, peças reutilizáveis em `components/`.
- Textos da interface em português; identificadores em inglês; comentários em português explicando o porquê.
- Evitar dependências sem necessidade.
- Acessibilidade: rótulos nos campos, `aria-label` em botões só com ícone.

## 11. Estado atual (atualizar a cada entrega)

**Publicado e confirmado pelo usuário:** base de hábitos no D1; Módulo 1 (username) publicado no
commit `83357e4`; Módulo 2 (códigos de recuperação e limite por username) corrigido com a migration
`0007` e PBKDF2 em 100.000, confirmado em produção no commit `a3c6928`.

**Commitado, falta confirmar em produção:** Módulo 3 (encerrar outras sessões e excluir conta com
reautenticação; commit `6c20521`) e correção da barra de navegação no celular (commit `9f5c7f1`).
Testar em produção exclusão/sessões, inclusive o retorno do Google, e confirmar o requisito externo
de `auth_time`/Session age claims no Google Auth Platform.

**Já existente no código (commits anteriores):** edição de hábitos e tarefas, Caminho, gráfico de
progresso dos últimos 7 dias e calendário de dias completos no Perfil.

**Commitado em `f2a7d55`, falta deploy/confirmar em produção:** edição do nome das listas
(`PUT /api/lists/:id`, tela de lista com renomear/arquivar e edição de tarefas), novo layout da aba
Tarefas em dois níveis (cartões de listas → tarefas da lista) e a CI do GitHub Actions
(`.github/workflows/ci.yml`). Sem migration nova. Para publicar: deploy da API primeiro (rota nova
`PUT /api/lists/:id`), depois push do site.

**CI:** a primeira execução falhou porque o runner usava Node 22.19, cujo `node:sqlite` rejeita
placeholders numerados (`?1`, `?2`) com `column index out of range`. Corrigido localmente (ainda sem
commit) para Node 26.15.1, igual ao ambiente local, e actions atualizadas para `checkout@v7`,
`setup-node@v7` e `pnpm/action-setup@v6` (sem o aviso de Node 20). Validação local com Node 26.15.1:
`pnpm typecheck`, `pnpm test` (57 API + 3 shared), `pnpm build` e `git diff --check` passando. Não
testado em navegador real nem em produção.

Se a API responder 500 em tudo, conferir se o bloco `ratelimits` foi colado no `wrangler.jsonc` dela.

## 12. Próximos passos sugeridos

1. Testar localmente a nova aba Tarefas (criar/renomear/excluir lista, criar/editar/concluir/excluir
   tarefa) e publicar o incremento atual: deploy da API → commit/push do site. Sem migration.
2. Confirmar o Módulo 3 e a correção mobile em produção (exclusão local/Google/convidado e sessões).
3. Antes de abrir ao público: política de privacidade, confirmar `auth_time` no Google em produção e
   treinar restauração do banco D1.
4. Depois: fuso horário por usuário, conquistas, sons (não decidido), PWA, aba própria de Progresso
   (hoje está no Perfil), ferramentas de qualidade (ESLint/oxlint/knip etc.) e testes de interface.
5. Opcional: configurar branch protection no GitHub exigindo a CI verde antes do merge.

### Caminho (implementado)
Mapa em SVG com trilha vista de cima; cada nível destrava uma parada e tocar nas alcançadas abre a cena.
Paradas em `NODES` de `apps/web/src/screens/Path.tsx`: aldeia de Pedraverde, Bram o ferreiro, rato do
celeiro, ponte do rio, slime da clareira, anciã Mira, orla da floresta e primeiro goblin.
Combate é só narrativa, sem lógica de batalha.
O protótipo antigo previa 6 abas; hoje o app tem 5 (Hoje, Tarefas, Caminho, Perfil, Ajustes).
