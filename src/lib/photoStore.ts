import { createStore, del, get, set } from 'idb-keyval'

/** Foto nota yang menunggu dikirim. Terlalu besar untuk localStorage, jadi disimpan di IndexedDB. */
const store = () => createStore('dompet-foto', 'antrean')

export async function keepPhoto(id: string, photo: Blob) {
  // Minta browser tidak membuang data ini saat memori HP menipis; boleh ditolak.
  void navigator.storage?.persist?.().catch(() => undefined)
  await set(id, await photo.arrayBuffer(), store())
}

export async function loadPhoto(id: string): Promise<Blob | undefined> {
  const data = await get<ArrayBuffer>(id, store())
  return data && new Blob([data], { type: 'image/jpeg' })
}

export const dropPhoto = (id: string) => del(id, store()).catch(() => undefined)
