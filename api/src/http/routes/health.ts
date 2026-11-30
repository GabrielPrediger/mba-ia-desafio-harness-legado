import { Router } from 'express'
import { asyncHandler } from '../errors'
import { healthService } from '../../composition'

const router = Router()

router.get(
  '/',
  asyncHandler(async (_req, res) => {
    const result = await healthService.check()
    res.json(result)
  }),
)

export default router
