# LINE 打卡鐘 設計文件

## 概述
基於 LINE Messaging API 的智慧打卡系統，針對小型企業（10～50 人）提供輕量化、零安裝的員工出勤管理方案。

## 技術棧

| 層級 | 技術選擇 | 理由 |
|------|----------|------|
| 後端 | Node.js 20 + Express + TypeScript | LINE SDK 支援完整、生態豐富 |
| 資料庫 | Supabase (PostgreSQL) | 功能強大、時區處理好、免費額度 |
| 前端 | Next.js 14 + shadcn/ui + Tailwind | SSR/SEO 友善、可做 PWA |
| 部署 | Vercel (API + Web) | 零維運、全球 CDN |
| LINE | Messaging API + LIFF + LINE Login | 官方整合最佳 |

## 專案結構 (Monorepo)

```
line-clock-in/
├── apps/
│   ├── bot/                 # LINE Bot (Express + Webhook)
│   │   ├── src/
│   │   │   ├── index.ts     # 入口
│   │   │   ├── routes/
│   │   │   │   └── webhook.ts
│   │   │   ├── handlers/
│   │   │   │   ├── message.ts
│   │   │   │   └── postback.ts
│   │   │   └── services/
│   │   │       ├── clock.ts
│   │   │       └── location.ts
│   │   └── package.json
│   │
│   └── admin/               # 管理後台 (Next.js)
│       ├── app/
│       │   ├── (auth)/
│       │   │   └── login/
│       │   ├── (dashboard)/
│       │   │   ├── employees/
│       │   │   ├── records/
│       │   │   ├── checkpoints/
│       │   │   └── reports/
│       │   └── api/
│       ├── components/
│       └── package.json
│
├── packages/
│   ├── db/                  # Prisma schema + client
│   │   ├── prisma/
│   │   │   └── schema.prisma
│   │   └── package.json
│   │
│   └── shared/              # 共用型別、utils
│       ├── src/
│       │   ├── types/
│       │   └── utils/
│       └── package.json
│
├── liff/                    # LIFF 打卡頁面
│   ├── src/
│   │   ├── pages/
│   │   │   ├── clock-in.tsx
│   │   │   └── records.tsx
│   │   └── hooks/
│   │       └── useLocation.ts
│   └── package.json
│
├── pnpm-workspace.yaml
├── turbo.json
└── package.json
```

## 資料庫設計 (Prisma Schema)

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
  ipAddress    String?
  deviceInfo   String?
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
  radius      Float     @default(100) // meters
  wifiBssids  String[]  // allowed WiFi BSSIDs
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
  startTime   String              // "09:00"
  endTime     String              // "18:00"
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
  workDays     Int[]     // 0=Sun, 1=Mon, ..., 6=Sat
  createdAt    DateTime  @default(now())
  updatedAt    DateTime  @updatedAt
}
```

## API 設計

### LINE Webhook
```
POST /api/webhook/line
- 接收 LINE 事件
- 處理文字訊息、Postback、Follow 事件
```

### 打卡 API
```
POST /api/clock/in
Body: { lineUserId, latitude, longitude, accuracy, wifiList }
Response: { success, clockTime, checkpoint }

POST /api/clock/out
Body: { lineUserId, latitude, longitude, accuracy, wifiList }
Response: { success, clockTime, workHours }
```

### 員工 API
```
GET /api/records/me?date=YYYY-MM-DD
GET /api/records/me/monthly?year=2026&month=2
```

### 管理 API
```
GET    /api/admin/employees
POST   /api/admin/employees
PATCH  /api/admin/employees/:id

GET    /api/admin/records
GET    /api/admin/reports/monthly
GET    /api/admin/reports/export?format=csv|xlsx

GET    /api/admin/checkpoints
POST   /api/admin/checkpoints
PATCH  /api/admin/checkpoints/:id
```

## 認證流程

### 員工端 (LINE Bot)
1. 用戶加入 LINE 好友 → Follow 事件
2. 系統檢查 lineUserId 是否已註冊
3. 未註冊 → 推送註冊 LIFF 連結
4. 已註冊 → 直接互動

### 管理端 (Web)
1. 點擊「以 LINE 登入」
2. 跳轉 LINE Login 授權頁
3. 回傳 ID Token
4. 驗證後建立 Session

## 定位驗證邏輯

```typescript
async function verifyLocation(
  lat: number,
  lng: number,
  wifiList: WifiInfo[],
  checkpoints: CheckPoint[]
): Promise<{ valid: boolean; checkpoint?: CheckPoint }> {
  for (const cp of checkpoints) {
    // 1. GPS 距離檢查
    const distance = haversineDistance(lat, lng, cp.latitude, cp.longitude)
    if (distance <= cp.radius) {
      return { valid: true, checkpoint: cp }
    }
    
    // 2. WiFi BSSID 檢查
    const matchedWifi = wifiList.some(w => 
      cp.wifiBssids.includes(w.bssid)
    )
    if (matchedWifi) {
      return { valid: true, checkpoint: cp }
    }
  }
  return { valid: false }
}

