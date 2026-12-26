import { useSyncExternalStore } from 'react'

const KEY = 'saldo-disembunyikan'
const listeners = new Set<() => void>()
let hidden = localStorage.getItem(KEY) === '1'

function toggle() {
  hidden = !hidden
  localStorage.setItem(KEY, hidden ? '1' : '0')
  listeners.forEach((notify) => notify())
}

function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => { listeners.delete(listener) }
}

/** Pilihan menyembunyikan saldo, diingat di perangkat ini. */
export function useHiddenBalance() {
  return { hidden: useSyncExternalStore(subscribe, () => hidden), toggle }
}
