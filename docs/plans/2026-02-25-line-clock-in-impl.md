# LINE 打卡鐘 實作計畫

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** 建立一個基於 LINE 的智慧打卡系統，包含 LINE Bot 打卡、管理後台、定位驗證功能。

**Architecture:** Monorepo 架構，使用 pnpm workspace + Turborepo 管理。後端 Express 處理 LINE Webhook，Next.js 做管理後台，Supabase (PostgreSQL) 儲存資料。

**Tech Stack:** Node.js 20, TypeScript, Express, Next.js 14, Prisma, Supabase, LINE Messaging API, LIFF, shadcn/ui

---

## Task 1: 專案初始化

**Files:**
- Create: `package.json`
- Create: `pnpm-workspace.yaml`
- Create: `turbo.json`
- Create: `.gitignore`
- Create: `.env.example`

**Step 1: 建立專案根目錄結構**

```bash
mkdir -p apps/bot apps/admin packages/db packages/shared liff
```

**Step 2: 建立根 package.json**

```json
{
  "name": "line-clock-in",
  "private": true,
  "scripts": {
    "dev": "turbo run dev",
    "build": "turbo run build",
    "lint": "turbo run lint",
    "test": "turbo run test"
  },
  "devDependencies": {
    "turbo": "^2.0.0",
    "typescript": "^5.3.0"
  },
  "packageManager": "pnpm@9.0.0"
}
```

**Step 3: 建立 pnpm-workspace.yaml**

```yaml
packages:
  - "apps/*"
  - "packages/*"
  - "liff"
```

**Step 4: 建立 turbo.json**

```json
{
  "$schema": "https://turbo.build/schema.json",
  "pipeline": {
    "build": {
      "dependsOn": ["^build"],
      "outputs": [".next/**", "dist/**"]
    },
    "dev": {
      "cache": false,
      "persistent": true
    },
    "lint": {},
    "test": {
      "dependsOn": ["build"]
    }
  }
}
```

**Step 5: 建立 .gitignore**

```
node_modules/
dist/
.next/
.env
.env.local
.turbo/
*.log
.DS_Store
```

**Step 6: 建立 .env.example**

```env
# LINE
LINE_CHANNEL_ACCESS_TOKEN=your_token_here
LINE_CHANNEL_SECRET=your_secret_here
LIFF_ID=your_liff_id_here
LINE_LOGIN_CHANNEL_ID=your_channel_id
LINE_LOGIN_CHANNEL_SECRET=your_channel_secret

# Database
DATABASE_URL=postgresql://user:password@host:5432/dbname

# App
NEXT_PUBLIC_APP_URL=http://localhost:3000
JWT_SECRET=your_jwt_secret_here
```

**Step 7: Commit**

```bash
git init
git add .
git commit -m "chore: initialize monorepo structure"
```

---

## Task 2: Database Package 設定

**Files:**
- Create: `packages/db/package.json`
- Create: `packages/db/prisma/schema.prisma`
- Create: `packages/db/src/index.ts`
- Create: `packages/db/tsconfig.json`

**Step 1: 建立 package.json**

```json
{
  "name": "@line-clock-in/db",
  "version": "0.0.1",
  "main": "./src/index.ts",
  "types": "./src/index.ts",
  "scripts": {
    "db:generate": "prisma generate",
    "db:push": "prisma db push",
    "db:migrate": "prisma migrate dev",
    "db:studio": "prisma studio"
  },
  "dependencies": {
    "@prisma/client": "^5.10.0"
  },
  "devDependencies": {
    "prisma": "^5.10.0",
    "typescript": "^5.3.0"
  }
}
```

**Step 2: 建立 Prisma Schema**

