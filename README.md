# LINE 打卡鐘

員工打卡變簡單，老闆計薪沒壓力 — 打卡、計算上班時數、行動後台管理

## 功能特色

- **LINE Bot 打卡** - 員工透過 LINE 即可完成上下班打卡
- **GPS/WiFi 定位驗證** - 確保員工在指定地點打卡
- **管理後台** - 查看出勤紀錄、員工管理、報表匯出
- **LIFF 打卡頁面** - 手機網頁打卡體驗

## 技術棧

| 層級 | 技術 |
|------|------|
| 後端 | Node.js 20 + Express + TypeScript |
| 資料庫 | PostgreSQL (Supabase) + Prisma |
| 前端 | Next.js 14 + shadcn/ui + Tailwind |
| LINE | Messaging API + LIFF + LINE Login |
| 部署 | Vercel |
| Monorepo | pnpm workspace + Turborepo |

## 專案結構

```
line-clock-in/
├── apps/
│   ├── bot/                 # LINE Bot (Express + Webhook)
│   │   ├── src/
│   │   │   ├── index.ts         # 入口
│   │   │   ├── routes/          # API 路由
│   │   │   │   ├── webhook.ts   # LINE Webhook
│   │   │   │   └── clock.ts     # 打卡 API
│   │   │   ├── services/        # 業務邏輯
│   │   │   │   └── clock.ts
│   │   │   └── middleware/      # 中介軟體
│   │   │       └── verifySignature.ts
│   │   └── package.json
│   │
│   └── admin/               # 管理後台 (Next.js)
│       ├── app/
│       │   ├── (dashboard)/     # 儀表板頁面
│       │   ├── api/auth/        # NextAuth API
│       │   └── login/           # 登入頁面
│       ├── components/          # UI 元件
│       │   └── dashboard/
│       └── lib/
│           └── auth.ts          # 認證配置
│
├── packages/
│   ├── db/                  # Prisma 資料庫
│   │   ├── prisma/
│   │   │   └── schema.prisma    # 資料庫 Schema
│   │   └── src/
│   │       └── index.ts         # Prisma Client
│   │
│   └── shared/              # 共用模組
│       └── src/
│           ├── types/           # TypeScript 型別
│           └── utils/           # 工具函式
│               ├── location.ts  # 定位計算
│               └── time.ts      # 時間處理
│
├── liff/                    # LIFF 打卡頁面
│   ├── src/
│   │   ├── main.ts              # LIFF 初始化 + 打卡邏輯
│   │   └── styles.css
│   └── index.html
│
├── docs/plans/              # 設計文件
├── vercel.json              # Vercel 部署配置
├── turbo.json               # Turborepo 配置
└── pnpm-workspace.yaml      # pnpm workspace 配置
```

## 快速開始

### 環境需求

- Node.js 20+
- pnpm 9+
- PostgreSQL (建議使用 Supabase)

### 安裝

```bash
# 安裝依賴
pnpm install

# 生成 Prisma Client
cd packages/db && pnpm db:generate
```

### 環境變數設定

複製 `.env.example` 為 `.env` 並填入以下變數：

```env
# LINE Bot
LINE_CHANNEL_ACCESS_TOKEN=your_token
LINE_CHANNEL_SECRET=your_secret

# LINE Login (Admin)
LINE_LOGIN_CHANNEL_ID=your_channel_id
LINE_LOGIN_CHANNEL_SECRET=your_channel_secret

# LIFF
LIFF_ID=your_liff_id

# Database
DATABASE_URL=postgresql://user:password@host:5432/dbname

# App
NEXT_PUBLIC_APP_URL=http://localhost:3000
JWT_SECRET=your_jwt_secret
NEXTAUTH_SECRET=your_nextauth_secret
```

### 資料庫設定

```bash
# 同步資料庫 Schema
cd packages/db && pnpm db:push

# (選用) 開啟 Prisma Studio 查看資料
pnpm db:studio
```

### 本地開發

```bash
# 啟動所有服務
pnpm dev

# 或分別啟動
cd apps/bot && pnpm dev      # Bot: http://localhost:3001
cd apps/admin && pnpm dev    # Admin: http://localhost:3000
cd liff && pnpm dev          # LIFF: http://localhost:5173
```

