import express from 'express'
import webhookRouter from './routes/webhook'
import clockRouter from './routes/clock'
import { verifyLineSignature } from './middleware/verifySignature'

const app = express()
const PORT = process.env.PORT || 3001

app.use(express.json())

app.get('/health', (req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() })
})

app.use(
  '/api/webhook/line',
  verifyLineSignature(process.env.LINE_CHANNEL_SECRET!),
  webhookRouter
)

app.use('/api/clock', clockRouter)

app.listen(PORT, () => {
  console.log(`LINE Bot server running on port ${PORT}`)
})
