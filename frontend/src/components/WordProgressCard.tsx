'use client'

import type { Word } from '@/types'
import { MasteryBar } from './MasteryBar'

interface WordProgressCardProps {
  word: Word
  onEdit?: () => void
}

export function WordProgressCard({ word, onEdit }: WordProgressCardProps) {
  const totalAttempts = (word.correctCount || 0) + (word.partialCount || 0) + (word.incorrectCount || 0)

  const formatDate = (date?: Date) => {
    if (!date) return 'Never'
    return new Date(date).toLocaleDateString()
  }

  return (
    <div className="bg-white border rounded-lg p-4 hover:shadow-md transition">
      <div className="flex justify-between items-start mb-2">
        <div>
          <h4 className="font-semibold text-gray-900">{word.word}</h4>
          <p className="text-sm text-gray-600">{word.definition}</p>
        </div>
        {onEdit && (
          <button
            onClick={onEdit}
            className="text-blue-600 hover:text-blue-800 text-sm p-1"
          >
            ✏️
          </button>
        )}
      </div>

      <div className="mt-3">
        <MasteryBar mastery={word.masteryScore || 0} size="sm" />
      </div>

      <div className="mt-3 grid grid-cols-2 gap-2 text-xs">
        <div className="text-gray-500">
          Last practiced: <span className="text-gray-700">{formatDate(word.lastPracticed)}</span>
        </div>
        <div className="text-gray-500">
          Total attempts: <span className="text-gray-700">{totalAttempts}</span>
        </div>
      </div>

      {totalAttempts > 0 && (
        <div className="mt-2 flex gap-2 text-xs">
          <span className="bg-green-100 text-green-700 px-2 py-0.5 rounded">
            ✓ {word.correctCount || 0}
          </span>
          <span className="bg-yellow-100 text-yellow-700 px-2 py-0.5 rounded">
            ⚡ {word.partialCount || 0}
          </span>
          <span className="bg-red-100 text-red-700 px-2 py-0.5 rounded">
            ✗ {word.incorrectCount || 0}
          </span>
        </div>
      )}
    </div>
  )
}
