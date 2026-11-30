// Único lugar em web/src onde é permitido ler import.meta.env (G5 — ver
// AGENTS.md). Todo o resto do front importa `env` daqui.
export const env = {
  API_URL: (import.meta.env.VITE_API_URL as string | undefined) || 'http://localhost:4000',
}