```prisma
generator client {
  provider = "prisma-client-js"
}

datasource db {
  provider = "postgresql"
  url      = env("DATABASE_URL")
}

model Company {
  id                String        @id @default(cuid())
  name              String
  lineLoginChannelId String?
  lineBotChannelId  String?
  createdAt         DateTime      @default(now())
  updatedAt         DateTime      @updatedAt
  
  employees         Employee[]
  checkpoints       CheckPoint[]
  schedules         Schedule[]
}

model Employee {
  id          String       @id @default(cuid())
  lineUserId  String       @unique
  name        String
  email       String?
  phone       String?
  role        Role         @default(STAFF)
  status      Status       @default(ACTIVE)
  companyId   String
  company     Company      @relation(fields: [companyId], references: [id])
  createdAt   DateTime     @default(now())
  updatedAt   DateTime     @updatedAt
  
  clockRecords  ClockRecord[]
  dailyHours    DailyWorkHours[]
  schedule      ScheduleAssignment?
}

enum Role {
  STAFF
  ADMIN
  SUPER_ADMIN
}

enum Status {
  ACTIVE
  INACTIVE
  TERMINATED
}

model ClockRecord {
  id           String       @id @default(cuid())
  employeeId   String
  employee     Employee     @relation(fields: [employeeId], references: [id])
  type         ClockType
  time         DateTime
  latitude     Float?
  longitude    Float?
  accuracy     Float?
  locationType LocationType?
  checkpointId String?
  checkpoint   CheckPoint?  @relation(fields: [checkpointId], references: [id])
  note         String?
  createdAt    DateTime     @default(now())
  
  @@index([employeeId, time])
  @@index([employeeId, type, time])
}

enum ClockType {
  CLOCK_IN
  CLOCK_OUT
}

enum LocationType {
  GPS
  WIFI
  MANUAL
}

model CheckPoint {
  id          String    @id @default(cuid())
  name        String
  address     String?
  latitude    Float
  longitude   Float
  radius      Float     @default(100)
  wifiBssids  String[]
  isActive    Boolean   @default(true)
  companyId   String
  company     Company   @relation(fields: [companyId], references: [id])
  createdAt   DateTime  @default(now())
  updatedAt   DateTime  @updatedAt
  
  clockRecords ClockRecord[]
}

model DailyWorkHours {
  id             String    @id @default(cuid())
  employeeId     String
  employee       Employee  @relation(fields: [employeeId], references: [id])
  date           DateTime  @db.Date
  clockIn        DateTime?
  clockOut       DateTime?
  regularHours   Float     @default(0)
  overtimeHours  Float     @default(0)
  lateMinutes    Int       @default(0)
  earlyLeaveMins Int       @default(0)
  note           String?
  createdAt      DateTime  @default(now())
  updatedAt      DateTime  @updatedAt
  
  @@unique([employeeId, date])
  @@index([employeeId, date])
}

model Schedule {
  id          String              @id @default(cuid())
  name        String
  startTime   String
  endTime     String
  graceMinutes Int                @default(15)
  companyId   String
  company     Company             @relation(fields: [companyId], references: [id])
  assignments ScheduleAssignment[]
  createdAt   DateTime            @default(now())
  updatedAt   DateTime            @updatedAt
}

model ScheduleAssignment {
  id           String    @id @default(cuid())
  employeeId   String    @unique
  employee     Employee  @relation(fields: [employeeId], references: [id])
  scheduleId   String
  schedule     Schedule  @relation(fields: [scheduleId], references: [id])
  workDays     Int[]
  createdAt    DateTime  @default(now())
  updatedAt    DateTime  @updatedAt
}
```

**Step 3: 建立 index.ts**

```typescript
import { PrismaClient } from '@prisma/client'

const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined
}

export const prisma = globalForPrisma.prisma ?? new PrismaClient()

if (process.env.NODE_ENV !== 'production') globalForPrisma.prisma = prisma

export * from '@prisma/client'
```

**Step 4: 建立 tsconfig.json**

```json
{
  "compilerOptions": {
    "target": "ES2022",
    "module": "ESNext",
    "moduleResolution": "bundler",
    "strict": true,
    "esModuleInterop": true,
    "skipLibCheck": true,
    "outDir": "./dist"
  },
  "include": ["src/**/*", "prisma/**/*"],
  "exclude": ["node_modules", "dist"]
}
```

**Step 5: 安裝依賴並生成 Prisma Client**

```bash
cd packages/db && pnpm install && pnpm db:generate
```

**Step 6: Commit**

```bash
git add packages/db/
git commit -m "feat(db): add prisma schema and client"
```

---

## Task 3: Shared Package 設定

**Files:**
- Create: `packages/shared/package.json`
- Create: `packages/shared/src/index.ts`
- Create: `packages/shared/src/types/index.ts`
- Create: `packages/shared/src/utils/location.ts`
- Create: `packages/shared/src/utils/time.ts`
- Create: `packages/shared/tsconfig.json`

