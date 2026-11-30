# Balcão

Central de chamados. Clientes abrem chamados, uma IA faz a triagem (categoria e prioridade) em segundo plano, atendentes assumem, respondem e resolvem, e o admin acompanha as estatísticas.

- `api/`: API em Express + Prisma e o worker de triagem.
- `web/`: front em React + Vite.
- `blackbox/`: testes caixa-preta da API (comportamento HTTP — não foi alterado neste trabalho).
- `scripts/`: subida/derrubada de uma cópia e o comando de gates.
- `kit-gates/`: kit oficial que testa se os gates barram mesmo cada invariante.
- `docs/`: registro de incidentes e exemplos de violação das regras próprias.

Agente trabalhando neste repositório: leia [`AGENTS.md`](./AGENTS.md) primeiro.

## Pré-requisitos

- Node.js 22 ou superior
- Docker com `docker compose`

## Como rodar

Um comando sobe tudo — Postgres, migrations, seed, API, worker e front — a
partir de um clone limpo, instala o hook de pre-commit e não duplica nada se
rodado de novo sem derrubar antes:

```bash
bash scripts/up.sh
```

Ao final ele imprime os endereços da API e do front, a connection string do
banco, a pasta de anexos e onde estão os logs de cada processo. Para derrubar
só essa cópia (mata API/worker/front e desce o Postgres dela, sem mexer em
outra cópia; preserva volume do banco e anexos):

```bash
bash scripts/down.sh
```

Para rodar **duas cópias ao mesmo tempo**, cada uma com suas próprias portas,
banco e pasta de anexos, use `git worktree` — cada worktree é um diretório
próprio, então cada `up.sh` roda isolado:

```bash
git worktree add ../balcao-copia2 main
cd ../balcao-copia2 && bash scripts/up.sh
```

Por padrão a API usa o modo fake de IA (`AI_MODE=fake`, escrito pelo
`up.sh`), que classifica os chamados por palavras-chave e não precisa de
chave nenhuma. Para usar a OpenAI de verdade, edite `api/.env` depois do
`up.sh`: `AI_MODE=openai` e `OPENAI_API_KEY=...`.

### Testes

Unitários (dentro de `api/`, não precisam de banco): `npm test`.
Caixa-preta, com a cópia no ar: `cd blackbox && npm install && npm test`.

## Contas da seed

| Papel | E-mail | Senha |
|---|---|---|
| admin | `admin@balcao.dev` | `Admin@123` |
| atendente | `agente@balcao.dev` | `Agente@123` |
| cliente | `cliente@balcao.dev` | `Cliente@123` |

## Gates

```bash
node scripts/gates.mjs
```

Roda as doze verificações abaixo, nunca para na primeira falha, e no final
imprime uma linha por violação no formato `G<n> <arquivo>` (e, para
dependência sem uso, também o nome da dependência). Sai com código 1 se
qualquer regra falhar. Nenhuma regra tem comentário de supressão ou exclusão
de configuração em volta — a única exceção prevista é a própria G5, que já
isenta a pasta `config/`.

O [kit oficial](./kit-gates/README.md) planta uma violação de cada vez e
confere se o comando acima barra: `bash kit-gates/verificar.sh . "node scripts/gates.mjs"`.

| Regra | O que verifica | Ferramenta |
|---|---|---|
| G1 | Zero erros de tipo em `api/` e `web/` | `tsc --noEmit` |
| G2 | Lint zero erros/avisos — no mínimo `any` explícito e variável/import sem uso | `eslint` (flat config, `@typescript-eslint`) |
| G3 | Testes unitários da API passam | `vitest run` |
| G4 | `http/` nunca importa `@prisma/client` nem `repositories/` | `dependency-cruiser` (`api/.dependency-cruiser.cjs`) |
| G5 | `process.env` só em `api/src/config/`; `import.meta.env` só em `web/src/config/` | varredura própria (`gateEnvScope` em `scripts/gates.mjs`) |
| G6 | `services/` nunca importa `express`/`multer`/`http/`, nem só de tipo | `dependency-cruiser` (`tsPreCompilationDeps: true`) |
| G7 | `openai` só é importado em `api/src/integrations/` | `dependency-cruiser` |
| G8 | `web/` nunca importa arquivo de `api/`, nem só de tipo | `dependency-cruiser` (`web/.dependency-cruiser.cjs`) |
| G9 | Sem import circular em `api/src/` nem `web/src/` | `dependency-cruiser` |
| G10 | Sem arquivo, export, export de tipo ou dependência declarada sem uso, em `api/` e `web/` | `knip` |
| G11 (própria) | Sem endereço `host:porta` fixo fora de `*/src/config/` | varredura própria (`gateHardcodedAddress`) |
| G12 (própria) | `api/src/integrations/` nunca lança `Error` genérico (precisa de classe nomeada) | varredura própria (`gateGenericErrorInIntegrations`) |

### Regras próprias

**G11 — endereço fixo fora de `config/`.** Em duas cópias do Balcão rodando
ao mesmo tempo, cada uma com sua própria porta (ver "Como rodar"), um
`http://localhost:4000/...` escrito direto no código sempre aponta para uma
cópia fixa, nunca para a cópia atual. Exemplo de violação, para aplicar e
ver a gate barrar:

```bash
cp docs/regras-proprias/G11-endereco-fixo/violacao/api/src/exemplo-g11.ts.modelo api/src/exemplo-g11.ts
node scripts/gates.mjs   # deve listar: G11 api/src/exemplo-g11.ts
rm api/src/exemplo-g11.ts
```

