# Contexto do projeto Pedraverde

Leia este arquivo primeiro. Ele resume o produto, as decisões já tomadas, o estado do código
e o jeito de trabalhar. O arquivo `prototipo.html` (na raiz) é um protótipo clicável com todas as telas
e regras; abra-o no navegador para ver o comportamento esperado.

## 1. Sobre a pessoa e o jeito de trabalhar

- Objetivo do projeto: aprender, ser desafiado e aprofundar conceitos de produto e tecnologia nas
  práticas mais atuais do mercado. Explique os conceitos novos (ex.: comparando com C, que a pessoa conhece).
- Nível técnico: básico, com boa lógica. Sabe C, HTML e CSS e o básico de GitHub. Está aprendendo
  JavaScript/TypeScript, React, Cloudflare Workers e SQL.
- Prazo: 6 dias no total, com um marco de entrega por dia. O dia 1 foi pouco aproveitado, então o
  plano foi compactado (ver seção 7).
- Decide por módulos, não tudo de uma vez. Prefere ser consultada nas decisões de produto.
- Quem escreve o código não consegue rodar nem instalar nada. A pessoa roda os comandos no próprio
  computador (Windows) e traz as mensagens de erro de volta. O código entregue é **sempre não testado**.
- Fluxo de entrega: o assistente entrega um `.zip` só com arquivos novos e alterados, mais a lista de
  arquivos a apagar. A pessoa copia por cima da pasta do projeto, confere com `git diff`, roda
  `pnpm typecheck` e `pnpm dev`, faz commit e push. A Cloudflare publica sozinha.
- **Não sobrescrever** arquivos que a pessoa edita à mão: `package.json` da raiz (campo
  `packageManager`), `pnpm-workspace.yaml` (aprovações de build) e `pnpm-lock.yaml`. Quando uma mudança
  exigir mexer neles, descrever o que acrescentar em vez de entregar o arquivo inteiro.
- Se a pessoa alterou arquivos por conta própria, pedir o conteúdo atual antes de editar.

## 2. O produto

App web responsivo de monitoramento de hábitos e listas de tarefas, gamificado, com tema medieval.
Dados com conta de usuário e backend.

Resultados que o app deve ajudar a alcançar: criar hábitos novos, manter rotina previsível, organizar
tarefas, melhorar sono, estudo, exercício, água, alimentação e leitura.

### Hábitos

- Campos: nome, descrição, dificuldade (fácil, médio, difícil), cor de fundo (escolhida pela pessoa) e
  dias da semana em que se repete (por padrão, todos).
- Sem contador (ex.: "escovar os dentes 3x" é **um** hábito, marcado uma vez por dia).
- Sem meta semanal e sem meta de "no máximo".
- Hábitos de duração: a pessoa cronometra por fora; o app só registra que foi feito.
- Podem ser excluídos (confirmação em dois toques, sem diálogos do navegador).
- A tela Hoje mostra só os hábitos que se repetem no dia da semana atual.
- Acompanhamento com gráficos (mínimo: percentual concluído nos últimos 7 dias).

### Tarefas

- Campos: nome, descrição, dificuldade (fácil, médio, difícil, **muito difícil**) e dia limite opcional.
- Mesma mecânica de XP dos hábitos. O dia limite só avisa (destaque "atrasada"), não tira XP.
- Podem ser excluídas.

### XP e níveis

- XP por dificuldade: fácil 5, médio 15, difícil 35, muito difícil 50 (só tarefas).
- XP só na **primeira marcação** de cada hábito/tarefa. Desmarcar não devolve XP e marcar de novo
  não rende outra vez.
- Sem marcação retroativa. O "dia de hoje" deve ser definido **no servidor**, no fuso do usuário.
- XP para sair do nível `n`: `round(100 * 1.15^(n-1))` (100 no nível 1, 175 no 5, 352 no 10).
- Nível é calculado a partir do XP total; não é guardado separadamente.
- Implementação das regras: `packages/shared/src/xp.ts`. A decisão final de dar XP é do Worker.

### Caminho (gamificação)

- Visual leve: trilha de pontos sobre um mapa visto de cima (campo verde, vila, rio com ponte,
  plantações, floresta ao redor). Cada nível destrava o próximo ponto; tocar abre a cena.
- Pontos do 1º mundo (aldeia de Pedraverde, floresta dos goblins), em ordem: aldeia (ambiente),
  Bram o ferreiro (missão), rato do celeiro (combate), ponte do rio (ambiente), slime da clareira
  (combate), anciã Mira (missão), orla da floresta (ambiente), primeiro goblin (combate).
- Combate é só cena narrativa que acontece ao subir de nível; não há lógica de batalha.
- O mapa foi aprovado "por ora" e pode mudar. Textos das cenas estão em `NODES` no protótipo.
- Fora do escopo se faltar tempo: personagem com roupas e equipamentos, decoração de perfil, conquistas.

### Telas

- **Hoje:** barra de XP no topo (nível e "atual / necessário"), botão "Novo hábito", lista do dia.
- **Tarefas:** barra de XP no topo, botão "Nova tarefa", lista.
- **Caminho:** mapa com a trilha. Sem barra de XP no topo.
- **Progresso:** gráfico de barras dos últimos 7 dias.
- **Perfil:** avatar, nível, XP atual e **XP total** (só aqui), estatísticas.
- **Ajustes:** por enquanto só alternar tema claro/escuro (segue o tema do aparelho por padrão).
- Navegação por menu inferior com 6 abas.

## 3. Decisões em aberto

