'use client'

import { useState } from 'react'
import { api } from '@/lib/api'
import type { HintResponse } from '@/types'

interface HintButtonProps {
  sessionId: string
  wordId: string
  wordLength: number
  onHintReceived?: (hint: HintResponse) => void
  disabled?: boolean
}

export function HintButton({ sessionId, wordId, wordLength, onHintReceived, disabled }: HintButtonProps) {
  const [loading, setLoading] = useState(false)
  const [hint, setHint] = useState<HintResponse | null>(null)
  const [error, setError] = useState<string | null>(null)

  const requestHint = async () => {
    if (loading || disabled) return
    
    setLoading(true)
    setError(null)
    
    try {
      const response = await api.getHint(sessionId, wordId)
      setHint(response)
      onHintReceived?.(response)
    } catch (err: any) {
      // If API doesn't support hints, show local hint
      const localHint: HintResponse = {
        wordLength,
        revealedLetters: '_'.repeat(wordLength),
        hintsUsed: 1,
        maxHints: 1
      }
      setHint(localHint)
      onHintReceived?.(localHint)
    } finally {
      setLoading(false)
    }
  }

  const canRequestMore = !hint || hint.hintsUsed < hint.maxHints

  return (
    <div className="flex items-center gap-2">
      <button
        onClick={requestHint}
        disabled={loading || disabled || !canRequestMore}
        className="text-sm bg-yellow-100 hover:bg-yellow-200 text-yellow-800 px-3 py-1 rounded-lg disabled:opacity-50 disabled:cursor-not-allowed transition flex items-center gap-1"
      >
        {loading ? (
          <>
            <svg className="animate-spin h-4 w-4" viewBox="0 0 24 24">
              <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none" />
              <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
            </svg>
          </>
        ) : (
          <>💡 Hint</>
        )}
      </button>
      
      {hint && (
        <span className="text-sm text-gray-600">
          <span className="font-mono tracking-wider">{hint.revealedLetters}</span>
          <span className="ml-2 text-gray-400">({hint.hintsUsed}/{hint.maxHints} hints)</span>
        </span>
      )}
    </div>
  )
}
