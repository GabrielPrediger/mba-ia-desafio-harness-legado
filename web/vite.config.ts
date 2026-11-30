import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'

// Fora de web/src/ de propósito: aqui é permitido ler variável de ambiente
// direto (a G5 só restringe web/src/). A porta vem do web/.env, escrito pelo
// up.sh uma vez por cópia do Balcão, pra duas cópias nunca disputarem a
// mesma porta do front.
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '')
  const port = Number(env.WEB_PORT || 5173)
  return {
    plugins: [react()],
    server: {
      port,
      strictPort: true,
    },
  }
})
