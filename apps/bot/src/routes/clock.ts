import { Router } from 'express'
import { clockIn, clockOut } from '../services/clock'

const router = Router()

router.post('/in', async (req, res) => {
  try {
    const result = await clockIn(req.body)
    res.json(result)
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unknown error'
    res.status(400).json({ success: false, error: message })
  }
})

router.post('/out', async (req, res) => {
  try {
    const result = await clockOut(req.body)
    res.json(result)
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unknown error'
    res.status(400).json({ success: false, error: message })
  }
})

export default router
