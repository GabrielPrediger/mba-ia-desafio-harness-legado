# AGENTS.md

Índice. Detalhe de cada coisa está no README e nos comentários dos próprios
scripts — leia estes antes de abrir os arquivos de código.

## Rodar

- Subir (API + worker + front + Postgres + seed): `bash scripts/up.sh`
- Derrubar esta cópia: `bash scripts/down.sh`
- Gates (tipo, lint, testes, dependências, código morto): `node scripts/gates.mjs`
- `up.sh` funciona de novo sem derrubar antes, e instala o hook de pre-commit
  sozinho. Duas cópias (`git worktree add`) rodam ao mesmo tempo, cada uma com
  suas portas — ver README → Como rodar.

## Contas da seed

| Papel | E-mail | Senha |
|---|---|---|
| admin | `admin@balcao.dev` | `Admin@123` |
| atendente | `agente@balcao.dev` | `Agente@123` |
| cliente | `cliente@balcao.dev` | `Cliente@123` |

## Regras de camada (gates — ver README → Gates para a lista completa G1-G12)

- `http/` nunca importa `@prisma/client` nem `repositories/`. Rotas usam os
  serviços já prontos de `api/src/composition.ts`, nunca repositórios direto.
- `services/` nunca importa `express`, `multer` nem nada de `http/` (nem tipo).
  Erros de domínio ficam em `domain/errors.ts`.
- `process.env` só em `api/src/config/`; `import.meta.env` só em
  `web/src/config/`. Quem só precisa do banco (ex. `prisma.ts`) chama
  `requireDatabaseUrl()` em vez de ler `env.DATABASE_URL` direto.
- `openai` só é importado em `api/src/integrations/`; erros ali são uma
  classe nomeada (`TriageError`), nunca `throw new Error(...)` genérico (G12).
- `web/` nunca importa arquivo de `api/` (nem tipo) — os tipos de domínio
  usados no front estão duplicados em `web/src/domain/ticket.ts`.
- Nenhum endereço `host:porta` fixo fora de `*/src/config/` (G11) — portas
  vêm de `.env`, gerado pelo `up.sh`.

## Detalhe

- Como as cópias são isoladas, decisões de arquitetura e seções do README:
  `README.md`.
- Registro de incidentes (erro real → mudança no harness): `docs/incidentes.md`.
- Kit que testa os gates: `kit-gates/README.md` — rode
  `bash kit-gates/verificar.sh . "node scripts/gates.mjs"`.
- Exemplos de violação das regras próprias (G11, G12):
  `docs/regras-proprias/`.
