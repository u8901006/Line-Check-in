import { Router } from 'express'
import * as line from '@line/bot-sdk'

const router = Router()

const config: line.ClientConfig = {
  channelAccessToken: process.env.LINE_CHANNEL_ACCESS_TOKEN!,
  channelSecret: process.env.LINE_CHANNEL_SECRET!,
}

const client = new line.messagingApi.MessagingApiClient(config.channelAccessToken)

router.post('/', async (req, res) => {
  const events = req.body.events

  const results = await Promise.all(
    events.map(async (event: line.WebhookEvent) => {
      try {
        await handleEvent(event)
      } catch (err) {
        console.error('Handle event error:', err)
      }
    })
  )

  res.json({ status: 'ok', results })
})

async function handleEvent(event: line.WebhookEvent) {
  if (event.type === 'message' && event.message.type === 'text') {
    const { replyToken } = event
    const text = event.message.text.toLowerCase()

    if (text.includes('打卡') || text.includes('上班') || text.includes('下班')) {
      await client.replyMessage({
        replyToken,
        messages: [{
          type: 'text',
          text: '請點擊下方選單的「打卡」按鈕，或使用 LIFF 進行定位打卡。'
        }]
      })
    }
  }

  if (event.type === 'follow') {
    const { replyToken, source } = event
    const userId = source.userId

    await client.replyMessage({
      replyToken,
      messages: [{
        type: 'text',
        text: `歡迎加入打卡系統！您的 LINE ID: ${userId}\n請聯繫管理員完成註冊。`
      }]
    })
  }
}

export default router