## API 端點

### Bot API

| 方法 | 端點 | 說明 |
|------|------|------|
| POST | `/api/webhook/line` | LINE Webhook |
| POST | `/api/clock/in` | 上班打卡 |
| POST | `/api/clock/out` | 下班打卡 |
| GET | `/health` | 健康檢查 |

### 打卡 API 範例

```bash
# 上班打卡
curl -X POST http://localhost:3001/api/clock/in \
  -H "Content-Type: application/json" \
  -d '{
    "lineUserId": "U1234567890abcdef",
    "latitude": 25.0330,
    "longitude": 121.5654,
    "accuracy": 15.2,
    "wifiList": []
  }'

# 回應
{
  "success": true,
  "data": {
    "clockType": "clock_in",
    "clockTime": "2026-02-25T09:02:31+08:00",
    "locationType": "GPS",
    "checkPoint": "總公司"
  }
}
```

## 部署至 Vercel

### 1. 建立 GitHub Repository

```bash
git init
git add .
git commit -m "Initial commit"
git remote add origin https://github.com/your-username/line-clock-in.git
git push -u origin main
```

### 2. 在 Vercel 建立專案

分別建立 3 個 Vercel 專案：

| 專案 | 目錄 | 說明 |
|------|------|------|
| line-clock-in-bot | `apps/bot` | LINE Bot 伺服器 |
| line-clock-in-admin | `apps/admin` | 管理後台 |
| line-clock-in-liff | `liff` | LIFF 打卡頁面 |

### 3. 設定環境變數

在 Vercel Dashboard 設定各專案的環境變數。

### 4. LINE 設定

1. **LINE Developers Console** 建立：
   - Messaging API Channel (Bot)
   - LINE Login Channel (Admin)
   - LIFF App

2. **Webhook URL** 設定：
   ```
   https://your-bot.vercel.app/api/webhook/line
   ```

3. **LIFF URL** 設定：
   ```
   https://your-liff.vercel.app
   ```

## 資料庫 Schema

### 主要資料表

| 資料表 | 說明 |
|--------|------|
| `companies` | 公司 |
| `employees` | 員工 |
| `clock_records` | 打卡紀錄 |
| `check_points` | 打卡點 |
| `daily_work_hours` | 日工時統計 |
| `schedules` | 班表 |
| `schedule_assignments` | 班表指派 |

### ER Diagram

```
Company ──┬── Employee ──┬── ClockRecord
          │              ├── DailyWorkHours
          │              └── ScheduleAssignment
          ├── CheckPoint
          └── Schedule ──── ScheduleAssignment
```

## 功能說明

### 員工端 (LINE Bot)

1. **加入好友** - 自動回傳歡迎訊息與 LINE ID
2. **打卡** - 透過 LIFF 頁面進行 GPS 定位打卡
3. **查詢紀錄** - 查看個人出勤紀錄

### 管理端 (Web 後台)

1. **儀表板** - 總員工數、今日打卡、待下班、遲到統計
2. **出勤紀錄** - 查看所有員工打卡紀錄
3. **員工管理** - 新增/編輯/停用員工
4. **打卡點設定** - 設定合法打卡範圍 (GPS + WiFi)
5. **報表匯出** - 匯出 CSV/Excel 報表

## 開發指令

```bash
# 安裝依賴
pnpm install

# 開發模式
pnpm dev

# 建置
pnpm build

# Lint
pnpm lint

# 測試
pnpm test

# 資料庫操作
cd packages/db
pnpm db:generate   # 生成 Prisma Client
pnpm db:push       # 同步 Schema
pnpm db:migrate    # 建立遷移
pnpm db:studio     # 開啟 Prisma Studio
```

## 成本估算

| 服務 | 方案 | 月費用 |
|------|------|--------|
| Vercel | Pro | $20/月 |
| Supabase | Pro | $25/月 |
| LINE | Developer (Free) | $0 |
| **總計** | | **~$45/月** |

## 授權

MIT License

---

*建立日期：2026-02-25*
