'use client'

interface SessionSizeSelectorProps {
  value: number
  onChange: (size: number) => void
  maxWords: number
}

const PRESET_SIZES = [5, 10, 20, 30, 50]

export function SessionSizeSelector({ value, onChange, maxWords }: SessionSizeSelectorProps) {
  const availableSizes = PRESET_SIZES.filter(size => size <= maxWords)
  
  // Always add maxWords as an option if it's less than 50 and not already in list
  if (maxWords < 50 && !availableSizes.includes(maxWords)) {
    availableSizes.push(maxWords)
    availableSizes.sort((a, b) => a - b)
  }

  return (
    <div className="mb-6">
      <label className="block text-sm font-medium text-gray-700 mb-2">
        Session Size (words)
      </label>
      <div className="flex flex-wrap gap-2">
        {availableSizes.map(size => (
          <button
            key={size}
            onClick={() => onChange(size)}
            className={`px-4 py-2 rounded-lg border transition ${
              value === size
                ? 'bg-blue-600 text-white border-blue-600'
                : 'bg-white text-gray-700 border-gray-300 hover:bg-gray-50'
            }`}
          >
            {size}
          </button>
        ))}
      </div>
      <div className="mt-3">
        <label className="text-xs text-gray-500">Custom size:</label>
        <input
          type="range"
          min={5}
          max={Math.min(50, maxWords)}
          value={value}
          onChange={(e) => onChange(parseInt(e.target.value))}
          className="w-full mt-1"
        />
        <div className="flex justify-between text-xs text-gray-500">
          <span>5</span>
          <span className="font-medium text-blue-600">{value} words</span>
          <span>{Math.min(50, maxWords)}</span>
        </div>
      </div>
    </div>
  )
}
