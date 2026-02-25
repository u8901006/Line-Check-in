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
