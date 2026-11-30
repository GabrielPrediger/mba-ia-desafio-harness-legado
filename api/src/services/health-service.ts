import { HealthRepository } from '../repositories/health-repository'
import { HttpError } from '../domain/errors'

export class HealthService {
  constructor(private health: HealthRepository) {}

  async check(): Promise<{ status: 'ok'; db: 'ok' }> {
    try {
      await this.health.ping()
      return { status: 'ok', db: 'ok' }
    } catch (err) {
      console.log('health: banco fora', err)
      throw new HttpError(503, 'db_unavailable', 'Banco de dados não responde')
    }
  }
}
