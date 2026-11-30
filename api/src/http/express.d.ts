import { CurrentUser } from '../domain/ticket'

// Aumenta o tipo Request do Express com o usuário autenticado que
// `requireAuth` (middlewares/auth.ts) anexa à requisição.
declare global {
  namespace Express {
    interface Request {
      user: CurrentUser
    }
  }
}
