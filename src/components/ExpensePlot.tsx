import { Bar, BarChart, CartesianGrid, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import type { Bucket } from '../lib/analytics'
import { formatCompact, formatRupiah, niceTicks } from '../lib/money'

const tick = { fill: '#56657a', fontSize: 12 }

function BucketTooltip({ active, payload }: { active?: boolean; payload?: readonly { payload?: Bucket }[] }) {
  const bucket = payload?.[0]?.payload
  if (!active || !bucket) return null
  return (
    <div className="rounded-xl bg-navy-900 px-3 py-2 text-sm text-white shadow-lg">
      <div className="text-navy-300">{bucket.title}</div>
      <div className="font-semibold">{formatRupiah(bucket.expense)}</div>
    </div>
  )
}

export default function ExpensePlot({ buckets }: { buckets: Bucket[] }) {
  const ticks = niceTicks(Math.max(...buckets.map((bucket) => bucket.expense)))
  return (
    <ResponsiveContainer width="100%" height="100%">
      <BarChart data={buckets} margin={{ top: 6, right: 0, bottom: 0, left: 0 }} accessibilityLayer={false}>
        <CartesianGrid vertical={false} stroke="#e6ebf2" />
        <XAxis dataKey="label" tick={tick} tickLine={false} axisLine={{ stroke: '#dfe6ee' }} interval="preserveStartEnd" />
        <YAxis tick={tick} tickLine={false} axisLine={false} width={50} ticks={ticks} domain={[0, ticks.at(-1)!]} tickFormatter={formatCompact} />
        <Tooltip content={<BucketTooltip />} cursor={{ fill: '#eaf0f8' }} isAnimationActive={false} />
        <Bar dataKey="expense" radius={[4, 4, 0, 0]} maxBarSize={24} isAnimationActive={false}>
          {/* Periode berjalan ditonjolkan; sebelumnya sebagai pembanding. */}
          {buckets.map((bucket, i) => <Cell key={bucket.from} fill={i === buckets.length - 1 ? '#0d9488' : '#8fa9c9'} />)}
        </Bar>
      </BarChart>
    </ResponsiveContainer>
  )
}