**Step 1: 建立 package.json**

```json
{
  "name": "@line-clock-in/shared",
  "version": "0.0.1",
  "main": "./src/index.ts",
  "types": "./src/index.ts",
  "dependencies": {},
  "devDependencies": {
    "typescript": "^5.3.0"
  }
}
```

**Step 2: 建立 types/index.ts**

```typescript
export interface WifiInfo {
  bssid: string
  ssid: string
  rssi: number
}

export interface LocationData {
  latitude: number
  longitude: number
  accuracy: number
}

export interface ClockRequest {
  lineUserId: string
  latitude: number
  longitude: number
  accuracy: number
  wifiList: WifiInfo[]
}

export interface ClockResponse {
  success: boolean
  data?: {
    clockType: 'clock_in' | 'clock_out'
    clockTime: string
    locationType: string
    checkPoint?: string
  }
  error?: string
}

export interface WorkHoursResult {
  regularHours: number
  overtimeHours: number
  lateMinutes: number
  earlyLeaveMinutes: number
}
```

**Step 3: 建立 utils/location.ts**

```typescript
import type { CheckPoint, WifiInfo } from '../types'

export function haversineDistance(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number
): number {
  const R = 6371000
  const phi1 = (lat1 * Math.PI) / 180
  const phi2 = (lat2 * Math.PI) / 180
  const deltaPhi = ((lat2 - lat1) * Math.PI) / 180
  const deltaLambda = ((lng2 - lng1) * Math.PI) / 180

  const a =
    Math.sin(deltaPhi / 2) ** 2 +
    Math.cos(phi1) * Math.cos(phi2) * Math.sin(deltaLambda / 2) ** 2
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a))

  return R * c
}

export function verifyLocation(
  lat: number,
  lng: number,
  wifiList: WifiInfo[],
  checkpoints: CheckPoint[]
): { valid: boolean; checkpoint?: CheckPoint; locationType?: string } {
  for (const cp of checkpoints) {
    if (!cp.isActive) continue

    const distance = haversineDistance(lat, lng, cp.latitude, cp.longitude)
    if (distance <= cp.radius) {
      return { valid: true, checkpoint: cp, locationType: 'GPS' }
    }

    const matchedWifi = wifiList.some((w) => cp.wifiBssids.includes(w.bssid))
    if (matchedWifi) {
      return { valid: true, checkpoint: cp, locationType: 'WIFI' }
    }
  }
  return { valid: false }
}
```

**Step 4: 建立 utils/time.ts**

```typescript
export function parseTime(timeStr: string): Date {
  const [hours, minutes] = timeStr.split(':').map(Number)
  const date = new Date()
  date.setHours(hours, minutes, 0, 0)
  return date
}

export function diffInMinutes(date1: Date, date2: Date): number {
  return Math.round((date1.getTime() - date2.getTime()) / 60000)
}

export function timeDiffInMinutes(start: string, end: string): number {
  const startDate = parseTime(start)
  const endDate = parseTime(end)
  return diffInMinutes(endDate, startDate)
}

export function formatTime(date: Date): string {
  return date.toLocaleTimeString('zh-TW', {
    hour: '2-digit',
    minute: '2-digit',
  })
}

export function formatDate(date: Date): string {
  return date.toLocaleDateString('zh-TW', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  })
}
```

**Step 5: 建立 index.ts**

```typescript
export * from './types'
export * from './utils/location'
export * from './utils/time'
```

**Step 6: Commit**

```bash
git add packages/shared/
git commit -m "feat(shared): add shared types and utilities"
```

---

## Task 4: LINE Bot 基礎架構

**Files:**
- Create: `apps/bot/package.json`
- Create: `apps/bot/src/index.ts`
- Create: `apps/bot/src/routes/webhook.ts`
- Create: `apps/bot/src/middleware/verifySignature.ts`
- Create: `apps/bot/tsconfig.json`

**Step 1: 建立 package.json**

