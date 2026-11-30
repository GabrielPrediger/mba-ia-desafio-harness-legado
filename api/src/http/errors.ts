import { NextFunction, Request, Response } from 'express'
import { HttpError } from '../domain/errors'

// Reexportado aqui só por conveniência de quem já está em http/ (as rotas).
// services/ nunca deve importar HttpError daqui — ver G6 no AGENTS.md: o que
// importa é o caminho do import, então services/ importa de '../domain/errors'.
export { HttpError }

export function asyncHandler<T>(fn: (req: Request, res: Response, next: NextFunction) => Promise<T>) {
  return (req: Request, res: Response, next: NextFunction) => {
    fn(req, res, next).catch(next)
  }
}

export function notFoundHandler(_req: Request, res: Response) {
  res.status(404).json({ error: 'not_found', message: 'Rota não encontrada' })
}

function isMulterError(err: unknown): err is Error {
  return err instanceof Error && err.name === 'MulterError'
}

function isBodyParseError(err: unknown): err is { type: string } {
  return typeof err === 'object' && err !== null && (err as { type?: unknown }).type === 'entity.parse.failed'
}

export function errorHandler(err: unknown, _req: Request, res: Response, _next: NextFunction) {
  if (err instanceof HttpError) {
    return res.status(err.status).json({ error: err.code, message: err.message })
  }
  if (isMulterError(err)) {
    return res.status(422).json({ error: 'validation_error', message: err.message })
  }
  if (isBodyParseError(err)) {
    return res.status(400).json({ error: 'bad_request', message: 'JSON inválido' })
  }
  console.log('erro inesperado', err)
  res.status(500).json({ error: 'internal_error', message: 'Erro interno' })
}
