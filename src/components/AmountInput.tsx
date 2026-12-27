import { useLayoutEffect, useRef } from 'react'
import { formatNumber, parseAmount } from '../lib/money'

interface Props {
  value: number
  onChange: (value: number) => void
  label: string
  large?: boolean
  autoFocus?: boolean
}

/** Input Rupiah: keypad angka di HP, titik ribuan otomatis, kursor tetap di tempatnya. */
export function AmountInput({ value, onChange, label, large, autoFocus }: Props) {
  const ref = useRef<HTMLInputElement>(null)
  const digitsAfterCaret = useRef<number | null>(null)
  const text = value ? formatNumber(value) : ''

  useLayoutEffect(() => {
    if (digitsAfterCaret.current === null || !ref.current) return
    let position = text.length
    for (let left = digitsAfterCaret.current; left > 0 && position > 0; position--) {
      if (/\d/.test(text[position - 1]!)) left--
    }
    ref.current.setSelectionRange(position, position)
    digitsAfterCaret.current = null
  })

  return (
    <div className="relative">
      <span aria-hidden className={`absolute left-4 top-1/2 -translate-y-1/2 font-semibold text-muted ${large ? 'text-2xl' : ''}`}>Rp</span>
      <input
        ref={ref}
        aria-label={label}
        className={`field ${large ? 'h-19 bg-teal-tint pl-15 text-4xl font-bold tracking-tight' : 'pl-11'}`}
        inputMode="numeric"
        autoComplete="off"
        placeholder="0"
        autoFocus={autoFocus}
        value={text}
        onChange={(event) => {
          const { value: next, selectionStart } = event.target
          digitsAfterCaret.current = next.slice(selectionStart ?? next.length).replace(/\D/g, '').length
          onChange(parseAmount(next))
        }}
      />
    </div>
  )
}
