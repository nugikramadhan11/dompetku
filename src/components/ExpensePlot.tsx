import { Bar, BarChart, CartesianGrid, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import type { Bucket } from '../lib/analytics'
import { formatCompact, formatRupiah, niceTicks } from '../lib/money'

const tick = { fill: '#62686b', fontSize: 12 }

function BucketTooltip({ active, payload }: { active?: boolean; payload?: readonly { payload?: Bucket }[] }) {
  const bucket = payload?.[0]?.payload
  if (!active || !bucket) return null
  return (
    <div className="rounded-xl bg-yale px-3 py-2 text-sm text-white shadow-lg">
      <div className="text-yale-soft">{bucket.title}</div>
      <div className="font-semibold">{formatRupiah(bucket.expense)}</div>
    </div>
  )
}

export default function ExpensePlot({ buckets }: { buckets: Bucket[] }) {
  const ticks = niceTicks(Math.max(...buckets.map((bucket) => bucket.expense)))
  return (
    <ResponsiveContainer width="100%" height="100%">
      <BarChart data={buckets} margin={{ top: 6, right: 0, bottom: 0, left: 0 }} accessibilityLayer={false}>
        <CartesianGrid vertical={false} stroke="#ececec" />
        <XAxis dataKey="label" tick={tick} tickLine={false} axisLine={{ stroke: '#d9d9d9' }} interval="preserveStartEnd" />
        <YAxis tick={tick} tickLine={false} axisLine={false} width={50} ticks={ticks} domain={[0, ticks.at(-1)!]} tickFormatter={formatCompact} />
        <Tooltip content={<BucketTooltip />} cursor={{ fill: '#ebf0f3' }} isAnimationActive={false} />
        <Bar dataKey="expense" radius={[4, 4, 0, 0]} maxBarSize={24} isAnimationActive={false}>
          {/* Periode berjalan ditonjolkan; sebelumnya sebagai pembanding. */}
          {buckets.map((bucket, i) => <Cell key={bucket.from} fill={i === buckets.length - 1 ? '#3c6e71' : '#a9bbc7'} />)}
        </Bar>
      </BarChart>
    </ResponsiveContainer>
  )
}
