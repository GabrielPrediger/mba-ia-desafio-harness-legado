// Erro de domínio com status HTTP e código. Vive em domain/ (não em http/) porque
// services/ precisa lançá-lo sem importar nada de http/ (ver G6 no AGENTS.md) — é
// http/errors.ts quem sabe transformar isso numa resposta Express, não o contrário.
export class HttpError extends Error {
  constructor(
    public status: number,
    public code: string,
    message: string,
  ) {
    super(message)
  }
}
