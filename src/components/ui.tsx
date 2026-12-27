import type { ButtonHTMLAttributes, ReactNode } from 'react'
import { errorMessage } from '../lib/errors'

const variants = {
  primary: 'grad-button text-white hover:brightness-90',
  secondary: 'bg-yale-tint text-yale hover:bg-line',
  onDark: 'bg-white/12 text-white hover:bg-white/20',
  danger: 'bg-danger-soft text-danger hover:bg-danger hover:text-white',
}

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & { variant?: keyof typeof variants }

export function Button({ variant = 'primary', className = '', type = 'button', ...props }: ButtonProps) {
  return (
    <button
      type={type}
      className={`inline-flex min-h-12 items-center justify-center gap-2 rounded-2xl px-4 font-semibold [&>svg]:shrink-0 transition disabled:cursor-not-allowed disabled:opacity-50 ${variants[variant]} ${className}`}
      {...props}
    />
  )
}

export function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="block min-w-0">
      <span className="mb-1.5 block text-sm font-medium text-muted">{label}</span>
      {children}
    </label>
  )
}

interface SegmentedProps<T extends string> {
  label: string
  value: T
  options: { value: T; label: string }[]
  onChange: (value: T) => void
}

export function Segmented<T extends string>({ label, value, options, onChange }: SegmentedProps<T>) {
  return (
    <div role="group" aria-label={label} className="flex rounded-2xl bg-yale/8 p-1">
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          aria-pressed={option.value === value}
          onClick={() => onChange(option.value)}
          className="min-h-11 flex-1 rounded-xl px-2 text-[15px] font-medium text-muted transition-colors aria-pressed:bg-white aria-pressed:font-semibold aria-pressed:text-yale aria-pressed:shadow-sm"
        >
          {option.label}
        </button>
      ))}
    </div>
  )
}

export function Card({ title, action, children }: { title?: string; action?: ReactNode; children: ReactNode }) {
  return (
    <section className="card p-5 sm:p-6">
      {title && (
        <div className="mb-3 flex min-h-6 items-center justify-between gap-3">
          <h2 className="text-[17px] font-bold tracking-tight">{title}</h2>
          {action && <div className="-my-2.5 shrink-0">{action}</div>}
        </div>
      )}
      {children}
    </section>
  )
}

export function PageTitle({ children, action }: { children: ReactNode; action?: ReactNode }) {
  return (
    <header className="band -mb-12 pb-17">
      <div className="flex min-h-12 items-center justify-between gap-3">
        <h1 className="text-2xl font-bold tracking-tight">{children}</h1>
        {action}
      </div>
    </header>
  )
}

export function ErrorNote({ error, onRetry }: { error: unknown; onRetry?: () => void }) {
  if (!error) return null
  return (
    <div role="alert" className="rounded-xl bg-danger-soft p-3.5 text-sm text-danger">
      {errorMessage(error)}
      {onRetry && <button type="button" onClick={onRetry} className="ml-2 min-h-8 font-semibold underline">Coba lagi</button>}
    </div>
  )
}

export function Empty({ children }: { children: ReactNode }) {
  return <p className="py-8 text-center text-muted">{children}</p>
}

export function Skeleton({ className }: { className: string }) {
  return <div aria-hidden className={`animate-pulse rounded-xl bg-yale-tint ${className}`} />
}

export function Meter({ percent, label }: { percent: number; label: string }) {
  return (
    <div role="progressbar" aria-label={label} aria-valuenow={percent} aria-valuemin={0} aria-valuemax={100} className="h-2 overflow-hidden rounded-full bg-teal/15">
      <div className="h-full rounded-full grad-button" style={{ width: `${percent}%` }} />
    </div>
  )
}