- Sons: viável com Web Audio (sons sintetizados) ou arquivos de áudio, com liga/desliga em Ajustes. Não decidido.

## 4. Stack

- Monorepo com pnpm workspaces e Turborepo.
- Front: React 19, Vite 7+, TypeScript. Tailwind opcional (não usado hoje).
- Back-end: Cloudflare Workers com Wrangler 4. Sem Node, Express ou Fastify.
- Qualidade (deixar para o fim): Vitest, Playwright, ESLint, oxlint, knip, jscpd, dpdm, lint-staged.
- Deploy: Cloudflare, por `wrangler.jsonc` na raiz de cada projeto.

## 5. Estrutura do repositório

```
pedraverde/                  (esta pasta fica dentro do repositório; ver seção 6)
  apps/web/                  React + Vite; wrangler.jsonc serve apps/web/dist como site estático
  apps/api/                  Worker com D1; API de hábitos (migrations/ e seed.sql)
  packages/shared/           tipos (Habit) e regras de XP, usados por web e api
  CONTEXTO.md, prototipo.html
```

Em desenvolvimento, o Vite encaminha `/api` para o Worker local (`http://localhost:8787`).
Importante: `apps/web` e `apps/api` serão **dois projetos separados** na Cloudflare.

## 6. Ambiente, deploy e armadilhas já encontradas

- Sistema da pessoa: Windows. No PowerShell, scripts de `npm`/`pnpm` podem ser bloqueados; usar o
  Prompt de Comando ou liberar com `Set-ExecutionPolicy -Scope CurrentUser RemoteSigned`.
- O Wrangler exige Node 22.19 ou mais novo.
- O `package.json` da raiz precisa do campo `packageManager` (versão do pnpm), exigido pelo Turborepo.
- O pnpm bloqueia scripts de instalação de dependências. Foi preciso aprovar `esbuild` e `workerd`
  no `pnpm-workspace.yaml` (formatos `allowBuilds` ou `permissions`, conforme a versão do pnpm).
- O projeto fica numa subpasta (`pedraverde`) do repositório. Configuração do projeto web na
  Cloudflare (Settings > Build): diretório raiz `/pedraverde`; comando de build
  `pnpm install && pnpm --filter @pedraverde/web build`; comando de deploy
  `pnpm --filter @pedraverde/web exec wrangler deploy`. Confirmar os valores atuais no painel.
- O nome do Worker na Cloudflare precisa bater com o `name` de `apps/web/wrangler.jsonc` (`habitquest`).
- Para o retry de build, a Cloudflare refaz o mesmo commit; para um build novo, fazer novo commit.
- A página publicada não aceita imagens externas; o mapa do Caminho é SVG gerado por código.

## 7. Plano dos dias

Dia 1: pouco aproveitado (conceito e protótipo). A divisão abaixo foi **proposta** para os dias restantes:

| Dia | Foco | Marco |
|---|---|---|
| 2 | Base, deploy e tela Hoje | App em URL pública com Hoje funcionando (dados em memória) |
| 3 | Back-end | Worker com banco; hábitos e marcações salvos; regra de XP e dia no servidor |
| 4 | Conta e tarefas | Login, dados por usuário, tarefas com XP |
| 5 | Gamificação | XP e níveis, Caminho, Perfil, gráfico de progresso |
| 6 | Polimento | Ajustes e tema, correções, rotina carregada, uso real, alguns testes |

## 8. Estado atual do código (atualizar a cada entrega)

- Testado e publicado: dias 2 e 3.
- Entregue: login com Google, dados por usuário, aba Tarefas com listas nomeadas (confirmar teste).
- Entregue, **aguardando teste**: abas Perfil (username, foto, estatísticas) e Ajustes (tema, sair).
  Foto: reduzida no navegador (256 px) e guardada no D1, tabela `avatars`. Tema salvo em localStorage.
- Login: OAuth no Worker, sem bibliotecas; sessão de 30 dias em cookie HttpOnly; no banco fica só o hash.
  Segredos `GOOGLE_CLIENT_ID` e `GOOGLE_CLIENT_SECRET` (local: `apps/api/.dev.vars`, com `APP_URL`).
- Banco: `users`, `sessions`, `habits` (+`user_id`), `habit_schedules`, `habit_logs`, `task_lists`, `tasks`.
- Toda consulta filtra pelo dono. Excluir apenas arquiva, e o XP ganho fica.
- Segurança: tetos por conta (`apps/api/src/limits.ts`), limite de requisições por IP (`ratelimits` no
  wrangler da API: `LOGIN_LIMIT` e `API_LIMIT`) e cabeçalhos em `apps/web/public/_headers` (CSP: sem
  script inline nem recursos de outros domínios).
- Fuso ainda fixo em `America/Sao_Paulo`.
- Testes da API em `apps/api/test` (acesso, sessão, dados inválidos, XP, datas), com SQLite no lugar do D1.
  Precisam de Node 22.13+. Rodar com `pnpm test`.
- Não feito: editar hábito/tarefa, abas Caminho e Progresso, testes de tela e e2e, e
  ferramentas de qualidade.
- Próximo passo: gamificação (Caminho e gráfico de progresso).

## 9. Como o protótipo está organizado

`prototipo.html` é um único arquivo HTML/CSS/JS sem dependências. Estado em um objeto `S`
(hábitos, tarefas, registro de marcações por data, XP total); função `render()` redesenha a tela.
Registro: `log[AAAA-MM-DD][idDoHábito] = { done, xp }`, onde `xp` indica que o XP do dia já foi dado.
O botão "Avançar um dia" existe só para demonstração.
