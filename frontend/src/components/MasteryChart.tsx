'use client'

import type { MasteryHistoryPoint } from '@/types'

interface MasteryChartProps {
  data: MasteryHistoryPoint[]
  height?: number
}

export function MasteryChart({ data, height = 120 }: MasteryChartProps) {
  if (!data || data.length === 0) {
    return (
      <div className="flex items-center justify-center bg-gray-50 rounded-lg p-4 text-gray-500 text-sm" style={{ height }}>
        No mastery data available yet. Play some games to see your progress!
      </div>
    )
  }

  // Normalize data for chart
  const maxValue = 1 // Mastery is 0-1
  const chartWidth = 100
  const barWidth = Math.min(30, (chartWidth - 10) / data.length)
  const gap = 2

  return (
    <div className="bg-gray-50 rounded-lg p-4">
      <div className="relative" style={{ height }}>
        {/* Y-axis labels */}
        <div className="absolute left-0 top-0 bottom-6 w-8 flex flex-col justify-between text-xs text-gray-500">
          <span>100%</span>
          <span>50%</span>
          <span>0%</span>
        </div>

        {/* Chart area */}
        <div className="ml-10 h-full flex items-end gap-1 pb-6">
          {data.map((point, idx) => {
            const barHeight = (point.averageMastery / maxValue) * (height - 30)
            const getBarColor = (m: number): string => {
              if (m >= 0.8) return 'bg-green-500'
              if (m >= 0.5) return 'bg-yellow-500'
              return 'bg-red-500'
            }

            return (
              <div key={idx} className="flex flex-col items-center group relative" style={{ flex: 1, maxWidth: barWidth }}>
                <div
                  className={`w-full ${getBarColor(point.averageMastery)} rounded-t transition-all hover:opacity-80`}
                  style={{ height: Math.max(4, barHeight) }}
                />
                {/* Tooltip */}
                <div className="absolute bottom-full mb-2 bg-gray-800 text-white text-xs px-2 py-1 rounded opacity-0 group-hover:opacity-100 transition-opacity whitespace-nowrap pointer-events-none z-10">
                  {new Date(point.date).toLocaleDateString()}: {Math.round(point.averageMastery * 100)}%
                </div>
              </div>
            )
          })}
        </div>

        {/* X-axis labels */}
        <div className="ml-10 flex justify-between text-xs text-gray-500 mt-1">
          {data.length > 0 && (
            <>
              <span>{new Date(data[0].date).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}</span>
              {data.length > 1 && (
                <span>{new Date(data[data.length - 1].date).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}</span>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  )
}
