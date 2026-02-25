import type { Request, Response, NextFunction } from 'express'
import crypto from 'crypto'

export function verifyLineSignature(channelSecret: string) {
  return (req: Request, res: Response, next: NextFunction) => {
    const signature = req.headers['x-line-signature'] as string
    if (!signature) {
      return res.status(401).json({ error: 'Missing signature' })
    }

    const body = JSON.stringify(req.body)
    const hash = crypto
      .createHmac('SHA256', channelSecret)
      .update(body)
      .digest('base64')

    if (signature !== hash) {
      return res.status(401).json({ error: 'Invalid signature' })
    }

    next()
  }
}