function haversineDistance(lat1, lng1, lat2, lng2): number {
  // Haversine 公式計算球面距離
  const R = 6371000 // 地球半徑 (公尺)
  const phi1 = lat1 * Math.PI / 180
  const phi2 = lat2 * Math.PI / 180
  const deltaPhi = (lat2 - lat1) * Math.PI / 180
  const deltaLambda = (lng2 - lng1) * Math.PI / 180
  
  const a = Math.sin(deltaPhi/2)**2 + 
            Math.cos(phi1) * Math.cos(phi2) * 
            Math.sin(deltaLambda/2)**2
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a))
  
  return R * c
}
```

## 工時計算引擎

```typescript
function calculateDailyWorkHours(
  records: ClockRecord[],
  schedule: Schedule
): DailyWorkHours {
  const clockIn = records.find(r => r.type === 'CLOCK_IN')
  const clockOut = records.find(r => r.type === 'CLOCK_OUT')
  
  if (!clockIn || !clockOut) {
    return { regularHours: 0, overtimeHours: 0 }
  }
  
  const workMinutes = diffInMinutes(clockOut.time, clockIn.time)
  const scheduledMinutes = timeDiffInMinutes(schedule.startTime, schedule.endTime)
  
  // 扣除休息時間 (假設中午 1 小時)
  const actualWorkMinutes = workMinutes - 60
  
  const regularMinutes = Math.min(actualWorkMinutes, scheduledMinutes)
  const overtimeMinutes = Math.max(0, actualWorkMinutes - scheduledMinutes)
  
  // 遲到計算
  const scheduleStart = parseTime(schedule.startTime)
  const actualStart = clockIn.time
  const lateMinutes = Math.max(0, 
    diffInMinutes(actualStart, scheduleStart) - schedule.graceMinutes
  )
  
  return {
    regularHours: regularMinutes / 60,
    overtimeHours: overtimeMinutes / 60,
    lateMinutes
  }
}
```

## 開發階段

### Phase 1: 基礎架構 (2 週)
- [ ] Monorepo 專案初始化
- [ ] Prisma schema + Supabase 連線
- [ ] LINE Bot 基礎 Webhook
- [ ] 打卡 API (clock_in / clock_out)

### Phase 2: 定位功能 (1 週)
- [ ] LIFF 打卡頁面
- [ ] GPS 定位取得
- [ ] WiFi BSSID 掃描
- [ ] 定位驗證邏輯

### Phase 3: 管理後台 (2 週)
- [ ] Next.js 專案架構
- [ ] LINE Login 整合
- [ ] 儀表板頁面
- [ ] 員工管理
- [ ] 打卡點設定

### Phase 4: 報表與工時 (1 週)
- [ ] 工時計算引擎
- [ ] 月度報表
- [ ] CSV/Excel 匯出

## 部署架構

```
┌─────────────────────────────────────────────────────┐
│                    Vercel                           │
│  ┌─────────────┐  ┌─────────────┐  ┌─────────────┐ │
│  │  LINE Bot   │  │  Admin Web  │  │  LIFF App   │ │
│  │  (Express)  │  │  (Next.js)  │  │  (Next.js)  │ │
│  └─────────────┘  └─────────────┘  └─────────────┘ │
└────────────────────┬────────────────────────────────┘
                     │
                     ▼
┌─────────────────────────────────────────────────────┐
│              Supabase (PostgreSQL)                  │
│  ┌─────────────────────────────────────────────┐   │
│  │  companies | employees | clock_records      │   │
│  │  checkpoints | daily_work_hours | schedules │   │
│  └─────────────────────────────────────────────┘   │
└─────────────────────────────────────────────────────┘
```

## 環境變數

```env
# LINE
LINE_CHANNEL_ACCESS_TOKEN=
LINE_CHANNEL_SECRET=
LIFF_ID=
LINE_LOGIN_CHANNEL_ID=
LINE_LOGIN_CHANNEL_SECRET=

# Database
DATABASE_URL=

# App
NEXT_PUBLIC_APP_URL=
JWT_SECRET=
```

## 成本估算

| 服務 | 方案 | 月費用 |
|------|------|--------|
| Vercel | Pro | $20/月 |
| Supabase | Pro | $25/月 |
| LINE | Developer (Free) | $0 |
| **總計** | | **~$45/月** |

---

*建立日期：2026-02-25*
*文件版本：v1.0*
