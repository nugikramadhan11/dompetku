import { Check } from 'lucide-react'
import { useEffect } from 'react'

export function Toast({ message, onDone }: { message: string; onDone: () => void }) {
  useEffect(() => {
    const timer = setTimeout(onDone, 3500)
    return () => clearTimeout(timer)
  }, [message, onDone])
  return (
    <div className="toast pointer-events-none fixed inset-x-4 top-[max(1rem,env(safe-area-inset-top))] z-30 mx-auto flex max-w-sm items-center gap-3 rounded-2xl bg-navy-900 p-3 pr-4 text-white shadow-lift">
      <span className="grid size-9 shrink-0 place-items-center rounded-full bg-teal-600"><Check size={19} aria-hidden /></span>
      <span className="text-[15px] font-medium">{message}</span>
    </div>
  )
}