```json
{
  "name": "@line-clock-in/bot",
  "version": "0.0.1",
  "scripts": {
    "dev": "tsx watch src/index.ts",
    "build": "tsc",
    "start": "node dist/index.js"
  },
  "dependencies": {
    "@line/bot-sdk": "^9.0.0",
    "@line-clock-in/db": "workspace:*",
    "@line-clock-in/shared": "workspace:*",
    "express": "^4.18.0"
  },
  "devDependencies": {
    "@types/express": "^4.17.0",
    "@types/node": "^20.11.0",
    "tsx": "^4.7.0",
    "typescript": "^5.3.0"
  }
}
```

**Step 2: 建立 middleware/verifySignature.ts**

```typescript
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
```

**Step 3: 建立 routes/webhook.ts**

```typescript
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
```

**Step 4: 建立 index.ts**

```typescript
import express from 'express'
import webhookRouter from './routes/webhook'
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

app.listen(PORT, () => {
  console.log(`LINE Bot server running on port ${PORT}`)
})
```

**Step 5: Commit**

```bash
git add apps/bot/
git commit -m "feat(bot): add LINE Bot base structure with webhook"
```

---

## Task 5: 打卡 API 實作

**Files:**
- Create: `apps/bot/src/services/clock.ts`
- Create: `apps/bot/src/routes/clock.ts`
- Modify: `apps/bot/src/index.ts`

**Step 1: 建立 services/clock.ts**

```typescript
import { prisma, ClockType, LocationType } from '@line-clock-in/db'
import { verifyLocation } from '@line-clock-in/shared'

export async function clockIn(data: {
  lineUserId: string
  latitude: number
  longitude: number
  accuracy: number
  wifiList: { bssid: string; ssid: string; rssi: number }[]
}) {
  const employee = await prisma.employee.findUnique({
    where: { lineUserId: data.lineUserId },
    include: {
      company: {
        include: {
          checkpoints: { where: { isActive: true } },
        },
      },
    },
  })

  if (!employee) {
    throw new Error('EMPLOYEE_NOT_FOUND')
  }

  const { valid, checkpoint, locationType } = verifyLocation(
    data.latitude,
    data.longitude,
    data.wifiList,
    employee.company.checkpoints
  )

  if (!valid) {
    throw new Error('LOCATION_NOT_ALLOWED')
  }

  const today = new Date()
  today.setHours(0, 0, 0, 0)

  const existingRecord = await prisma.clockRecord.findFirst({
    where: {
      employeeId: employee.id,
      type: ClockType.CLOCK_IN,
      time: { gte: today },
    },
  })

  if (existingRecord) {
    throw new Error('ALREADY_CLOCKED_IN')
  }

  const record = await prisma.clockRecord.create({
    data: {
      employeeId: employee.id,
      type: ClockType.CLOCK_IN,
      time: new Date(),
      latitude: data.latitude,
      longitude: data.longitude,
      accuracy: data.accuracy,
      locationType: locationType as LocationType,
      checkpointId: checkpoint?.id,
    },
  })

  return {
    success: true,
    data: {
      clockType: 'clock_in',
      clockTime: record.time.toISOString(),
      locationType: record.locationType,
      checkPoint: checkpoint?.name,
    },
  }
}

export async function clockOut(data: {
  lineUserId: string
  latitude: number
  longitude: number
  accuracy: number
  wifiList: { bssid: string; ssid: string; rssi: number }[]
}) {
  const employee = await prisma.employee.findUnique({
    where: { lineUserId: data.lineUserId },
    include: {
      company: {
        include: {
          checkpoints: { where: { isActive: true } },
        },
      },
    },
  })

  if (!employee) {
    throw new Error('EMPLOYEE_NOT_FOUND')
  }

  const today = new Date()
  today.setHours(0, 0, 0, 0)

  const clockInRecord = await prisma.clockRecord.findFirst({
    where: {
      employeeId: employee.id,
      type: ClockType.CLOCK_IN,
      time: { gte: today },
    },
  })

  if (!clockInRecord) {
    throw new Error('NOT_CLOCKED_IN')
  }

  const existingClockOut = await prisma.clockRecord.findFirst({
    where: {
      employeeId: employee.id,
      type: ClockType.CLOCK_OUT,
      time: { gte: today },
    },
  })

  if (existingClockOut) {
    throw new Error('ALREADY_CLOCKED_OUT')
  }

  const { valid, checkpoint, locationType } = verifyLocation(
    data.latitude,
    data.longitude,
    data.wifiList,
    employee.company.checkpoints
  )

  if (!valid) {
    throw new Error('LOCATION_NOT_ALLOWED')
  }

  const record = await prisma.clockRecord.create({
    data: {
      employeeId: employee.id,
      type: ClockType.CLOCK_OUT,
      time: new Date(),
      latitude: data.latitude,
      longitude: data.longitude,
      accuracy: data.accuracy,
      locationType: locationType as LocationType,
      checkpointId: checkpoint?.id,
    },
  })

  return {
    success: true,
    data: {
      clockType: 'clock_out',
      clockTime: record.time.toISOString(),
      locationType: record.locationType,
      checkPoint: checkpoint?.name,
    },
  }
}
```

