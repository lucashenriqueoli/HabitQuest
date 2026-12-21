# Pedraverde

App gamificado de hábitos e tarefas. Monorepo com pnpm workspaces e Turborepo.

```
apps/web         React + Vite + TypeScript (front)
apps/api         Cloudflare Worker (back-end, ainda só /api/health)
packages/shared  Tipos e regras de XP usadas pelo front e, depois, pelo Worker
```

## Primeiro uso

Os arquivos de configuração estão prontos. Falta instalar as dependências (isso baixa as
versões mais recentes de cada uma):

```bash
pnpm install
pnpm add -D -w turbo typescript
pnpm add -F @pedraverde/web react react-dom
pnpm add -F @pedraverde/web -D vite @vitejs/plugin-react typescript @types/react @types/react-dom wrangler
pnpm add -F @pedraverde/api -D wrangler typescript @cloudflare/workers-types
pnpm add -F @pedraverde/shared -D typescript
```

## Comandos

```bash
pnpm dev          # front (Vite) e Worker juntos
pnpm typecheck    # confere os tipos de tudo
pnpm build        # gera o front em apps/web/dist
```

## Deploy (Cloudflare)

Cada projeto tem seu `wrangler.jsonc`. O front publica o conteúdo de `apps/web/dist`;
o Worker publica `apps/api/src/index.ts`.

## Estado atual

Tela Hoje funcionando com dados **em memória** (somem ao recarregar). XP e níveis vêm de
`packages/shared`. Próximo passo: guardar hábitos e marcações no Worker, com banco.
