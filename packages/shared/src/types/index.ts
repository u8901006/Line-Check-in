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
