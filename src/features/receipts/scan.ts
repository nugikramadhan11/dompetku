import coreUrl from 'tesseract.js-core/tesseract-core-simd-lstm.wasm.js?url'
import workerUrl from 'tesseract.js/dist/worker.min.js?url'

const fullUrl = (path: string) => new URL(path, window.location.origin).href

async function draw(file: Blob, maxSide: number): Promise<HTMLCanvasElement> {
  const image = await createImageBitmap(file).catch(() => { throw new Error('Foto ini tidak bisa dibuka. Coba foto ulang.') })
  const scale = Math.min(1, maxSide / Math.max(image.width, image.height))
  const canvas = document.createElement('canvas')
  canvas.width = Math.round(image.width * scale)
  canvas.height = Math.round(image.height * scale)
  const context = canvas.getContext('2d')!
  context.fillStyle = '#fff'
  context.fillRect(0, 0, canvas.width, canvas.height)
  context.drawImage(image, 0, 0, canvas.width, canvas.height)
  image.close()
  return canvas
}

/** Versi kecil untuk diarsipkan: tetap terbaca, sekitar 100-300 KB. */
export async function compressPhoto(file: Blob): Promise<Blob> {
  const canvas = await draw(file, 1600)
  return new Promise((resolve, reject) =>
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('Foto gagal diproses. Coba foto ulang.'))), 'image/jpeg', 0.72))
}

/** Membaca teks nota di perangkat ini. Foto tidak dikirim ke layanan OCR mana pun. */
export async function readText(file: Blob, onProgress: (percent: number) => void): Promise<string> {
  const files = { worker: fullUrl(workerUrl), core: fullUrl(coreUrl), data: fullUrl('/ocr/ind.traineddata.gz') }
  if (!navigator.onLine) {
    const ready = 'caches' in window && (await Promise.all(Object.values(files).map((file) => caches.match(file, { ignoreVary: true })))).every(Boolean)
    if (!ready) throw new Error('OCR_NOT_READY')
  }
  const { createWorker, OEM, PSM } = await import('tesseract.js')
  const canvas = await draw(file, 2200)
  const worker = await createWorker('ind', OEM.LSTM_ONLY, {
    workerPath: files.worker,
    // Worker biasa (bukan blob) supaya unduhannya lewat service worker dan tersedia offline.
    workerBlobURL: false,
    corePath: files.core,
    langPath: fullUrl('/ocr'),
    logger: (m) => { if (m.status === 'recognizing text') onProgress(Math.round(m.progress * 100)) },
  })
  try {
    await worker.setParameters({
      // Satu blok: harga di kolom kanan tetap sebaris dengan nama barangnya.
      tessedit_pageseg_mode: PSM.SINGLE_BLOCK,
      preserve_interword_spaces: '1',
      // Ambang lokal (Sauvola): lebih tahan terhadap bayangan daripada ambang bawaan.
      thresholding_method: '2',
    } as Parameters<typeof worker.setParameters>[0])
    return (await worker.recognize(canvas, { rotateAuto: true })).data.text
  } finally {
    await worker.terminate()
  }
}
