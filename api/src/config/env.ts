import { z } from 'zod'

// Único lugar em api/src onde é permitido ler process.env (G5 — ver AGENTS.md).
// Todo o resto do código importa `env` daqui, nunca process.env diretamente.
const schema = z.object({
  // Opcional aqui de propósito: os testes unitários (api/src/**/*.test.ts)
  // rodam sem banco e importam módulos que leem `env` (ex. integrations/ e
  // services/) sem nunca precisar de DATABASE_URL. Quem realmente precisa de
  // conexão com o banco (repositories/prisma.ts, jobs/triage-worker.ts) exige
  // o valor na hora de usar — ver `requireDatabaseUrl` abaixo.
  DATABASE_URL: z.string().min(1).optional(),
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().positive().default(4000),
  JWT_SECRET: z.string().min(1).default('dev-secret'),
  UPLOAD_DIR: z.string().min(1).default('/tmp/balcao/uploads'),
  AI_MODE: z.enum(['fake', 'openai']).default('fake'),
  OPENAI_API_KEY: z.string().optional().default(''),
  TRIAGE_INTERVAL_MS: z.coerce.number().int().positive().default(2000),
  WEB_ORIGIN: z.string().min(1).default('http://localhost:5173'),
})

export const env = schema.parse(process.env)

// Só quem realmente abre conexão com o banco chama isto (prisma.ts,
// triage-worker.ts). Falha cedo e com mensagem clara se faltar, em vez de
// deixar o Prisma estourar um erro de conexão confuso mais tarde.
export function requireDatabaseUrl(): string {
  if (!env.DATABASE_URL) {
    throw new Error('DATABASE_URL não configurado (api/.env)')
  }
  return env.DATABASE_URL
}
