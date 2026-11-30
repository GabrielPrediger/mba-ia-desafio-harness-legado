import { prisma } from './prisma'

export interface StatsRepository {
  countByStatus(): Promise<{ status: string; _count: { _all: number } }[]>
  countByCategory(): Promise<{ category: string | null; _count: { _all: number } }[]>
  countByPriority(): Promise<{ priority: string | null; _count: { _all: number } }[]>
}

export class PrismaStatsRepository implements StatsRepository {
  countByStatus() {
    return prisma.ticket.groupBy({ by: ['status'], _count: { _all: true } })
  }

  countByCategory() {
    return prisma.ticket.groupBy({ by: ['category'], _count: { _all: true } })
  }

  countByPriority() {
    return prisma.ticket.groupBy({ by: ['priority'], _count: { _all: true } })
  }
}

export const statsRepository = new PrismaStatsRepository()