**Step 2: 建立 routes/clock.ts**

```typescript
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
```

**Step 3: 更新 index.ts 加入 clock route**

```typescript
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
```

**Step 4: Commit**

```bash
git add apps/bot/
git commit -m "feat(bot): add clock in/out API with location verification"
```

---

## Task 6: 管理後台 - 專案初始化

**Files:**
- Create: `apps/admin/` (Next.js 專案)

**Step 1: 建立 Next.js 專案**

```bash
cd apps && npx create-next-app@latest admin --typescript --tailwind --eslint --app --src-dir=false --import-alias="@/*"
```

**Step 2: 安裝 shadcn/ui**

```bash
cd apps/admin && npx shadcn@latest init
```

**Step 3: 安裝必要元件**

```bash
npx shadcn@latest add button card input table dialog dropdown-menu avatar badge tabs separator
```

**Step 4: 安裝 workspace 依賴**

```bash
pnpm add @line-clock-in/db @line-clock-in/shared
```

**Step 5: Commit**

```bash
git add apps/admin/
git commit -m "feat(admin): initialize Next.js admin panel with shadcn/ui"
```

---

## Task 7: 管理後台 - LINE Login 整合

**Files:**
- Create: `apps/admin/app/api/auth/[...nextauth]/route.ts`
- Create: `apps/admin/lib/auth.ts`
- Create: `apps/admin/middleware.ts`

**Step 1: 安裝 NextAuth**

```bash
pnpm add next-auth @auth/core
```

**Step 2: 建立 lib/auth.ts**

```typescript
import { NextAuthOptions } from 'next-auth'
import LineProvider from 'next-auth/providers/line'
import { prisma } from '@line-clock-in/db'

export const authOptions: NextAuthOptions = {
  providers: [
    LineProvider({
      clientId: process.env.LINE_LOGIN_CHANNEL_ID!,
      clientSecret: process.env.LINE_LOGIN_CHANNEL_SECRET!,
    }),
  ],
  callbacks: {
    async signIn({ user, account }) {
      if (!account) return false

      const employee = await prisma.employee.findUnique({
        where: { lineUserId: account.providerAccountId },
      })

      if (!employee) return false

      return true
    },
    async session({ session, token }) {
      if (session.user) {
        session.user.id = token.sub!
      }
      return session
    },
    async jwt({ token, account }) {
      if (account) {
        token.accessToken = account.access_token
      }
      return token
    },
  },
  pages: {
    signIn: '/login',
  },
}
```

**Step 3: 建立 API route**

```typescript
import NextAuth from 'next-auth'
import { authOptions } from '@/lib/auth'

const handler = NextAuth(authOptions)

export { handler as GET, handler as POST }
```

**Step 4: 建立 middleware.ts**

```typescript
import { withAuth } from 'next-auth/middleware'

export default withAuth({
  pages: {
    signIn: '/login',
  },
})

export const config = {
  matcher: ['/((?!api|_next/static|_next/image|favicon.ico|login).*)'],
}
```

**Step 5: Commit**

```bash
git add apps/admin/
git commit -m "feat(admin): add LINE Login authentication"
```

---

## Task 8: 管理後台 - 儀表板

**Files:**
- Create: `apps/admin/app/(dashboard)/page.tsx`
- Create: `apps/admin/components/dashboard/stats-cards.tsx`
- Create: `apps/admin/components/dashboard/today-records.tsx`

**Step 1: 建立 stats-cards.tsx**

