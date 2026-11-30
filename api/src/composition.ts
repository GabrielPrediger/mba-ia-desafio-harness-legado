// Raiz de composição: o único lugar que liga repository a service. Fica em
// api/src/ (não em http/, nem em services/) de propósito:
//   - http/ não pode importar repositories/ (G4), então as rotas importam os
//     serviços já prontos daqui, nunca os repositórios diretamente.
//   - cada *-service.ts fica livre de só exportar a classe, sem construir o
//     singleton real no próprio módulo — isso evitaria que os testes
//     unitários (que importam a classe sem banco) acabem, de carona,
//     carregando repositories/prisma.ts e exigindo DATABASE_URL.
import { ticketRepository } from './repositories/ticket-repository'
import { replyRepository } from './repositories/reply-repository'
import { userRepository } from './repositories/user-repository'
import { attachmentRepository } from './repositories/attachment-repository'
import { healthRepository } from './repositories/health-repository'
import { statsRepository } from './repositories/stats-repository'
import { TicketService } from './services/ticket-service'
import { AttachmentService } from './services/attachment-service'
import { AuthService } from './services/auth-service'
import { HealthService } from './services/health-service'
import { StatsService } from './services/stats-service'

export const ticketService = new TicketService(ticketRepository, replyRepository, userRepository)
export const attachmentService = new AttachmentService(attachmentRepository, ticketService)
export const authService = new AuthService(userRepository)
export const healthService = new HealthService(healthRepository)
export const statsService = new StatsService(statsRepository)
