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