```typescript
'use client'

import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'

interface StatsCardsProps {
  totalEmployees: number
  todayClockedIn: number
  pendingClockOut: number
  lateToday: number
}

export function StatsCards({
  totalEmployees,
  todayClockedIn,
  pendingClockOut,
  lateToday,
}: StatsCardsProps) {
  return (
    <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
      <Card>
        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
          <CardTitle className="text-sm font-medium">總員工數</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="text-2xl font-bold">{totalEmployees}</div>
        </CardContent>
      </Card>
      <Card>
        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
          <CardTitle className="text-sm font-medium">今日已打卡</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="text-2xl font-bold">{todayClockedIn}</div>
        </CardContent>
      </Card>
      <Card>
        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
          <CardTitle className="text-sm font-medium">待下班</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="text-2xl font-bold">{pendingClockOut}</div>
        </CardContent>
      </Card>
      <Card>
        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
          <CardTitle className="text-sm font-medium">今日遲到</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="text-2xl font-bold text-red-500">{lateToday}</div>
        </CardContent>
      </Card>
    </div>
  )
}
```

**Step 2: 建立 page.tsx**

```typescript
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { prisma } from '@line-clock-in/db'
import { StatsCards } from '@/components/dashboard/stats-cards'

export default async function DashboardPage() {
  const session = await getServerSession(authOptions)

  const today = new Date()
  today.setHours(0, 0, 0, 0)

  const [totalEmployees, todayClockIns, todayClockOuts] = await Promise.all([
    prisma.employee.count({ where: { status: 'ACTIVE' } }),
    prisma.clockRecord.count({
      where: { type: 'CLOCK_IN', time: { gte: today } },
    }),
    prisma.clockRecord.count({
      where: { type: 'CLOCK_OUT', time: { gte: today } },
    }),
  ])

  return (
    <div className="space-y-4">
      <h2 className="text-3xl font-bold tracking-tight">儀表板</h2>
      <StatsCards
        totalEmployees={totalEmployees}
        todayClockedIn={todayClockIns}
        pendingClockOut={todayClockIns - todayClockOuts}
        lateToday={0}
      />
    </div>
  )
}
```

**Step 3: Commit**

```bash
git add apps/admin/
git commit -m "feat(admin): add dashboard with stats cards"
```

---

## Task 9: LIFF 打卡頁面

**Files:**
- Create: `liff/package.json`
- Create: `liff/src/index.html`
- Create: `liff/src/main.ts`
- Create: `liff/src/styles.css`

**Step 1: 建立 package.json**

```json
{
  "name": "@line-clock-in/liff",
  "version": "0.0.1",
  "scripts": {
    "dev": "vite",
    "build": "vite build",
    "preview": "vite preview"
  },
  "dependencies": {
    "@line/liff": "^2.22.0"
  },
  "devDependencies": {
    "typescript": "^5.3.0",
    "vite": "^5.0.0"
  }
}
```

**Step 2: 建立 index.html**

```html
<!DOCTYPE html>
<html lang="zh-TW">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>打卡</title>
  <link rel="stylesheet" href="./styles.css">
</head>
<body>
  <div id="app">
    <div class="container">
      <h1>打卡系統</h1>
      <div id="status" class="status"></div>
      <div id="location" class="location"></div>
      <button id="clockInBtn" class="btn btn-primary">上班打卡</button>
      <button id="clockOutBtn" class="btn btn-secondary">下班打卡</button>
    </div>
  </div>
  <script type="module" src="./main.ts"></script>
</body>
</html>
```

**Step 3: 建立 main.ts**

```typescript
import liff from '@line/liff'

const API_URL = import.meta.env.VITE_API_URL || ''

async function init() {
  try {
    await liff.init({ liffId: import.meta.env.VITE_LIFF_ID || '' })
    
    if (!liff.isLoggedIn()) {
      liff.login()
      return
    }

    const profile = await liff.getProfile()
    document.getElementById('status')!.textContent = `您好，${profile.displayName}`
  } catch (err) {
    console.error('LIFF init error:', err)
  }
}

async function getLocation(): Promise<GeolocationPosition> {
  return new Promise((resolve, reject) => {
    navigator.geolocation.getCurrentPosition(resolve, reject, {
      enableHighAccuracy: true,
      timeout: 10000,
    })
  })
}

async function clockIn() {
  try {
    const position = await getLocation()
    const idToken = liff.getIDToken()

    const response = await fetch(`${API_URL}/api/clock/in`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${idToken}`,
      },
      body: JSON.stringify({
        lineUserId: (await liff.getProfile()).userId,
        latitude: position.coords.latitude,
        longitude: position.coords.longitude,
        accuracy: position.coords.accuracy,
        wifiList: [],
      }),
    })

    const result = await response.json()

    if (result.success) {
      alert('打卡成功！')
    } else {
      alert(`打卡失敗：${result.error}`)
    }
  } catch (err) {
    console.error('Clock in error:', err)
    alert('打卡失敗，請稍後再試')
  }
}

