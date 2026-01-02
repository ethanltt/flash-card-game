'use client'

import Link from 'next/link'
import type { LastPlayedVocabulary, GroupMastery } from '@/types'
import { MasteryBar } from './MasteryBar'

interface QuickStartCardProps {
  lastPlayed: LastPlayedVocabulary
}

export function QuickStartCard({ lastPlayed }: QuickStartCardProps) {
  // Find the group that needs the most practice (lowest mastery)
  const suggestedGroup = lastPlayed.suggestedGroup || 
    lastPlayed.groupMastery.reduce((lowest, current) => 
      current.averageMastery < (lowest?.averageMastery ?? 1) ? current : lowest
    , lastPlayed.groupMastery[0])?.group

  // Categorize groups (averageMastery is 0-100 scale)
  const masteredGroups = lastPlayed.groupMastery.filter(g => g.averageMastery >= 80)
  const practiceGroups = lastPlayed.groupMastery.filter(g => g.averageMastery < 80)

  return (
    <div className="bg-gradient-to-r from-blue-600 to-purple-600 rounded-lg shadow-lg p-6 text-white mb-8">
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div className="flex-1">
          <h2 className="text-2xl font-bold mb-2">Continue Learning</h2>
          <p className="text-blue-100 mb-3">{lastPlayed.name}</p>
          
          <div className="text-sm text-blue-100">
            Last played: {new Date(lastPlayed.lastPlayedAt).toLocaleDateString()}
          </div>
        </div>

        <Link
          href={`/game?vocab=${lastPlayed.id}${suggestedGroup ? `&groups=${encodeURIComponent(suggestedGroup)}` : ''}`}
          className="bg-white text-blue-600 hover:bg-blue-50 px-6 py-3 rounded-lg font-semibold transition flex items-center gap-2"
        >
          🎮 Quick Start
        </Link>
      </div>

      {/* Group Mastery Preview */}
      <div className="mt-6 grid grid-cols-1 md:grid-cols-2 gap-4">
        <div>
          <h3 className="text-sm font-medium text-blue-200 mb-2">
            ✓ Mastered ({masteredGroups.length})
          </h3>
          <div className="space-y-1">
            {masteredGroups.length === 0 ? (
              <p className="text-blue-200 text-sm italic">No groups mastered yet</p>
            ) : (
              masteredGroups.slice(0, 3).map(g => (
                <div key={g.group} className="flex justify-between items-center text-sm bg-white/10 rounded px-2 py-1">
                  <span className="truncate">{g.group}</span>
                  <span className="font-medium">{Math.round(g.averageMastery)}%</span>
                </div>
              ))
            )}
            {masteredGroups.length > 3 && (
              <p className="text-blue-200 text-xs">+{masteredGroups.length - 3} more</p>
            )}
          </div>
        </div>

        <div>
          <h3 className="text-sm font-medium text-yellow-200 mb-2">
            📝 Needs Practice ({practiceGroups.length})
          </h3>
          <div className="space-y-1">
            {practiceGroups.length === 0 ? (
              <p className="text-blue-200 text-sm italic">All groups mastered! 🎉</p>
            ) : (
              practiceGroups.slice(0, 3).map(g => (
                <div key={g.group} className="flex justify-between items-center text-sm bg-white/10 rounded px-2 py-1">
                  <span className="truncate">{g.group}</span>
                  <span className="font-medium">{Math.round(g.averageMastery)}%</span>
                </div>
              ))
            )}
            {practiceGroups.length > 3 && (
              <p className="text-yellow-200 text-xs">+{practiceGroups.length - 3} more</p>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
