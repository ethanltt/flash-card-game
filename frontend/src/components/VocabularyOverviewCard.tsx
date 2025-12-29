'use client'

import type { VocabularyOverview } from '@/types'
import { MasteryBar } from './MasteryBar'

interface VocabularyOverviewCardProps {
  overview: VocabularyOverview
}

export function VocabularyOverviewCard({ overview }: VocabularyOverviewCardProps) {
  return (
    <div className="bg-white rounded-lg shadow p-6">
      <h2 className="text-xl font-semibold mb-4">Vocabulary Overview</h2>
      
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
        <div className="bg-blue-50 rounded-lg p-4 text-center">
          <p className="text-2xl font-bold text-blue-600">{overview.totalWords}</p>
          <p className="text-sm text-gray-600">Total Words</p>
        </div>
        <div className="bg-green-50 rounded-lg p-4 text-center">
          <p className="text-2xl font-bold text-green-600">{overview.masteredCount}</p>
          <p className="text-sm text-gray-600">Mastered (≥80%)</p>
        </div>
        <div className="bg-red-50 rounded-lg p-4 text-center">
          <p className="text-2xl font-bold text-red-600">{overview.needsPracticeCount}</p>
          <p className="text-sm text-gray-600">Needs Practice (&lt;50%)</p>
        </div>
        <div className="bg-gray-50 rounded-lg p-4 text-center">
          <p className="text-2xl font-bold text-gray-600">
            {overview.lastPlayed 
              ? new Date(overview.lastPlayed).toLocaleDateString() 
              : 'Never'}
          </p>
          <p className="text-sm text-gray-600">Last Played</p>
        </div>
      </div>

      <div className="mb-2">
        <div className="flex justify-between mb-1">
          <span className="font-medium">Overall Mastery</span>
          <span className="font-semibold">{Math.round((overview.overallMastery || 0) * 100)}%</span>
        </div>
        <MasteryBar mastery={overview.overallMastery || 0} showLabel={false} size="lg" />
      </div>
    </div>
  )
}
