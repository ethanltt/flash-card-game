'use client'

import { useEffect, useState, Suspense, useRef, useCallback } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import Link from 'next/link'
import { useAuth } from '@/lib/context'
import { api } from '@/lib/api'
import { SessionSizeSelector } from '@/components'
import type { Word, AnswerResponse, SessionReview, GameSession, HintResponse } from '@/types'

interface VocabularyData {
  id: number
  name: string
  description?: string
  words: Word[]
}

type FeedbackType = 'correct' | 'almost' | 'incorrect' | 'skipped' | null

interface FeedbackState {
  type: FeedbackType
  message: string
  correctAnswer?: string
  canRetry: boolean
}

function GameContent() {
  const { user, isLoading: authLoading } = useAuth()
  const router = useRouter()
  const searchParams = useSearchParams()
  const vocabId = searchParams.get('vocab')
  const groupsParam = searchParams.get('groups')

  // State for vocabulary selection
  const [vocabularies, setVocabularies] = useState<VocabularyData[]>([])
  const [selectedVocab, setSelectedVocab] = useState<VocabularyData | null>(null)
  const [loadingVocabs, setLoadingVocabs] = useState(true)

  // State for group selection
  const [availableGroups, setAvailableGroups] = useState<{ group: string; count: number }[]>([])
  const [selectedGroups, setSelectedGroups] = useState<string[]>([])
  const [showGroupSelection, setShowGroupSelection] = useState(false)

  // Session configuration state (FR-008-02)
  const [sessionSize, setSessionSize] = useState(20)

  // Game state
  const [gameWords, setGameWords] = useState<Word[]>([])
  const [currentIndex, setCurrentIndex] = useState(0)
  const [gameStarted, setGameStarted] = useState(false)
  const [gameSessionId, setGameSessionId] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)

  // Spelling game state
  const [userInput, setUserInput] = useState('')
  const [feedback, setFeedback] = useState<FeedbackState | null>(null)
  const [attemptNumber, setAttemptNumber] = useState(1)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const inputRef = useRef<HTMLInputElement>(null)
  const feedbackTimeoutRef = useRef<NodeJS.Timeout | null>(null)

  // Hint state (FR-008-03)
  const [currentHint, setCurrentHint] = useState<HintResponse | null>(null)
  const [loadingHint, setLoadingHint] = useState(false)

  // Session stats
  const [correctCount, setCorrectCount] = useState(0)
  const [partialCount, setPartialCount] = useState(0)
  const [incorrectCount, setIncorrectCount] = useState(0)

  // Review state
  const [showReview, setShowReview] = useState(false)
  const [sessionReview, setSessionReview] = useState<SessionReview | null>(null)
  const [loadingReview, setLoadingReview] = useState(false)

  // Fetch vocabularies on mount
  useEffect(() => {
    if (user) {
      fetchVocabularies()
    }
  }, [user])

  // Handle vocab from URL
  useEffect(() => {
    if (vocabId && vocabularies.length > 0) {
      const vocab = vocabularies.find((v) => v.id === parseInt(vocabId))
      if (vocab) {
        setSelectedVocab(vocab)
        
        // Extract groups
        const groupMap = new Map<string, number>()
        vocab.words.forEach((word) => {
          const group = word.group || 'Ungrouped'
          groupMap.set(group, (groupMap.get(group) || 0) + 1)
        })
        
        const groups = Array.from(groupMap.entries()).map(([group, count]) => ({ group, count }))
        setAvailableGroups(groups)
        
        // Handle groups from URL
        if (groupsParam) {
          const urlGroups = groupsParam.split(',').filter(g => g.trim())
          setSelectedGroups(urlGroups.length > 0 ? urlGroups : groups.map(g => g.group))
        } else {
          setSelectedGroups(groups.map(g => g.group))
        }
        
        setShowGroupSelection(true)
      }
    }
  }, [vocabId, vocabularies, groupsParam])

  const fetchVocabularies = async () => {
    try {
      const data: any = await api.get('/vocabularies')
      setVocabularies(data)
    } catch (error) {
      console.error('Failed to fetch vocabularies:', error)
    } finally {
      setLoadingVocabs(false)
    }
  }

  const handleSelectVocabulary = (vocab: VocabularyData) => {
    setSelectedVocab(vocab)
    
    // Extract groups
    const groupMap = new Map<string, number>()
    vocab.words.forEach((word) => {
      const group = word.group || 'Ungrouped'
      groupMap.set(group, (groupMap.get(group) || 0) + 1)
    })
    
    const groups = Array.from(groupMap.entries()).map(([group, count]) => ({ group, count }))
    setAvailableGroups(groups)
    setSelectedGroups(groups.map(g => g.group)) // Select all by default
    setShowGroupSelection(true)
  }

  const toggleGroup = (group: string) => {
    setSelectedGroups((prev) =>
      prev.includes(group)
        ? prev.filter((g) => g !== group)
        : [...prev, group]
    )
  }

  const selectAllGroups = () => {
    setSelectedGroups(availableGroups.map(g => g.group))
  }

  const deselectAllGroups = () => {
    setSelectedGroups([])
  }

  const startGame = async () => {
    if (!selectedVocab || selectedGroups.length === 0) return

    setLoading(true)
    try {
      // Create game session with session size (FR-008-02)
      const session: any = await api.createGameSession({
        vocabulary_id: String(selectedVocab.id),
        game_mode: 'spelling',
        groups_selected: selectedGroups,
      })
      
      setGameSessionId(session.id)
      
      // Get words for this session (filtered by groups)
      let words: Word[]
      try {
        words = await api.getGameSessionWords(session.id)
      } catch {
        // Fallback: filter words locally
        words = selectedVocab.words.filter((w) => 
          selectedGroups.includes(w.group || 'Ungrouped')
        )
      }
      
      // Shuffle words and limit to session size (FR-008-02)
      const shuffled = [...words].sort(() => Math.random() - 0.5)
      const limitedWords = shuffled.slice(0, Math.min(sessionSize, shuffled.length))
      setGameWords(limitedWords)
      
      setGameStarted(true)
      setCurrentIndex(0)
      setCorrectCount(0)
      setPartialCount(0)
      setIncorrectCount(0)
      setUserInput('')
      setFeedback(null)
      setAttemptNumber(1)
      setCurrentHint(null)
      
      // Focus input after state updates (FR-002-03)
      setTimeout(() => inputRef.current?.focus(), 100)
    } catch (error) {
      console.error('Failed to start game:', error)
    } finally {
      setLoading(false)
    }
  }

  const handleSubmitAnswer = async () => {
    if (!gameSessionId || isSubmitting || feedback?.type === 'correct') return

    const currentWord = gameWords[currentIndex]
    const answer = userInput.trim()

    if (!answer) return

    setIsSubmitting(true)

    try {
      const response: AnswerResponse = await api.submitAnswer(gameSessionId, {
        word_id: currentWord.id,
        user_answer: answer,
      })

      if (response.isCorrect) {
        setFeedback({
          type: 'correct',
          message: '✓ Correct!',
          canRetry: false,
        })
        setCorrectCount((c) => c + 1)
        autoAdvance()
      } else if (response.isAlmostCorrect && response.canRetry) {
        setFeedback({
          type: 'almost',
          message: '⚡ Almost! Try again.',
          canRetry: true,
        })
        setPartialCount((c) => c + 1)
        setAttemptNumber(response.attemptNumber + 1)
        setUserInput('')
        setTimeout(() => inputRef.current?.focus(), 100)
      } else if (response.isAlmostCorrect && !response.canRetry) {
        setFeedback({
          type: 'almost',
          message: `Close! The answer was: ${response.correctAnswer}`,
          correctAnswer: response.correctAnswer,
          canRetry: false,
        })
        autoAdvance()
      } else {
        setFeedback({
          type: 'incorrect',
          message: `✗ Incorrect. The answer was: ${response.correctAnswer}`,
          correctAnswer: response.correctAnswer,
          canRetry: false,
        })
        setIncorrectCount((c) => c + 1)
        autoAdvance()
      }
    } catch (error) {
      console.error('Failed to submit answer:', error)
      // Fallback: local validation
      const isCorrect = answer.toLowerCase() === currentWord.word.toLowerCase()
      if (isCorrect) {
        setFeedback({
          type: 'correct',
          message: '✓ Correct!',
          canRetry: false,
        })
        setCorrectCount((c) => c + 1)
        autoAdvance()
      } else {
        setFeedback({
          type: 'incorrect',
          message: `✗ Incorrect. The answer was: ${currentWord.word}`,
          correctAnswer: currentWord.word,
          canRetry: false,
        })
        setIncorrectCount((c) => c + 1)
        autoAdvance()
      }
    } finally {
      setIsSubmitting(false)
    }
  }

  const handleSkip = async () => {
    if (!gameSessionId || isSubmitting) return

    const currentWord = gameWords[currentIndex]
    
    setIsSubmitting(true)
    try {
      await api.submitAnswer(gameSessionId, {
        word_id: currentWord.id,
        user_answer: '',
      })
    } catch (error) {
      console.error('Failed to submit skip:', error)
    }
    
    setFeedback({
      type: 'skipped',
      message: `Skipped. The answer was: ${currentWord.word}`,
      correctAnswer: currentWord.word,
      canRetry: false,
    })
    setIncorrectCount((c) => c + 1)
    setIsSubmitting(false)
    autoAdvance()
  }

  const autoAdvance = useCallback(() => {
    // Clear any existing timeout
    if (feedbackTimeoutRef.current) {
      clearTimeout(feedbackTimeoutRef.current)
    }

    // Auto-advance after 3 seconds (FR-002-02)
    feedbackTimeoutRef.current = setTimeout(() => {
      nextQuestion()
    }, 3000)
  }, [])

  const nextQuestion = useCallback(() => {
    if (feedbackTimeoutRef.current) {
      clearTimeout(feedbackTimeoutRef.current)
      feedbackTimeoutRef.current = null
    }

    if (currentIndex + 1 < gameWords.length) {
      setCurrentIndex((i) => i + 1)
      setFeedback(null)
      setUserInput('')
      setAttemptNumber(1)
      setCurrentHint(null) // Reset hint for new question (FR-008-03)
      setTimeout(() => inputRef.current?.focus(), 100)
    } else {
      endGame()
    }
  }, [currentIndex, gameWords.length])

  // Request hint function (FR-008-03)
  const requestHint = async () => {
    if (!gameSessionId || loadingHint || feedback) return
    
    const currentWord = gameWords[currentIndex]
    setLoadingHint(true)
    
    try {
      const hint = await api.getHint(gameSessionId, currentWord.id)
      setCurrentHint(hint)
    } catch (error) {
      // Fallback: generate local hint with word length and revealed letters
      const wordLength = currentWord.word.length
      const hintsUsed = (currentHint?.hintsUsed || 0) + 1
      const maxHints = Math.floor(wordLength / 2)
      
      // Reveal more letters
      let revealed = currentWord.word[0].toUpperCase()
      for (let i = 1; i < wordLength; i++) {
        if (i < hintsUsed && i < maxHints) {
          revealed += currentWord.word[i].toLowerCase()
        } else {
          revealed += '_'
        }
      }
      
      setCurrentHint({
        wordLength,
        revealedLetters: revealed,
        hintsUsed,
        maxHints,
      })
    } finally {
      setLoadingHint(false)
    }
  }

  const endGame = async () => {
    if (gameSessionId) {
      try {
        await api.endSession(gameSessionId)
      } catch (error) {
        console.error('Failed to end session:', error)
      }
    }
    
    setGameStarted(false)
    fetchReview()
  }

  const fetchReview = async () => {
    if (!gameSessionId) {
      setShowReview(true)
      return
    }

    setLoadingReview(true)
    try {
      const review = await api.getSessionReview(gameSessionId)
      setSessionReview(review)
    } catch (error) {
      console.error('Failed to fetch review:', error)
    } finally {
      setLoadingReview(false)
      setShowReview(true)
    }
  }

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !feedback) {
      e.preventDefault()
      handleSubmitAnswer()
    } else if (e.key === 'Enter' && feedback && !feedback.canRetry) {
      e.preventDefault()
      nextQuestion()
    }
  }

  const pauseGame = async () => {
    if (gameSessionId) {
      try {
        await api.pauseSession(gameSessionId)
        router.push('/dashboard')
      } catch (error) {
        console.error('Failed to pause session:', error)
        router.push('/dashboard')
      }
    }
  }

  const exitGame = async () => {
    if (gameSessionId) {
      try {
        await api.abandonSession(gameSessionId)
      } catch (error) {
        console.error('Failed to abandon session:', error)
      }
    }
    router.push('/dashboard')
  }

  const retryMissedWords = async () => {
    if (!sessionReview || !selectedVocab) return

    // Filter missed words
    const missedWordIds = sessionReview.attempts
      .filter((a) => a.correctness === 'incorrect' || a.correctness === 'partially_correct')
      .map((a) => a.wordId)

    const missedWords = gameWords.filter((w) => missedWordIds.includes(w.id))

    if (missedWords.length === 0) {
      router.push('/dashboard')
      return
    }

    // Start new session with missed words
    setLoading(true)
    try {
      const session: any = await api.createGameSession({
        vocabulary_id: String(selectedVocab.id),
        game_mode: 'spelling',
        groups_selected: selectedGroups,
      })
      
      setGameSessionId(session.id)
      setGameWords(missedWords.sort(() => Math.random() - 0.5))
      setCurrentIndex(0)
      setCorrectCount(0)
      setPartialCount(0)
      setIncorrectCount(0)
      setUserInput('')
      setFeedback(null)
      setAttemptNumber(1)
      setShowReview(false)
      setSessionReview(null)
      setGameStarted(true)
      
      setTimeout(() => inputRef.current?.focus(), 100)
    } catch (error) {
      console.error('Failed to start retry session:', error)
    } finally {
      setLoading(false)
    }
  }

  // Cleanup timeout on unmount
  useEffect(() => {
    return () => {
      if (feedbackTimeoutRef.current) {
        clearTimeout(feedbackTimeoutRef.current)
      }
    }
  }, [])

  // Auth loading
  if (authLoading) {
    return <div className="flex items-center justify-center min-h-screen">Loading...</div>
  }

  if (!user) {
    router.push('/auth/login')
    return null
  }

  // Loading vocabularies
  if (loadingVocabs) {
    return <div className="flex items-center justify-center min-h-screen">Loading vocabularies...</div>
  }

  // Review screen
  if (showReview) {
    const totalAttempted = correctCount + partialCount + incorrectCount
    const accuracy = totalAttempted > 0 ? (correctCount / totalAttempted) * 100 : 0

    return (
      <div className="min-h-screen bg-gradient-to-br from-blue-500 to-purple-600 py-8 px-4">
        <div className="max-w-3xl mx-auto">
          <div className="bg-white rounded-lg shadow-xl p-8">
            <h1 className="text-3xl font-bold text-center mb-6">Session Complete! 🎉</h1>

            {/* Stats Summary */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-8">
              <div className="bg-blue-50 rounded-lg p-4 text-center">
                <p className="text-2xl font-bold text-blue-600">{totalAttempted}</p>
                <p className="text-sm text-gray-600">Total Words</p>
              </div>
              <div className="bg-green-50 rounded-lg p-4 text-center">
                <p className="text-2xl font-bold text-green-600">{correctCount}</p>
                <p className="text-sm text-gray-600">Correct</p>
              </div>
              <div className="bg-yellow-50 rounded-lg p-4 text-center">
                <p className="text-2xl font-bold text-yellow-600">{partialCount}</p>
                <p className="text-sm text-gray-600">Partial</p>
              </div>
              <div className="bg-red-50 rounded-lg p-4 text-center">
                <p className="text-2xl font-bold text-red-600">{incorrectCount}</p>
                <p className="text-sm text-gray-600">Incorrect</p>
              </div>
            </div>

            {/* Accuracy Bar */}
            <div className="mb-8">
              <div className="flex justify-between mb-2">
                <span className="font-semibold">Accuracy</span>
                <span className={`font-bold ${accuracy >= 80 ? 'text-green-600' : accuracy >= 50 ? 'text-yellow-600' : 'text-red-600'}`}>
                  {accuracy.toFixed(1)}%
                </span>
              </div>
              <div className="w-full bg-gray-200 rounded-full h-4">
                <div
                  className={`h-4 rounded-full transition-all ${accuracy >= 80 ? 'bg-green-500' : accuracy >= 50 ? 'bg-yellow-500' : 'bg-red-500'}`}
                  style={{ width: `${accuracy}%` }}
                ></div>
              </div>
            </div>

            {/* Word Results */}
            {loadingReview ? (
              <div className="text-center py-8">Loading review...</div>
            ) : sessionReview ? (
              <div className="mb-8">
                <h2 className="text-xl font-semibold mb-4">Word-by-Word Review</h2>
                <div className="max-h-96 overflow-y-auto border rounded-lg">
                  <table className="w-full text-sm">
                    <thead className="bg-gray-100 sticky top-0">
                      <tr>
                        <th className="px-4 py-2 text-left">Definition</th>
                        <th className="px-4 py-2 text-left">Your Answer</th>
                        <th className="px-4 py-2 text-left">Correct</th>
                        <th className="px-4 py-2 text-left">Result</th>
                      </tr>
                    </thead>
                    <tbody>
                      {sessionReview.attempts.map((attempt, idx) => (
                        <tr key={attempt.id} className={idx % 2 === 0 ? 'bg-white' : 'bg-gray-50'}>
                          <td className="px-4 py-2">{attempt.word?.definition || '-'}</td>
                          <td className="px-4 py-2">{attempt.userAnswer || '(skipped)'}</td>
                          <td className="px-4 py-2 font-medium">{attempt.word?.word || '-'}</td>
                          <td className="px-4 py-2">
                            <span
                              className={`inline-flex items-center px-2 py-1 rounded text-xs font-medium ${
                                attempt.correctness === 'correct'
                                  ? 'bg-green-100 text-green-800'
                                  : attempt.correctness === 'partially_correct'
                                  ? 'bg-yellow-100 text-yellow-800'
                                  : 'bg-red-100 text-red-800'
                              }`}
                            >
                              {attempt.correctness === 'correct' ? '✓ Correct' : 
                               attempt.correctness === 'partially_correct' ? '⚡ Partial' : 
                               attempt.correctness === 'skipped' ? '⏭ Skipped' : '✗ Incorrect'}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            ) : (
              <div className="mb-8">
                <h2 className="text-xl font-semibold mb-4">Words Practiced</h2>
                <div className="max-h-96 overflow-y-auto border rounded-lg">
                  <table className="w-full text-sm">
                    <thead className="bg-gray-100 sticky top-0">
                      <tr>
                        <th className="px-4 py-2 text-left">Word</th>
                        <th className="px-4 py-2 text-left">Definition</th>
                      </tr>
                    </thead>
                    <tbody>
                      {gameWords.map((word, idx) => (
                        <tr key={word.id} className={idx % 2 === 0 ? 'bg-white' : 'bg-gray-50'}>
                          <td className="px-4 py-2 font-medium">{word.word}</td>
                          <td className="px-4 py-2">{word.definition}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {/* Actions */}
            <div className="flex flex-wrap gap-4 justify-center">
              {(incorrectCount > 0 || partialCount > 0) && (
                <button
                  onClick={retryMissedWords}
                  disabled={loading}
                  className="bg-yellow-500 hover:bg-yellow-600 text-white px-6 py-3 rounded-lg font-semibold disabled:opacity-50"
                >
                  🔄 Retry Missed Words
                </button>
              )}
              <button
                onClick={() => {
                  setShowReview(false)
                  setShowGroupSelection(true)
                  setGameSessionId(null)
                  setSessionReview(null)
                }}
                className="bg-blue-600 hover:bg-blue-700 text-white px-6 py-3 rounded-lg font-semibold"
              >
                🎮 Play Again
              </button>
              <Link
                href="/dashboard"
                className="bg-gray-300 hover:bg-gray-400 text-gray-800 px-6 py-3 rounded-lg font-semibold"
              >
                📊 Back to Dashboard
              </Link>
            </div>
          </div>
        </div>
      </div>
    )
  }

  // Vocabulary selection
  if (!selectedVocab) {
    return (
      <div className="min-h-screen bg-gray-50">
        <header className="bg-white shadow">
          <nav className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4">
            <Link href="/dashboard" className="text-blue-600 hover:underline">
              ← Back to Dashboard
            </Link>
          </nav>
        </header>

        <main className="max-w-4xl mx-auto px-4 py-8">
          <h1 className="text-3xl font-bold mb-8">Select Vocabulary</h1>

          {vocabularies.length === 0 ? (
            <div className="text-center py-12 bg-white rounded-lg shadow">
              <p className="text-gray-600 mb-4">No vocabularies found. Import one to get started!</p>
              <Link
                href="/import"
                className="inline-block bg-blue-600 hover:bg-blue-700 text-white px-6 py-3 rounded-lg"
              >
                Import Vocabulary
              </Link>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {vocabularies.map((vocab) => (
                <button
                  key={vocab.id}
                  onClick={() => handleSelectVocabulary(vocab)}
                  className="bg-white p-6 rounded-lg shadow hover:shadow-lg transition text-left"
                >
                  <h2 className="text-xl font-semibold mb-2">{vocab.name}</h2>
                  {vocab.description && (
                    <p className="text-gray-600 mb-2">{vocab.description}</p>
                  )}
                  <p className="text-sm text-gray-500">{vocab.words.length} words</p>
                </button>
              ))}
            </div>
          )}
        </main>
      </div>
    )
  }

  // Group selection
  if (showGroupSelection && !gameStarted) {
    const totalWords = selectedGroups.reduce(
      (sum, g) => sum + (availableGroups.find((ag) => ag.group === g)?.count || 0),
      0
    )
    const maxAvailableWords = Math.min(50, totalWords)

    return (
      <div className="min-h-screen bg-gray-50">
        <header className="bg-white shadow">
          <nav className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4">
            <button
              onClick={() => {
                setSelectedVocab(null)
                setShowGroupSelection(false)
              }}
              className="text-blue-600 hover:underline"
            >
              ← Back to Vocabulary Selection
            </button>
          </nav>
        </header>

        <main className="max-w-2xl mx-auto px-4 py-8">
          <div className="bg-white rounded-lg shadow p-8">
            <h1 className="text-2xl font-bold mb-2">{selectedVocab.name}</h1>
            <p className="text-gray-600 mb-6">Configure your practice session</p>

            {/* Session Size Selector (FR-008-02) */}
            {totalWords > 0 && (
              <SessionSizeSelector
                value={Math.min(sessionSize, maxAvailableWords)}
                onChange={(size) => setSessionSize(size)}
                maxWords={totalWords}
              />
            )}

            <div className="mb-6">
              <div className="flex justify-between items-center mb-3">
                <span className="text-sm text-gray-600">
                  {selectedGroups.length} of {availableGroups.length} groups selected
                </span>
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

              <div className="space-y-2 max-h-80 overflow-y-auto">
                {availableGroups.map(({ group, count }) => (
                  <label
                    key={group}
                    className={`flex items-center justify-between p-3 rounded-lg border cursor-pointer transition ${
                      selectedGroups.includes(group)
                        ? 'bg-blue-50 border-blue-300'
                        : 'bg-gray-50 border-gray-200 hover:bg-gray-100'
                    }`}
                  >
                    <div className="flex items-center">
                      <input
                        type="checkbox"
                        checked={selectedGroups.includes(group)}
                        onChange={() => toggleGroup(group)}
                        className="mr-3 h-4 w-4 text-blue-600"
                      />
                      <span className="font-medium">{group}</span>
                    </div>
                    <span className="text-sm text-gray-500">{count} words</span>
                  </label>
                ))}
              </div>
            </div>

            <div className="flex items-center justify-between border-t pt-6">
              <span className="text-gray-600">
                <strong>{totalWords}</strong> words available • <strong>{Math.min(sessionSize, totalWords)}</strong> in session
              </span>
              <button
                onClick={startGame}
                disabled={selectedGroups.length === 0 || loading}
                className="bg-blue-600 hover:bg-blue-700 text-white px-8 py-3 rounded-lg font-semibold disabled:opacity-50 disabled:cursor-not-allowed flex items-center"
              >
                {loading ? (
                  <>
                    <svg className="animate-spin -ml-1 mr-3 h-5 w-5 text-white" fill="none" viewBox="0 0 24 24">
                      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                    </svg>
                    Starting...
                  </>
                ) : (
                  `🎮 Start Game (${Math.min(sessionSize, totalWords)} words)`
                )}
              </button>
            </div>
          </div>
        </main>
      </div>
    )
  }

  // Game screen
  if (gameStarted && gameWords.length > 0) {
    const currentWord = gameWords[currentIndex]
    const progress = ((currentIndex + 1) / gameWords.length) * 100
    
    // Generate default hint: first letter and underscores (FR-008-03)
    const firstLetter = currentWord.word.charAt(0).toUpperCase()
    const underscores = '_'.repeat(currentWord.word.length - 1)
    const defaultHint = `${firstLetter}${underscores}`
    const displayHint = currentHint?.revealedLetters || defaultHint

    return (
      <div className="min-h-screen bg-gradient-to-br from-blue-500 to-purple-600 flex items-center justify-center p-4">
        <div className="bg-white rounded-lg shadow-xl max-w-2xl w-full p-8">
          {/* Header */}
          <div className="flex justify-between items-center mb-6">
            <button
              onClick={pauseGame}
              className="text-gray-500 hover:text-gray-700 text-sm"
            >
              ⏸️ Pause
            </button>
            <span className="text-sm text-gray-500">
              {selectedVocab?.name}
            </span>
            <button
              onClick={exitGame}
              className="text-red-500 hover:text-red-700 text-sm"
            >
              ✕ Exit
            </button>
          </div>

          {/* Progress */}
          <div className="mb-6">
            <div className="flex justify-between mb-2 text-sm">
              <span className="font-medium">
                Question {currentIndex + 1} of {gameWords.length}
              </span>
              <span className="text-blue-600">
                Score: {correctCount}/{currentIndex + (feedback ? 1 : 0)}
              </span>
            </div>
            <div className="w-full bg-gray-200 rounded-full h-2">
              <div
                className="bg-blue-600 h-2 rounded-full transition-all duration-300"
                style={{ width: `${progress}%` }}
              ></div>
            </div>
          </div>

          {/* Question */}
          <div className="text-center mb-8">
            <p className="text-gray-500 text-sm mb-2">Definition:</p>
            <h2 className="text-2xl font-bold mb-4">{currentWord.definition}</h2>
            
            {/* Hint display with hint button (FR-008-03) */}
            <div className="flex flex-col items-center gap-2">
              <div className="flex items-center gap-4 text-sm text-gray-600">
                <span>Hint: <strong className="font-mono tracking-wider text-lg">{displayHint}</strong></span>
                <span className="text-gray-400">({currentWord.word.length} letters)</span>
              </div>
              
              {/* Hint button - only show if not at max hints and no feedback yet */}
              {!feedback && (!currentHint || currentHint.hintsUsed < currentHint.maxHints) && (
                <button
                  onClick={requestHint}
                  disabled={loadingHint}
                  className="text-sm bg-yellow-100 hover:bg-yellow-200 text-yellow-800 px-4 py-1.5 rounded-full transition disabled:opacity-50 flex items-center gap-1"
                >
                  {loadingHint ? (
                    <svg className="animate-spin h-4 w-4" viewBox="0 0 24 24">
                      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none" />
                      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
                    </svg>
                  ) : (
                    <>💡 Reveal more letters</>
                  )}
                </button>
              )}
              
              {currentHint && (
                <span className="text-xs text-gray-400">
                  Hints used: {currentHint.hintsUsed}/{currentHint.maxHints}
                </span>
              )}
            </div>
            
            {attemptNumber > 1 && (
              <p className="text-yellow-600 text-sm mt-2">Attempt {attemptNumber} of 2</p>
            )}
          </div>

          {/* Input (FR-002-03: auto-focus) */}
          <div className="mb-6">
            <input
              ref={inputRef}
              type="text"
              value={userInput}
              onChange={(e) => setUserInput(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder="Type your answer..."
              disabled={isSubmitting || (feedback !== null && !feedback.canRetry)}
              className="w-full px-4 py-3 text-lg border-2 border-gray-300 rounded-lg focus:outline-none focus:border-blue-500 disabled:bg-gray-100"
              autoFocus
              autoComplete="off"
              autoCapitalize="off"
              spellCheck={false}
            />
          </div>

          {/* Feedback */}
          {feedback && (
            <div
              className={`mb-6 p-4 rounded-lg text-center transition-all ${
                feedback.type === 'correct'
                  ? 'bg-green-100 border-2 border-green-500'
                  : feedback.type === 'almost' && feedback.canRetry
                  ? 'bg-yellow-100 border-2 border-yellow-500'
                  : feedback.type === 'almost'
                  ? 'bg-yellow-100 border-2 border-yellow-500'
                  : 'bg-red-100 border-2 border-red-500'
              }`}
            >
              <p
                className={`font-semibold text-lg ${
                  feedback.type === 'correct'
                    ? 'text-green-800'
                    : feedback.type === 'almost'
                    ? 'text-yellow-800'
                    : 'text-red-800'
                }`}
              >
                {feedback.message}
              </p>
              {!feedback.canRetry && feedback.type !== 'correct' && (
                <p className="text-sm text-gray-600 mt-2">
                  Auto-advancing in 3 seconds...
                  <button
                    onClick={nextQuestion}
                    className="ml-2 text-blue-600 underline"
                  >
                    Skip now
                  </button>
                </p>
              )}
            </div>
          )}

          {/* Buttons */}
          <div className="flex gap-4">
            {!feedback || feedback.canRetry ? (
              <>
                <button
                  onClick={handleSkip}
                  disabled={isSubmitting}
                  className="flex-1 bg-gray-300 hover:bg-gray-400 text-gray-800 py-3 rounded-lg font-semibold disabled:opacity-50"
                >
                  I don&apos;t know
                </button>
                <button
                  onClick={handleSubmitAnswer}
                  disabled={isSubmitting || !userInput.trim()}
                  className="flex-1 bg-blue-600 hover:bg-blue-700 text-white py-3 rounded-lg font-semibold disabled:opacity-50 flex items-center justify-center"
                >
                  {isSubmitting ? (
                    <svg className="animate-spin h-5 w-5" fill="none" viewBox="0 0 24 24">
                      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"></path>
                    </svg>
                  ) : (
                    'Submit (Enter)'
                  )}
                </button>
              </>
            ) : (
              <button
                onClick={nextQuestion}
                className="w-full bg-blue-600 hover:bg-blue-700 text-white py-3 rounded-lg font-semibold"
              >
                {currentIndex + 1 < gameWords.length ? 'Next Question (Enter)' : 'Finish Game (Enter)'}
              </button>
            )}
          </div>
        </div>
      </div>
    )
  }

  // Fallback
  return <div className="flex items-center justify-center min-h-screen">Loading...</div>
}

export default function GamePage() {
  return (
    <Suspense fallback={<div className="flex items-center justify-center min-h-screen">Loading...</div>}>
      <GameContent />
    </Suspense>
  )
}