async function clockOut() {
  try {
    const position = await getLocation()
    const idToken = liff.getIDToken()

    const response = await fetch(`${API_URL}/api/clock/out`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${idToken}`,
      },
      body: JSON.stringify({
        lineUserId: (await liff.getProfile()).userId,
        latitude: position.coords.latitude,
        longitude: position.coords.longitude,
        accuracy: position.coords.accuracy,
        wifiList: [],
      }),
    })

    const result = await response.json()

    if (result.success) {
      alert('下班打卡成功！')
    } else {
      alert(`打卡失敗：${result.error}`)
    }
  } catch (err) {
    console.error('Clock out error:', err)
    alert('打卡失敗，請稍後再試')
  }
}

document.getElementById('clockInBtn')!.addEventListener('click', clockIn)
document.getElementById('clockOutBtn')!.addEventListener('click', clockOut)

init()
```

**Step 4: 建立 styles.css**

```css
* {
  margin: 0;
  padding: 0;
  box-sizing: border-box;
}

body {
  font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
  background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
  min-height: 100vh;
  display: flex;
  align-items: center;
  justify-content: center;
}

.container {
  background: white;
  border-radius: 16px;
  padding: 24px;
  width: 90%;
  max-width: 400px;
  text-align: center;
  box-shadow: 0 10px 40px rgba(0, 0, 0, 0.2);
}

h1 {
  color: #333;
  margin-bottom: 24px;
}

.status {
  color: #666;
  margin-bottom: 16px;
}

.location {
  font-size: 12px;
  color: #999;
  margin-bottom: 24px;
}

.btn {
  width: 100%;
  padding: 16px;
  border: none;
  border-radius: 8px;
  font-size: 16px;
  font-weight: 600;
  cursor: pointer;
  margin-bottom: 12px;
  transition: transform 0.2s, box-shadow 0.2s;
}

.btn:hover {
  transform: translateY(-2px);
}

.btn-primary {
  background: linear-gradient(135deg, #06c755 0%, #04a848 100%);
  color: white;
}

.btn-secondary {
  background: linear-gradient(135deg, #ff6b6b 0%, #ee5a5a 100%);
  color: white;
}
```

**Step 5: Commit**

```bash
git add liff/
git commit -m "feat(liff): add LIFF clock-in page with GPS location"
```

---

## Task 10: 部署配置

**Files:**
- Create: `vercel.json`
- Create: `apps/bot/vercel.json`
- Create: `apps/admin/vercel.json`

**Step 1: 建立根 vercel.json**

```json
{
  "buildCommand": "turbo run build",
  "installCommand": "pnpm install",
  "framework": null
}
```

**Step 2: 建立 apps/bot/vercel.json**

```json
{
  "builds": [
    {
      "src": "src/index.ts",
      "use": "@vercel/node"
    }
  ],
  "routes": [
    {
      "src": "/(.*)",
      "dest": "src/index.ts"
    }
  ]
}
```

**Step 3: Commit**

```bash
git add vercel.json apps/*/vercel.json
git commit -m "chore: add Vercel deployment configuration"
```

---

## 完成檢查清單

- [ ] Supabase 專案建立並設定 DATABASE_URL
- [ ] LINE Developers Console 建立 Bot 和 Login Channel
- [ ] 環境變數設定完成
- [ ] `pnpm install` 安裝所有依賴
- [ ] `pnpm db:push` 同步資料庫 Schema
- [ ] `pnpm dev` 啟動開發伺服器
- [ ] 測試 LINE Bot Webhook
- [ ] 測試打卡 API
- [ ] 部署至 Vercel

---

*建立日期：2026-02-25*
