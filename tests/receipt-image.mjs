import { writeFile } from 'node:fs/promises'

/** Membuat "foto" nota: kertas agak miring di atas meja, cahaya tidak rata, sedikit buram dan berbintik. */
export async function receiptImage(browser, path, shadow = 0.5) {
  const page = await browser.newPage()
  const { data, day } = await page.evaluate((shadow) => {
    const pad = (n) => String(n).padStart(2, '0')
    const now = new Date()
    const canvas = Object.assign(document.createElement('canvas'), { width: 1500, height: 2000 })
    const c = canvas.getContext('2d')
    c.fillStyle = '#6b5a48'; c.fillRect(0, 0, 1500, 2000)
    c.translate(750, 1000); c.rotate(0.025); c.translate(-520, -860)
    c.fillStyle = '#f4f1ea'; c.fillRect(0, 0, 1040, 1720)
    c.fillStyle = '#2b2b2b'; c.filter = 'blur(0.8px)'
    const center = (text, y, size) => { c.font = `${size}px "Courier New", monospace`; c.textAlign = 'center'; c.fillText(text, 520, y) }
    const row = (left, right, y) => { c.font = 'bold 42px "Courier New", monospace'; c.textAlign = 'left'; c.fillText(left, 60, y); c.textAlign = 'right'; c.fillText(right, 980, y) }
    center('WARUNG BU SRI', 130, 64)
    center('Jl. Semolowaru No 45 Surabaya', 200, 36)
    center('Telp 081234567890', 250, 36)
    row(`${pad(now.getDate())}/${pad(now.getMonth() + 1)}/${now.getFullYear()} 00:05`, 'Kasir Ani', 360)
    row('Nasi Goreng  2 x 15.000', '30.000', 500)
    row('Es Teh       2 x 4.000', '8.000', 580)
    row('Kerupuk      1 x 5.000', '5.000', 660)
    row('TOTAL', 'Rp 43.000', 820)
    row('TUNAI', 'Rp 50.000', 900)
    row('KEMBALI', 'Rp 7.000', 980)
    center('Terima kasih', 1140, 40)
    c.setTransform(1, 0, 0, 1, 0, 0); c.filter = 'none'
    const shade = c.createLinearGradient(0, 0, 1500, 2000)
    shade.addColorStop(0, 'rgb(0 0 0 / 0)'); shade.addColorStop(1, `rgb(0 0 0 / ${shadow})`)
    c.fillStyle = shade; c.fillRect(0, 0, 1500, 2000)
    const pixels = c.getImageData(0, 0, 1500, 2000)
    for (let i = 0; i < pixels.data.length; i += 4) {
      const noise = ((i * 7919) % 29) - 14
      for (let k = 0; k < 3; k++) pixels.data[i + k] += noise
    }
    c.putImageData(pixels, 0, 0)
    return { data: canvas.toDataURL('image/jpeg', 0.85).split(',')[1], day: `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}` }
  }, shadow)
  await page.close()
  await writeFile(path, Buffer.from(data, 'base64'))
  return day
}
