'use client'

interface MasteryBarProps {
  mastery: number
  showLabel?: boolean
  size?: 'sm' | 'md' | 'lg'
}

export function MasteryBar({ mastery, showLabel = true, size = 'md' }: MasteryBarProps) {
  const getBarColor = (m: number): string => {
    if (m >= 0.8) return 'bg-green-500'
    if (m >= 0.5) return 'bg-yellow-500'
    return 'bg-red-500'
  }

  const getTextColor = (m: number): string => {
    if (m >= 0.8) return 'text-green-700'
    if (m >= 0.5) return 'text-yellow-700'
    return 'text-red-700'
  }

  const heightClass = {
    sm: 'h-1.5',
    md: 'h-2',
    lg: 'h-3',
  }

  return (
    <div className="flex items-center gap-2">
      <div className={`flex-1 bg-gray-200 rounded-full ${heightClass[size]}`}>
        <div
          className={`${heightClass[size]} rounded-full transition-all ${getBarColor(mastery)}`}
          style={{ width: `${Math.min(mastery * 100, 100)}%` }}
        />
      </div>
      {showLabel && (
        <span className={`text-xs font-medium ${getTextColor(mastery)} min-w-[3rem] text-right`}>
          {Math.round(mastery * 100)}%
        </span>
      )}
    </div>
  )
}
