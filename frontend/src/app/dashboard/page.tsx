'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { useAuth } from '@/lib/context'
import { api } from '@/lib/api'
import { QuickStartCard, MasteryBar } from '@/components'
import type { LastPlayedVocabulary, GroupMastery } from '@/types'

interface Vocabulary {
  id: number
  name: string
  description?: string
  words: any[]
}

interface Recommendation {
  vocabulary_id: number
  vocabulary_name: string
  reason: string
  priority: number
}

interface ReviewStats {
  total_review_words: number
  vocabularies: { vocabulary_id: number; vocabulary_name: string; review_count: number }[]
}

export default function DashboardPage() {
  const { user, isLoading, logout } = useAuth()
  const router = useRouter()
  const [vocabularies, setVocabularies] = useState<Vocabulary[]>([])
  const [recommendations, setRecommendations] = useState<Recommendation[]>([])
  const [lastPlayed, setLastPlayed] = useState<LastPlayedVocabulary | null>(null)
  const [reviewStats, setReviewStats] = useState<ReviewStats | null>(null)
  const [loadingVocab, setLoadingVocab] = useState(true)
  const [loadingRec, setLoadingRec] = useState(true)
  const [loadingLastPlayed, setLoadingLastPlayed] = useState(true)
  const [loadingReview, setLoadingReview] = useState(true)

  useEffect(() => {
    if (!isLoading && !user) {
      router.push('/auth/login')
    }
  }, [user, isLoading, router])

  useEffect(() => {
    if (user) {
      fetchVocabularies()
      fetchRecommendations()
      fetchLastPlayed()
      fetchReviewStats()
    }
  }, [user])

  const fetchVocabularies = async () => {
    try {
      const data = await api.get<Vocabulary[]>('/vocabularies')
      setVocabularies(data)
    } catch (error) {
      console.error('Failed to fetch vocabularies:', error)
    } finally {
      setLoadingVocab(false)
    }
  }

  const fetchRecommendations = async () => {
    try {
      const data = await api.get<Recommendation[]>('/recommendations')
      setRecommendations(data)
    } catch (error) {
      console.error('Failed to fetch recommendations:', error)
    } finally {
      setLoadingRec(false)
    }
  }

  const fetchLastPlayed = async () => {
    try {
      // Try to get last played vocabulary with mastery data
      const data = await api.getLastPlayedVocabulary()
      if (data) {
        setLastPlayed(data)
      }
    } catch (error) {
      console.error('Failed to fetch last played:', error)
      // Fallback: try to construct from vocabularies and mastery
      try {
        const vocabs = await api.get<any[]>('/vocabularies')
        if (vocabs.length > 0) {
          // Get the first vocab's mastery as fallback
          const masteryData = await api.getMasteryByGroup(String(vocabs[0].id))
          setLastPlayed({
            id: String(vocabs[0].id),
            name: vocabs[0].name,
            description: vocabs[0].description,
            lastPlayedAt: new Date(),
            groupMastery: masteryData,
          })
        }
      } catch {
        // Ignore fallback errors
      }
    } finally {
      setLoadingLastPlayed(false)
    }
  }

  const fetchReviewStats = async () => {
    try {
      const data = await api.getReviewStats()
      setReviewStats(data)
    } catch (error) {
      console.error('Failed to fetch review stats:', error)
    } finally {
      setLoadingReview(false)
    }
  }

  if (isLoading || !user) {
    return <div className="flex items-center justify-center min-h-screen">Loading...</div>
  }

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <header className="bg-white shadow">
        <nav className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4 flex justify-between items-center">
          <h1 className="text-2xl font-bold text-blue-600">Flash Cards</h1>
          <div className="flex items-center gap-4">
            <span className="text-gray-700">Welcome, {user.username}!</span>
            <button
              onClick={logout}
              className="bg-red-500 hover:bg-red-600 text-white px-4 py-2 rounded-lg"
            >
              Logout
            </button>
          </div>
        </nav>
      </header>

      {/* Main Content */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Quick Actions */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-8">
          <Link
            href="/import"
            className="bg-blue-500 hover:bg-blue-600 text-white p-6 rounded-lg text-center font-semibold"
          >
            📥 Import Vocabulary
          </Link>
          <Link
            href="/vocabularies"
            className="bg-green-500 hover:bg-green-600 text-white p-6 rounded-lg text-center font-semibold"
          >
            📚 View All Vocabularies
          </Link>
          <Link
            href="/game"
            className="bg-purple-500 hover:bg-purple-600 text-white p-6 rounded-lg text-center font-semibold"
          >
            🎮 Play Game
          </Link>
        </div>

        {/* Quick Start Section - Last Played Vocabulary */}
        {!loadingLastPlayed && lastPlayed && lastPlayed.groupMastery.length > 0 && (
          <QuickStartCard lastPlayed={lastPlayed} />
        )}

        {/* Quick Review Section - Words needing review */}
        {!loadingReview && reviewStats && reviewStats.total_review_words > 0 && (
          <div className="bg-gradient-to-r from-orange-500 to-red-500 rounded-lg shadow-lg p-6 text-white mb-8">
            <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
              <div className="flex-1">
                <h2 className="text-2xl font-bold mb-2">Quick Review</h2>
                <p className="text-orange-100 mb-2">
                  {reviewStats.total_review_words} word{reviewStats.total_review_words !== 1 ? 's' : ''} need{reviewStats.total_review_words === 1 ? 's' : ''} review
                </p>
                <p className="text-sm text-orange-200">
                  Practice words you got partially correct or incorrect
                </p>
              </div>
              <Link
                href={`/game?review=true${reviewStats.vocabularies.length === 1 ? `&vocab=${reviewStats.vocabularies[0].vocabulary_id}` : ''}`}
                className="bg-white text-orange-600 hover:bg-orange-50 px-6 py-3 rounded-lg font-semibold transition flex items-center gap-2"
              >
                🔄 Start Review
              </Link>
            </div>

            {/* Vocabulary breakdown */}
            {reviewStats.vocabularies.length > 1 && (
              <div className="mt-4 grid grid-cols-2 md:grid-cols-3 gap-2">
                {reviewStats.vocabularies.slice(0, 6).map((v) => (
                  <Link
                    key={v.vocabulary_id}
                    href={`/game?vocab=${v.vocabulary_id}&review=true`}
                    className="bg-white/10 hover:bg-white/20 rounded px-3 py-2 text-sm transition"
                  >
                    <span className="truncate block">{v.vocabulary_name}</span>
                    <span className="text-orange-200 text-xs">{v.review_count} words</span>
                  </Link>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Recommendations Section */}
        {recommendations.length > 0 && (
          <div className="mb-8">
            <h2 className="text-2xl font-bold mb-4">Recommended for You</h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {recommendations.map((rec) => (
                <div key={rec.vocabulary_id} className="bg-white p-4 rounded-lg shadow">
                  <h3 className="font-semibold text-lg mb-2">{rec.vocabulary_name}</h3>
                  <p className="text-gray-600 mb-3 capitalize">{rec.reason.replace('_', ' ')}</p>
                  <Link
                    href={`/game?vocab=${rec.vocabulary_id}`}
                    className="inline-block bg-blue-500 hover:bg-blue-600 text-white px-4 py-2 rounded"
                  >
                    Practice Now
                  </Link>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Vocabularies Section */}
        <div>
          <h2 className="text-2xl font-bold mb-4">Your Vocabularies</h2>
          {loadingVocab ? (
            <div>Loading vocabularies...</div>
          ) : vocabularies.length > 0 ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {vocabularies.map((vocab) => (
                <div key={vocab.id} className="bg-white p-4 rounded-lg shadow hover:shadow-lg transition">
                  <h3 className="font-semibold text-lg mb-2">{vocab.name}</h3>
                  <p className="text-gray-600 mb-3">{vocab.description}</p>
                  <p className="text-sm text-gray-500 mb-4">{vocab.words.length} words</p>
                  <div className="flex gap-2">
                    <Link
                      href={`/game?vocab=${vocab.id}`}
                      className="flex-1 bg-blue-500 hover:bg-blue-600 text-white px-3 py-2 rounded text-center text-sm"
                    >
                      Play
                    </Link>
                    <Link
                      href={`/vocabularies/${vocab.id}`}
                      className="flex-1 bg-gray-500 hover:bg-gray-600 text-white px-3 py-2 rounded text-center text-sm"
                    >
                      View
                    </Link>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="text-center py-12">
              <p className="text-gray-600 mb-4">No vocabularies yet. Start by importing one!</p>
              <Link
                href="/import"
                className="inline-block bg-blue-500 hover:bg-blue-600 text-white px-6 py-3 rounded-lg"
              >
                Import Vocabulary
              </Link>
            </div>
          )}
        </div>
      </main>
    </div>
  )
}