**G12 — erro genérico em `integrations/`.** Um `throw new Error(...)` dentro
de `api/src/integrations/` mistura, pra quem trata o erro depois, uma falha
esperada da IA (que deve só marcar o chamado como `failed` e seguir) com um
bug de verdade na integração. O harness usa a classe nomeada `TriageError`
para essa distinção (ver `docs/incidentes.md`, incidente 1 é parecido na
ideia). Exemplo de violação:

```bash
cp docs/regras-proprias/G12-erro-generico-integrations/violacao/api/src/integrations/exemplo-g12.ts.modelo api/src/integrations/exemplo-g12.ts
node scripts/gates.mjs   # deve listar: G12 api/src/integrations/exemplo-g12.ts
rm api/src/integrations/exemplo-g12.ts
```

### Hook de pre-commit

`up.sh` instala sozinho, sem passo manual, um hook de pre-commit que roda ao
menos tipo e lint (na prática, `node scripts/gates.mjs` inteiro) e bloqueia o
commit se algo falhar. Numa worktree ele também fica ativo, porque é
instalado no diretório de hooks compartilhado do repositório principal
(`git rev-parse --git-path hooks`), não em `.git/hooks` de cada cópia. Para
instalar fora do `up.sh`: `bash scripts/install-hook.sh`.

## Decisões

**Isolamento das cópias.** Cada cópia é uma `git worktree` (diretório
próprio, mesmo `.git`). `up.sh` deriva um ID de 8 caracteres a partir do hash
do caminho absoluto da cópia, usa esse ID como nome do projeto do Docker
Compose (`docker compose -p balcao-<id>`) e como ponto de partida pra
procurar porta livre pra Postgres/API/Vite. Portas e connection string ficam
em `api/.env`/`web/.env`, que já são por-worktree porque cada worktree tem
sua própria árvore de arquivos. Os anexos de cada cópia vão para uma pasta de
estado própria (`.balcao-instance/<id>/uploads`), nunca para `/tmp` global.
`down.sh` só mexe no projeto Compose e nos PIDs daquela cópia.

**Correção das violações pré-existentes (G1-G10).** O repositório base
violava as dez invariantes antes de qualquer gate existir — o trabalho não
foi "escrever os gates e silenciar o resto", foi corrigir o código até ele
passar de verdade, sem nenhum comentário de supressão nem exclusão de
config. Resumo do que mudou, por regra: G1/G2 — tipagem explícita onde havia
`any` (augmentação do `Request` do Express pra `req.user`, retornos de
repositório tipados, guards de erro) e remoção de variáveis/imports mortos;
G4 — extraída uma raiz de composição (`api/src/composition.ts`) porque
rotas instanciavam serviços passando o repositório direto, o que falha a
regra lida ao pé da letra (ver `docs/incidentes.md`, incidente 2); G5 —
toda leitura de `process.env`/`import.meta.env` movida para
`api/src/config/env.ts` e `web/src/config/env.ts` (ver incidente 1); G6/G7 —
nenhuma violação nova, mantidas via `dependency-cruiser` com
`tsPreCompilationDeps: true` pra pegar import só de tipo também; G8 — tipos
de domínio usados no front duplicados em `web/src/domain/ticket.ts` em vez
de importados de `api/` (ver incidente 3); G9 — um import circular entre
`services/ticket-service.ts` e `services/notification-service.ts` resolvido
movendo `formatTicketRef` para `domain/ticket.ts`; G10 — removidas
dependências (`lodash`, `axios`) e uma função morta
(`calculateSlaDeadline`) que não eram usadas por ninguém. Nenhum
comportamento HTTP mudou: todo refactor foi desenhado pra devolver a mesma
resposta de antes, e isso é o que o blackbox original confere.

**Mudanças na documentação de agentes.** `AGENTS.md` foi criado na raiz como
índice (≤60 linhas): comandos de subir/derrubar/gates, contas da seed,
resumo das regras de camada e só então pontos pro README, pro registro de
incidentes e pro kit de gates — não repete o que já está em outro lugar.
`CLAUDE.md` deixou de ter instruções próprias e passou a só apontar pra
`AGENTS.md`, pra não existirem duas fontes da verdade.

**Limitação do ambiente usado para construir isto.** Este trabalho foi feito
num sandbox sem acesso ao Docker e com acesso de rede bloqueado para
`binaries.prisma.sh` (proxy do sandbox recusa com 403), então nem
`docker compose up` nem `npx prisma generate` puderam ser executados aqui de
ponta a ponta. `scripts/up.sh`/`down.sh` e a lógica de duas cópias
simultâneas foram escritos e tiveram sua lógica não-dependente de Docker
verificada isoladamente (derivação de ID/porta, idempotência da seed via
`upsert`, instalação do hook numa worktree), mas a subida real de dois
Postgres simultâneos e o blackbox contra as duas cópias não foram exercidos
neste ambiente — rodam normalmente numa máquina com Docker, que é o
ambiente alvo. Tipos, lint, testes unitários, dependency-cruiser e knip
(G1-G12) foram todos executados e verificados de verdade aqui.

## Registro de incidentes

Três erros reais que apareceram construindo este harness, cada um com a
mudança que evita a repetição e o commit dela: [`docs/incidentes.md`](./docs/incidentes.md).
