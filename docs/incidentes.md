# Registro de incidentes

Erros reais que apareceram enquanto este harness estava sendo construído,
cada um com a mudança que evita a repetição e o commit dela. Ver
[`AGENTS.md`](../AGENTS.md).

## 1. Centralizar `process.env` quebrou os testes unitários (G3)

**O que aconteceu:** ao mover toda leitura de `process.env` para
`api/src/config/env.ts` (G5), o schema do zod exigia `DATABASE_URL` sempre
presente. Como `integrations/ai-client.ts` e `services/attachment-service.ts`
passaram a importar `env` dali, rodar `api/src/**/*.test.ts` — que roda sem
banco, de propósito — começou a quebrar com `ZodError: DATABASE_URL` antes
mesmo de qualquer teste rodar.

**Mudança que evita a repetição:** `DATABASE_URL` virou opcional no schema;
só quem abre conexão de verdade (`repositories/prisma.ts`,
`jobs/triage-worker.ts`) chama `requireDatabaseUrl()`, que falha com
mensagem clara na hora de usar, não na hora de importar o módulo. Isso é
documentado em `AGENTS.md` → Regras de camada, pra nenhum agente futuro
voltar a tornar uma variável usada só por um caminho de código obrigatória
pra todo o resto.

**Commit:** `f4f3cfc` — `api/src/config/env.ts`, `api/src/repositories/prisma.ts`.

## 2. G4 barrou a rota inteira, não só o acesso direto ao Prisma

**O que aconteceu:** depois de extrair `health`/`stats` do acesso direto ao
Prisma, rodar o dependency-cruiser mostrou 11 violações de G4 que eu não
esperava — não eram leituras diretas ao banco, e sim toda rota que
instanciava um service passando o repositório pra ele
(`new TicketService(ticketRepository, ...)`). A regra, lida ao pé da letra
("nada em `http/` importa qualquer módulo de `repositories/`"), proíbe isso
também.

**Mudança que evita a repetição:** criei `api/src/composition.ts` como raiz
de composição — o único lugar que liga repository a service — e as rotas
passaram a importar o service já pronto dali, nunca um repositório. Isso
ficou registrado em `AGENTS.md` como regra de camada.

**Commit:** `f4f3cfc` — `api/src/composition.ts` e `api/src/http/routes/*.ts`.

## 3. A regra G8 do dependency-cruiser pegava o `api/` errado

**O que aconteceu:** a primeira versão da regra G8 no front usava
`to: { path: '(^|/)api/' }` para barrar import de `api/`. Isso também batia
em `web/src/api/`, a pasta própria do front que fala com a API por HTTP —
um falso positivo que teria barrado código legítimo (e, pior, mascarava o
caso real: um import cruzando pra fora de `web/`).

**Mudança que evita a repetição:** troquei o padrão para
`to: { path: '^\\.\\./api/' }`, que só bate em um import resolvido pra fora
de `web/` (sempre começa com `../` nesse projeto). Testado plantando o
fixture `kit-gates/violacoes/G08-front-importa-api` antes de confirmar.

**Commit:** `f4f3cfc` — `web/.dependency-cruiser.cjs`.
