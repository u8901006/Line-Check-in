import liff from '@line/liff'

const API_URL = import.meta.env.VITE_API_URL || ''
const LIFF_ID = import.meta.env.VITE_LIFF_ID || ''

async function init() {
  try {
    await liff.init({ liffId: LIFF_ID })
    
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

    const response = await fetch(`${API_URL}/api/clock/in`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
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

    const response = await fetch(`${API_URL}/api/clock/out`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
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
