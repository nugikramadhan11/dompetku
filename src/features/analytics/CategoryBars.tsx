import { categoryIcon } from '../../components/icons'
import { Empty } from '../../components/ui'
import { formatRupiah } from '../../lib/money'
import type { Category, CategoryTotal } from '../../lib/types'

/** Batang mendatar terurut; nilainya tertulis langsung sehingga mudah dibaca di layar kecil. */
export function CategoryBars({ totals, categories }: { totals: CategoryTotal[]; categories: Category[] }) {
  if (totals.length === 0) return <Empty>Belum ada pengeluaran di periode ini.</Empty>
  const sum = totals.reduce((s, t) => s + t.total, 0)
  const max = Math.max(...totals.map((t) => t.total))
  return (
    <ul className="space-y-3.5">
      {totals.map(({ category_id, total }) => {
        const category = categories.find((c) => c.id === category_id)
        const Icon = categoryIcon(category?.icon)
        return (
          <li key={category_id}>
            <div className="mb-1.5 flex items-center gap-2 text-[15px]">
              <Icon size={17} className="text-muted" aria-hidden />
              <span className="min-w-0 flex-1 truncate">{category?.name ?? 'Kategori'}</span>
              <span className="text-sm text-muted tabular-nums">{Math.round((total / sum) * 100)}%</span>
              <span className="font-semibold tabular-nums">{formatRupiah(total)}</span>
            </div>
            <div className="h-2.5 rounded-r-full bg-teal" style={{ width: `max(3px, ${(total / max) * 100}%)` }} />
          </li>
        )
      })}
    </ul>
  )
}
