import { X } from 'lucide-react'
import { useEffect, useRef, type ReactNode } from 'react'

/** Lembar dari bawah di HP, dialog di tengah pada layar lebar. Dipasang = terbuka. */
export function Sheet({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null)

  useEffect(() => {
    const dialog = ref.current!
    dialog.showModal()
    return () => dialog.close()
  }, [])

  return (
    <dialog
      ref={ref}
      aria-label={title}
      onCancel={(event) => { event.preventDefault(); onClose() }}
      onMouseDown={(event) => { if (event.target === event.currentTarget) onClose() }}
      className="sheet m-0 mx-auto mt-auto max-h-[94dvh] w-full max-w-none overflow-y-auto overscroll-contain rounded-t-[2rem] bg-white text-ink sm:my-auto sm:max-w-md sm:rounded-[2rem]"
    >
      <div className="px-5 sm:px-6">
        <div className="sticky top-0 z-10 -mx-1 flex items-center justify-between bg-white px-1 py-2.5">
          <h2 className="text-lg font-bold">{title}</h2>
          <button type="button" onClick={onClose} aria-label="Tutup" className="-mr-2 grid size-11 place-items-center rounded-full text-muted hover:bg-yale-tint">
            <X size={22} />
          </button>
        </div>
        {children}
      </div>
    </dialog>
  )
}
