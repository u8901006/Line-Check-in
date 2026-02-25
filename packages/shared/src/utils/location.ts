export interface CheckPoint {
  id: string
  name: string
  latitude: number
  longitude: number
  radius: number
  wifiBssids: string[]
  isActive: boolean
}

export interface WifiInfo {
  bssid: string
  ssid: string
  rssi: number
}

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
