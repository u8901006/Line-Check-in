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
