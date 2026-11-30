// Extrai uma mensagem legível de um erro capturado em catch (tipado como
// unknown, nunca any — ver G2 no AGENTS.md).
export function getErrorMessage(err: unknown): string {
  if (err instanceof Error) return err.message
  return 'Erro inesperado'
}
