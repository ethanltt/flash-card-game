'use client'

import { useEffect, useState, useCallback } from 'react'
import { useRouter, useParams } from 'next/navigation'
import Link from 'next/link'
import { useAuth } from '@/lib/context'
import { api } from '@/lib/api'
import { MasteryBar, MasteryChart, VocabularyOverviewCard } from '@/components'
import type { GroupMastery, Word, Vocabulary, VocabularyOverview, MasteryHistoryPoint } from '@/types'

interface VocabularyData {
  id: number
  name: string
  description?: string
  google_sheet_url?: string
  is_archived?: boolean
  words: Word[]
}

interface EditingWord {
  id: string
  word: string
  definition: string
  group: string
}

export default function VocabularyDetailPage() {
  const { user, isLoading } = useAuth()
  const router = useRouter()
  const params = useParams()
  const vocabularyId = params.id as string

  const [vocabulary, setVocabulary] = useState<VocabularyData | null>(null)
  const [groupMastery, setGroupMastery] = useState<GroupMastery[]>([])
  const [vocabularyOverview, setVocabularyOverview] = useState<VocabularyOverview | null>(null)
  const [masteryHistory, setMasteryHistory] = useState<MasteryHistoryPoint[]>([])
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const [error, setError] = useState('')
  const [selectedGroups, setSelectedGroups] = useState<string[]>([])
  const [editingWord, setEditingWord] = useState<EditingWord | null>(null)
  const [editingVocab, setEditingVocab] = useState(false)
  const [vocabName, setVocabName] = useState('')
  const [vocabDescription, setVocabDescription] = useState('')
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false)
  const [deleting, setDeleting] = useState(false)

  useEffect(() => {
    if (!isLoading && !user) {
      router.push('/auth/login')
    }
  }, [user, isLoading, router])

  const fetchVocabulary = useCallback(async () => {
    try {
      setLoading(true)
      const data: any = await api.get(`/vocabularies/${vocabularyId}`)
      setVocabulary(data)
      setVocabName(data.name)
      setVocabDescription(data.description || '')
      
      // Extract unique groups and select all by default
      const groups = [...new Set(data.words.map((w: Word) => w.group || 'Ungrouped'))]
      setSelectedGroups(groups as string[])
    } catch (err: any) {
      setError(err.response?.data?.detail || 'Failed to load vocabulary')
    } finally {
      setLoading(false)
    }
  }, [vocabularyId])

  const fetchMastery = useCallback(async () => {
    try {
      const data = await api.getMasteryByGroup(vocabularyId)
      setGroupMastery(data)
    } catch (err) {
      console.error('Failed to fetch mastery:', err)
    }
  }, [vocabularyId])

  // Fetch vocabulary overview (FR-009-02)
  const fetchOverview = useCallback(async () => {
    try {
      const data = await api.getVocabularyOverview(vocabularyId)
      setVocabularyOverview(data)
    } catch (err) {
      console.error('Failed to fetch overview:', err)
      // Generate overview from local data as fallback
      if (vocabulary) {
        const words = vocabulary.words
        const totalWords = words.length
        const totalMastery = words.reduce((sum, w) => sum + (w.masteryScore || 0), 0)
        const overallMastery = totalWords > 0 ? totalMastery / totalWords : 0
        const masteredCount = words.filter(w => (w.masteryScore || 0) >= 0.8).length
        const needsPracticeCount = words.filter(w => (w.masteryScore || 0) < 0.5).length
        
        setVocabularyOverview({
          vocabularyId: String(vocabulary.id),
          vocabularyName: vocabulary.name,
          totalWords,
          overallMastery,
          masteredCount,
          needsPracticeCount,
          groupMastery: groupMastery,
        })
      }
    }
  }, [vocabularyId, vocabulary, groupMastery])

  // Fetch mastery history for trend chart (FR-009-03)
  const fetchMasteryHistory = useCallback(async () => {
    try {
      const data = await api.getMasteryHistory(vocabularyId)
      setMasteryHistory(data)
    } catch (err) {
      console.error('Failed to fetch mastery history:', err)
    }
  }, [vocabularyId])

  useEffect(() => {
    if (user && vocabularyId) {
      fetchVocabulary()
      fetchMastery()
      fetchOverview()
      fetchMasteryHistory()
    }
  }, [user, vocabularyId, fetchVocabulary, fetchMastery, fetchOverview, fetchMasteryHistory])

  const handleRefresh = async () => {
    if (!vocabulary?.google_sheet_url) return
    
    setRefreshing(true)
    try {
      await api.refreshVocabulary(vocabularyId)
      await fetchVocabulary()
      await fetchMastery()
    } catch (err: any) {
      setError(err.response?.data?.detail || 'Failed to refresh from Google Sheets')
    } finally {
      setRefreshing(false)
    }
  }

  const handleUpdateVocab = async () => {
    try {
      await api.updateVocabulary(vocabularyId, {
        name: vocabName,
        description: vocabDescription,
      })
      setVocabulary({ ...vocabulary!, name: vocabName, description: vocabDescription })
      setEditingVocab(false)
    } catch (err: any) {
      setError(err.response?.data?.detail || 'Failed to update vocabulary')
    }
  }

  const handleArchive = async () => {
    try {
      await api.updateVocabulary(vocabularyId, { isArchived: !vocabulary?.is_archived })
      setVocabulary({ ...vocabulary!, is_archived: !vocabulary?.is_archived })
    } catch (err: any) {
      setError(err.response?.data?.detail || 'Failed to archive vocabulary')
    }
  }

  const handleDelete = async () => {
    setDeleting(true)
    try {
      await api.deleteVocabulary(vocabularyId)
      router.push('/vocabularies')
    } catch (err: any) {
      setError(err.response?.data?.detail || 'Failed to delete vocabulary')
      setDeleting(false)
    }
  }

  const handleUpdateWord = async () => {
    if (!editingWord) return
    
    try {
      await api.updateWord(vocabularyId, editingWord.id, {
        word: editingWord.word,
        definition: editingWord.definition,
        group: editingWord.group,
      })
      await fetchVocabulary()
      setEditingWord(null)
    } catch (err: any) {
      setError(err.response?.data?.detail || 'Failed to update word')
    }
  }

  const toggleGroupSelection = (group: string) => {
    setSelectedGroups(prev =>
      prev.includes(group)
        ? prev.filter(g => g !== group)
        : [...prev, group]
    )
  }

  const selectAllGroups = () => {
    const allGroups = [...new Set(vocabulary?.words.map(w => w.group || 'Ungrouped'))]
    setSelectedGroups(allGroups as string[])
  }

  const deselectAllGroups = () => {
    setSelectedGroups([])
  }

  const getMasteryColor = (mastery: number): string => {
    if (mastery >= 0.8) return 'bg-green-500'
    if (mastery >= 0.5) return 'bg-yellow-500'
    return 'bg-red-500'
  }

  const getMasteryTextColor = (mastery: number): string => {
    if (mastery >= 0.8) return 'text-green-700'
    if (mastery >= 0.5) return 'text-yellow-700'
    return 'text-red-700'
  }

  const getWordMasteryColor = (mastery?: number): string => {
    if (mastery === undefined) return 'text-gray-400'
    if (mastery >= 0.8) return 'text-green-600'
    if (mastery >= 0.5) return 'text-yellow-600'
    return 'text-red-600'
  }

  // Group words by their group field
  const groupedWords = vocabulary?.words.reduce((acc, word) => {
    const group = word.group || 'Ungrouped'
    if (!acc[group]) acc[group] = []
    acc[group].push(word)
    return acc
  }, {} as Record<string, Word[]>) || {}

  const groups = Object.keys(groupedWords).sort()

  if (isLoading || !user) {
    return <div className="flex items-center justify-center min-h-screen">Loading...</div>
  }

  if (loading) {
    return <div className="flex items-center justify-center min-h-screen">Loading vocabulary...</div>
  }

  if (error && !vocabulary) {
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

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <header className="bg-white shadow">
        <nav className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4">
          <Link href="/vocabularies" className="text-blue-600 hover:underline">
            ← Back to Vocabularies
          </Link>
        </nav>
      </header>

      {/* Main Content */}
      <main className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {error && (
          <div className="bg-red-50 border border-red-200 rounded-lg p-4 mb-6">
            <p className="text-red-700">{error}</p>
            <button onClick={() => setError('')} className="text-red-600 underline text-sm mt-1">
              Dismiss
            </button>
          </div>
        )}

        {/* Vocabulary Header */}
        <div className="bg-white rounded-lg shadow p-6 mb-6">
          {editingVocab ? (
            <div className="space-y-4">
              <input
                type="text"
                value={vocabName}
                onChange={(e) => setVocabName(e.target.value)}
                className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 text-xl font-bold"
              />
              <textarea
                value={vocabDescription}
                onChange={(e) => setVocabDescription(e.target.value)}
                className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                placeholder="Description (optional)"
                rows={2}
              />
              <div className="flex gap-2">
                <button
                  onClick={handleUpdateVocab}
                  className="bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded-lg"
                >
                  Save
                </button>
                <button
                  onClick={() => {
                    setEditingVocab(false)
                    setVocabName(vocabulary.name)
                    setVocabDescription(vocabulary.description || '')
                  }}
                  className="bg-gray-300 hover:bg-gray-400 text-gray-800 px-4 py-2 rounded-lg"
                >
                  Cancel
                </button>
              </div>
            </div>
          ) : (
            <div className="flex justify-between items-start">
              <div className="flex-1">
                <div className="flex items-center gap-3">
                  <h1 className="text-3xl font-bold text-gray-900">{vocabulary.name}</h1>
                  {vocabulary.is_archived && (
                    <span className="bg-gray-200 text-gray-600 px-2 py-1 rounded text-sm">Archived</span>
                  )}
                </div>
                {vocabulary.description && (
                  <p className="text-gray-600 mt-2">{vocabulary.description}</p>
                )}
                <p className="text-gray-500 text-sm mt-2">
                  {vocabulary.words.length} word{vocabulary.words.length !== 1 ? 's' : ''} • {groups.length} group{groups.length !== 1 ? 's' : ''}
                </p>
              </div>
              <div className="flex gap-2 flex-wrap justify-end">
                <button
                  onClick={() => setEditingVocab(true)}
                  className="text-blue-600 hover:text-blue-800 text-sm px-3 py-1 border border-blue-300 rounded"
                >
                  ✏️ Edit
                </button>
                {vocabulary.google_sheet_url && (
                  <button
                    onClick={handleRefresh}
                    disabled={refreshing}
                    className="text-green-600 hover:text-green-800 text-sm px-3 py-1 border border-green-300 rounded disabled:opacity-50"
                  >
                    {refreshing ? '🔄 Syncing...' : '🔄 Sync from Sheets'}
                  </button>
                )}
                <button
                  onClick={handleArchive}
                  className="text-yellow-600 hover:text-yellow-800 text-sm px-3 py-1 border border-yellow-300 rounded"
                >
                  {vocabulary.is_archived ? '📤 Unarchive' : '📥 Archive'}
                </button>
                <button
                  onClick={() => setShowDeleteConfirm(true)}
                  className="text-red-600 hover:text-red-800 text-sm px-3 py-1 border border-red-300 rounded"
                >
                  🗑️ Delete
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Vocabulary Overview Stats */}
        {vocabularyOverview && (
          <VocabularyOverviewCard overview={vocabularyOverview} />
        )}

        {/* Delete Confirmation Modal */}
        {showDeleteConfirm && (
          <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
            <div className="bg-white rounded-lg p-6 max-w-md w-full mx-4">
              <h3 className="text-lg font-bold mb-4">Delete Vocabulary?</h3>
              <p className="text-gray-600 mb-6">
                Are you sure you want to delete &quot;{vocabulary.name}&quot;? This will permanently remove all {vocabulary.words.length} words and cannot be undone.
              </p>
              <div className="flex gap-3 justify-end">
                <button
                  onClick={() => setShowDeleteConfirm(false)}
                  className="px-4 py-2 bg-gray-200 hover:bg-gray-300 rounded-lg"
                  disabled={deleting}
                >
                  Cancel
                </button>
                <button
                  onClick={handleDelete}
                  className="px-4 py-2 bg-red-600 hover:bg-red-700 text-white rounded-lg disabled:opacity-50"
                  disabled={deleting}
                >
                  {deleting ? 'Deleting...' : 'Delete'}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Group Mastery Overview */}
        {groupMastery.length > 0 && (
          <div className="bg-white rounded-lg shadow p-6 mb-6">
            <h2 className="text-xl font-semibold mb-4">Mastery by Group</h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {groupMastery.map((gm) => (
                <div key={gm.group} className="border rounded-lg p-4">
                  <div className="flex justify-between items-center mb-2">
                    <span className="font-medium">{gm.group}</span>
                    <span className={`font-semibold ${getMasteryTextColor(gm.averageMastery)}`}>
                      {Math.round(gm.averageMastery * 100)}%
                    </span>
                  </div>
                  <div className="w-full bg-gray-200 rounded-full h-2.5">
                    <div
                      className={`h-2.5 rounded-full transition-all ${getMasteryColor(gm.averageMastery)}`}
                      style={{ width: `${gm.averageMastery * 100}%` }}
                    ></div>
                  </div>
                  <div className="flex justify-between text-xs text-gray-500 mt-1">
                    <span>{gm.wordCount} words</span>
                    {gm.lastPracticed && (
                      <span>Last practiced: {new Date(gm.lastPracticed).toLocaleDateString()}</span>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Start Game Section */}
        <div className="bg-white rounded-lg shadow p-6 mb-6">
          <h2 className="text-xl font-semibold mb-4">Start Practice Session</h2>
          
          <div className="mb-4">
            <div className="flex justify-between items-center mb-2">
              <span className="text-sm text-gray-600">Select groups to practice:</span>
              <div className="flex gap-2">
                <button
                  onClick={selectAllGroups}
                  className="text-xs text-blue-600 hover:underline"
                >
                  Select all
                </button>
                <button
                  onClick={deselectAllGroups}
                  className="text-xs text-blue-600 hover:underline"
                >
                  Deselect all
                </button>
              </div>
            </div>
            
            <div className="flex flex-wrap gap-2">
              {groups.map((group) => {
                const wordCount = groupedWords[group]?.length || 0
                const isSelected = selectedGroups.includes(group)
                return (
                  <button
                    key={group}
                    onClick={() => toggleGroupSelection(group)}
                    className={`px-3 py-2 rounded-lg border transition ${
                      isSelected
                        ? 'bg-blue-100 border-blue-500 text-blue-700'
                        : 'bg-gray-50 border-gray-300 text-gray-600 hover:bg-gray-100'
                    }`}
                  >
                    {group} ({wordCount})
                  </button>
                )
              })}
            </div>
          </div>

          <div className="flex items-center justify-between">
            <span className="text-sm text-gray-600">
              {selectedGroups.reduce((sum, g) => sum + (groupedWords[g]?.length || 0), 0)} words selected
            </span>
            <Link
              href={`/game?vocab=${vocabulary.id}&groups=${encodeURIComponent(selectedGroups.join(','))}`}
              className={`bg-blue-600 hover:bg-blue-700 text-white px-6 py-2 rounded-lg font-medium transition ${
                selectedGroups.length === 0 ? 'opacity-50 pointer-events-none' : ''
              }`}
            >
              🎮 Start Game
            </Link>
          </div>
        </div>

        {/* Words by Group */}
        <div className="space-y-6">
          {groups.map((group) => (
            <div key={group} className="bg-white rounded-lg shadow overflow-hidden">
              <div className="bg-gray-100 px-6 py-3 border-b flex justify-between items-center">
                <h3 className="font-semibold text-lg">{group}</h3>
                <span className="text-sm text-gray-500">{groupedWords[group].length} words</span>
              </div>
              
              <div className="overflow-x-auto">
                <table className="w-full">
                  <thead className="bg-gray-50 border-b">
                    <tr>
                      <th className="px-4 py-3 text-left text-sm font-semibold text-gray-700">Word</th>
                      <th className="px-4 py-3 text-left text-sm font-semibold text-gray-700">Definition</th>
                      <th className="px-4 py-3 text-left text-sm font-semibold text-gray-700 w-24">Mastery</th>
                      <th className="px-4 py-3 text-left text-sm font-semibold text-gray-700 w-20">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {groupedWords[group].map((word, idx) => (
                      <tr key={word.id} className={idx % 2 === 0 ? 'bg-white' : 'bg-gray-50'}>
                        {editingWord?.id === word.id ? (
                          <>
                            <td className="px-4 py-2">
                              <input
                                type="text"
                                value={editingWord.word}
                                onChange={(e) => setEditingWord({ ...editingWord, word: e.target.value })}
                                className="w-full px-2 py-1 border rounded"
                              />
                            </td>
                            <td className="px-4 py-2">
                              <input
                                type="text"
                                value={editingWord.definition}
                                onChange={(e) => setEditingWord({ ...editingWord, definition: e.target.value })}
                                className="w-full px-2 py-1 border rounded"
                              />
                            </td>
                            <td className="px-4 py-2">
                              <input
                                type="text"
                                value={editingWord.group}
                                onChange={(e) => setEditingWord({ ...editingWord, group: e.target.value })}
                                className="w-full px-2 py-1 border rounded"
                              />
                            </td>
                            <td className="px-4 py-2">
                              <div className="flex gap-1">
                                <button
                                  onClick={handleUpdateWord}
                                  className="text-green-600 hover:text-green-800 text-sm"
                                >
                                  ✓
                                </button>
                                <button
                                  onClick={() => setEditingWord(null)}
                                  className="text-red-600 hover:text-red-800 text-sm"
                                >
                                  ✗
                                </button>
                              </div>
                            </td>
                          </>
                        ) : (
                          <>
                            <td className="px-4 py-3 text-sm font-medium text-gray-900">{word.word}</td>
                            <td className="px-4 py-3 text-sm text-gray-600">{word.definition}</td>
                            <td className="px-4 py-3">
                              <div className="flex items-center gap-2">
                                <div className="w-16 bg-gray-200 rounded-full h-1.5">
                                  <div
                                    className={`h-1.5 rounded-full ${getMasteryColor(word.masteryScore || 0)}`}
                                    style={{ width: `${(word.masteryScore || 0) * 100}%` }}
                                  ></div>
                                </div>
                                <span className={`text-xs font-medium ${getWordMasteryColor(word.masteryScore)}`}>
                                  {word.masteryScore !== undefined ? `${Math.round(word.masteryScore * 100)}%` : '-'}
                                </span>
                              </div>
                            </td>
                            <td className="px-4 py-3">
                              <button
                                onClick={() => setEditingWord({
                                  id: word.id,
                                  word: word.word,
                                  definition: word.definition,
                                  group: word.group || '',
                                })}
                                className="text-blue-600 hover:text-blue-800 text-sm"
                              >
                                ✏️
                              </button>
                            </td>
                          </>
                        )}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          ))}
        </div>
      </main>
    </div>
  )
}
