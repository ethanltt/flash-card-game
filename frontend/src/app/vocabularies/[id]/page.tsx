'use client'

import { useEffect, useState } from 'react'
import { useRouter, useParams } from 'next/navigation'
import Link from 'next/link'
import { useAuth } from '@/lib/context'
import { api } from '@/lib/api'

interface Word {
  id: number
  word: string
  definition: string
  vocabulary_id: number
  created_at: string
  accuracy: number
  mastery_level: number
}

interface Vocabulary {
  id: number
  name: string
  description?: string
  words: Word[]
}

export default function VocabularyDetailPage() {
  const { user, isLoading } = useAuth()
  const router = useRouter()
  const params = useParams()
  const vocabularyId = params.id as string

  const [vocabulary, setVocabulary] = useState<Vocabulary | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    if (!isLoading && !user) {
      router.push('/auth/login')
    }
  }, [user, isLoading, router])

  useEffect(() => {
    if (user && vocabularyId) {
      const fetchVocabulary = async () => {
        try {
          setLoading(true)
          const data: any = await api.get(`/vocabularies/${vocabularyId}`)
          setVocabulary(data)
        } catch (err: any) {
          setError(err.response?.data?.detail || 'Failed to load vocabulary')
        } finally {
          setLoading(false)
        }
      }
      fetchVocabulary()
    }
  }, [user, vocabularyId])

  if (isLoading || !user) {
    return <div className="flex items-center justify-center min-h-screen">Loading...</div>
  }

  if (loading) {
    return <div className="flex items-center justify-center min-h-screen">Loading vocabulary...</div>
  }

  if (error) {
    return (
      <div className="min-h-screen bg-gray-50 p-8">
        <div className="max-w-4xl mx-auto">
          <div className="bg-red-50 border border-red-200 rounded-lg p-4 mb-4">
            <p className="text-red-700">{error}</p>
          </div>
          <Link href="/dashboard" className="text-blue-600 hover:underline">
            ← Back to Dashboard
          </Link>
        </div>
      </div>
    )
  }

  if (!vocabulary) {
    return (
      <div className="min-h-screen bg-gray-50 p-8">
        <div className="max-w-4xl mx-auto">
          <p className="text-gray-600">Vocabulary not found</p>
          <Link href="/dashboard" className="text-blue-600 hover:underline">
            ← Back to Dashboard
          </Link>
        </div>
      </div>
    )
  }

  const fetchVocabulary = async () => {
    try {
      setLoading(true)
      const data: any = await api.get(`/vocabularies/${vocabularyId}`)
      setVocabulary(data)
    } catch (err: any) {
      setError(err.response?.data?.detail || 'Failed to load vocabulary')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <header className="bg-white shadow">
        <nav className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4">
          <Link href="/dashboard" className="text-blue-600 hover:underline">
            ← Back to Dashboard
          </Link>
        </nav>
      </header>

      {/* Main Content */}
      <main className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <div className="bg-white rounded-lg shadow p-8">
          <div className="flex justify-between items-start mb-8">
            <div>
              <h1 className="text-3xl font-bold text-gray-900">{vocabulary.name}</h1>
              {vocabulary.description && (
                <p className="text-gray-600 mt-2">{vocabulary.description}</p>
              )}
              <p className="text-gray-500 text-sm mt-2">
                {vocabulary.words.length} word{vocabulary.words.length !== 1 ? 's' : ''}
              </p>
            </div>
            <Link
              href={`/game?vocab=${vocabulary.id}`}
              className="bg-blue-500 hover:bg-blue-600 text-white px-4 py-2 rounded-lg font-medium"
            >
              Play Game
            </Link>
          </div>

          {/* Words List */}
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="bg-gray-100 border-b">
                <tr>
                  <th className="px-4 py-3 text-left text-sm font-semibold text-gray-700">Word</th>
                  <th className="px-4 py-3 text-left text-sm font-semibold text-gray-700">Definition</th>
                  <th className="px-4 py-3 text-left text-sm font-semibold text-gray-700">Accuracy</th>
                  <th className="px-4 py-3 text-left text-sm font-semibold text-gray-700">Mastery</th>
                </tr>
              </thead>
              <tbody>
                {vocabulary.words.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="px-4 py-8 text-center text-gray-500">
                      No words in this vocabulary yet
                    </td>
                  </tr>
                ) : (
                  vocabulary.words.map((word, idx) => (
                    <tr key={word.id} className={idx % 2 === 0 ? 'bg-white' : 'bg-gray-50'}>
                      <td className="px-4 py-3 text-sm font-medium text-gray-900">{word.word}</td>
                      <td className="px-4 py-3 text-sm text-gray-600">{word.definition}</td>
                      <td className="px-4 py-3 text-sm text-gray-600">
                        {word.accuracy > 0 ? `${word.accuracy.toFixed(1)}%` : '-'}
                      </td>
                      <td className="px-4 py-3 text-sm text-gray-600">
                        {word.mastery_level > 0 ? `${word.mastery_level.toFixed(1)}%` : '-'}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </main>
    </div>
  )
}
