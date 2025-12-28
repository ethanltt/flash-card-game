'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { useAuth } from '@/lib/context'
import { api } from '@/lib/api'

interface Vocabulary {
  id: number
  name: string
  description?: string
  words: any[]
}

export default function VocabulariesPage() {
  const { user, isLoading } = useAuth()
  const router = useRouter()
  const [vocabularies, setVocabularies] = useState<Vocabulary[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    if (!isLoading && !user) {
      router.push('/auth/login')
    }
  }, [user, isLoading, router])

  useEffect(() => {
    if (user) {
      fetchVocabularies()
    }
  }, [user])

  const fetchVocabularies = async () => {
    try {
      const data = await api.get<Vocabulary[]>('/vocabularies')
      setVocabularies(data)
    } catch (error) {
      console.error('Failed to fetch vocabularies:', error)
    } finally {
      setLoading(false)
    }
  }

  if (isLoading || !user) {
    return <div className="flex items-center justify-center min-h-screen">Loading...</div>
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <header className="bg-white shadow">
        <nav className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4">
          <Link href="/dashboard" className="text-blue-600 hover:underline">
            ← Back to Dashboard
          </Link>
        </nav>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <h1 className="text-3xl font-bold mb-8">All Vocabularies</h1>

        {loading ? (
          <div>Loading vocabularies...</div>
        ) : vocabularies.length > 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {vocabularies.map((vocab) => (
              <div key={vocab.id} className="bg-white p-6 rounded-lg shadow hover:shadow-lg transition">
                <h2 className="text-2xl font-semibold mb-2">{vocab.name}</h2>
                <p className="text-gray-600 mb-4">{vocab.description}</p>
                <p className="text-sm text-gray-500 mb-4 font-semibold">{vocab.words.length} words</p>
                <div className="flex gap-2">
                  <Link
                    href={`/vocabularies/${vocab.id}`}
                    className="flex-1 bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded text-center"
                  >
                    View Details
                  </Link>
                  <Link
                    href={`/game?vocab=${vocab.id}`}
                    className="flex-1 bg-green-600 hover:bg-green-700 text-white px-4 py-2 rounded text-center"
                  >
                    Play
                  </Link>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="text-center py-12">
            <p className="text-gray-600 mb-4">No vocabularies found. Create or import one to get started!</p>
            <Link
              href="/import"
              className="inline-block bg-blue-600 hover:bg-blue-700 text-white px-6 py-3 rounded-lg"
            >
              Import Vocabulary
            </Link>
          </div>
        )}
      </main>
    </div>
  )
}
