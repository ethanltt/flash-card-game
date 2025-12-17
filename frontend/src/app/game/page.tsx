'use client'

import { useEffect, useState, Suspense } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import { useAuth } from '@/lib/context'
import { api } from '@/lib/api'

interface Word {
  id: number
  word: string
  definition: string
}

interface GameMode {
  mode: 'definition-to-word' | 'word-to-definition' | 'spelling'
  label: string
}

const GAME_MODES: GameMode[] = [
  { mode: 'definition-to-word', label: 'Definition to Word' },
  { mode: 'word-to-definition', label: 'Word to Definition' },
  { mode: 'spelling', label: 'Spelling Practice' },
]

function GameContent() {
  const { user } = useAuth()
  const router = useRouter()
  const searchParams = useSearchParams()
  const vocabId = searchParams.get('vocab')

  const [words, setWords] = useState<Word[]>([])
  const [gameMode, setGameMode] = useState<GameMode | null>(null)
  const [currentIndex, setCurrentIndex] = useState(0)
  const [score, setScore] = useState(0)
  const [answers, setAnswers] = useState<Array<{ wordId: number; correct: boolean }>>([])
  const [showResult, setShowResult] = useState(false)
  const [showAnswerOnly, setShowAnswerOnly] = useState(false)
  const [gameStarted, setGameStarted] = useState(false)
  const [loading, setLoading] = useState(true)
  const [userInput, setUserInput] = useState('')
  const [gameSessionId, setGameSessionId] = useState<number | null>(null)

  useEffect(() => {
    if (vocabId && user) {
      fetchVocabulary()
    }
  }, [vocabId, user])

  const fetchVocabulary = async () => {
    try {
      const data: any = await api.get(`/vocabularies/${vocabId}`)
      setWords(data.words || [])
    } catch (error) {
      console.error('Failed to fetch vocabulary:', error)
      router.push('/dashboard')
    } finally {
      setLoading(false)
    }
  }

  const startGame = async (mode: GameMode) => {
    try {
      const sessionData: any = await api.post('/game-sessions', {
        vocabulary_id: parseInt(vocabId as string),
        game_mode: mode.mode,
      })
      setGameSessionId(sessionData.id)
      setGameMode(mode)
      setGameStarted(true)
      setCurrentIndex(0)
      setScore(0)
      setAnswers([])
      setUserInput('')
      setShowAnswerOnly(false)
    } catch (error) {
      console.error('Failed to start game:', error)
    }
  }

  const handleAnswer = async (isCorrect: boolean) => {
    const currentWord = words[currentIndex]
    
    try {
      await api.post(`/game-sessions/${gameSessionId}/answer`, {
        word_id: currentWord.id,
        is_correct: isCorrect,
        game_session_id: gameSessionId,
      })
    } catch (error) {
      console.error('Failed to submit answer:', error)
    }

    if (isCorrect) {
      setScore(score + 1)
    }

    setAnswers([...answers, { wordId: currentWord.id, correct: isCorrect }])
    setShowResult(true)
    setUserInput('')
  }

  const handleSpellingCheck = () => {
    const currentWord = words[currentIndex]
    const isCorrect = userInput.toLowerCase().trim() === currentWord.word.toLowerCase()
    handleAnswer(isCorrect)
  }

  const nextQuestion = () => {
    if (currentIndex + 1 < words.length) {
      setCurrentIndex(currentIndex + 1)
      setShowResult(false)
      setShowAnswerOnly(false)
      setUserInput('')
    } else {
      endGame()
    }
  }

  const endGame = async () => {
    if (gameSessionId) {
      try {
        await api.put(`/game-sessions/${gameSessionId}`, {
          score,
          total_questions: words.length,
          correct_answers: score,
          is_completed: true,
        })
      } catch (error) {
        console.error('Failed to end game:', error)
      }
    }
    setGameStarted(false)
  }

  const exitGame = async () => {
    if (gameSessionId) {
      try {
        await api.put(`/game-sessions/${gameSessionId}`, {
          is_completed: false,
        })
      } catch (error) {
        console.error('Failed to exit game:', error)
      }
    }
    router.push('/dashboard')
  }

  if (loading) {
    return <div className="flex items-center justify-center min-h-screen">Loading...</div>
  }

  if (words.length === 0) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="text-center">
          <p className="text-gray-600 mb-4">No words in this vocabulary</p>
          <button
            onClick={() => router.push('/dashboard')}
            className="bg-blue-600 text-white px-6 py-2 rounded-lg"
          >
            Back to Dashboard
          </button>
        </div>
      </div>
    )
  }

  if (!gameStarted) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="bg-white p-8 rounded-lg shadow max-w-md w-full">
          <h1 className="text-2xl font-bold mb-6">Select Game Mode</h1>
          <div className="space-y-3">
            {GAME_MODES.map((mode) => (
              <button
                key={mode.mode}
                onClick={() => startGame(mode)}
                className="w-full bg-blue-600 hover:bg-blue-700 text-white px-6 py-3 rounded-lg font-semibold"
              >
                {mode.label}
              </button>
            ))}
          </div>
          <button
            onClick={() => router.push('/dashboard')}
            className="w-full mt-4 bg-gray-300 hover:bg-gray-400 text-gray-800 px-6 py-3 rounded-lg font-semibold"
          >
            Back
          </button>
        </div>
      </div>
    )
  }

  const currentWord = words[currentIndex]
  const isLast = currentIndex === words.length - 1

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-500 to-purple-600 flex items-center justify-center">
      <div className="bg-white p-8 rounded-lg shadow-xl max-w-2xl w-full">
        {/* Progress Bar */}
        <div className="mb-6">
          <div className="flex justify-between mb-2">
            <span className="font-semibold">
              Question {currentIndex + 1} of {words.length}
            </span>
            <span className="text-blue-600 font-semibold">Score: {score}/{words.length}</span>
          </div>
          <div className="w-full bg-gray-200 rounded-full h-2">
            <div
              className="bg-blue-600 h-2 rounded-full transition-all"
              style={{ width: `${((currentIndex + 1) / words.length) * 100}%` }}
            ></div>
          </div>
        </div>

        {/* Question */}
        <div className="mb-8 text-center">
          <h2 className="text-3xl font-bold mb-4">
            {gameMode?.mode === 'definition-to-word'
              ? currentWord.definition
              : gameMode?.mode === 'word-to-definition'
              ? currentWord.word
              : 'Type the word:'}
          </h2>

          {gameMode?.mode === 'spelling' && (
            <p className="text-gray-600 mb-2">
              Definition: {currentWord.definition}
            </p>
          )}
        </div>

        {/* Answer Section */}
        {!showResult && !showAnswerOnly ? (
          <div className="mb-8">
            {gameMode?.mode === 'spelling' ? (
              <div className="flex gap-2">
                <input
                  type="text"
                  value={userInput}
                  onChange={(e) => setUserInput(e.target.value)}
                  onKeyPress={(e) => e.key === 'Enter' && handleSpellingCheck()}
                  placeholder="Type your answer..."
                  className="flex-1 px-4 py-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                  autoFocus
                />
                <button
                  onClick={handleSpellingCheck}
                  className="bg-blue-600 hover:bg-blue-700 text-white px-6 py-3 rounded-lg font-semibold"
                >
                  Submit
                </button>
              </div>
            ) : gameMode?.mode === 'definition-to-word' ? (
              <button
                onClick={() => setShowAnswerOnly(true)}
                className="w-full bg-yellow-600 hover:bg-yellow-700 text-white px-6 py-3 rounded-lg font-semibold"
              >
                Check Answer
              </button>
            ) : (
              <div className="grid grid-cols-2 gap-4">
                <button
                  onClick={() => handleAnswer(true)}
                  className="bg-green-600 hover:bg-green-700 text-white px-6 py-3 rounded-lg font-semibold"
                >
                  ✓ Correct
                </button>
                <button
                  onClick={() => handleAnswer(false)}
                  className="bg-red-600 hover:bg-red-700 text-white px-6 py-3 rounded-lg font-semibold"
                >
                  ✗ Incorrect
                </button>
              </div>
            )}
          </div>
        ) : showAnswerOnly && !showResult ? (
          <div className="mb-8">
            <div className="p-4 rounded-lg mb-4 bg-blue-100 border-2 border-blue-500">
              <p className="text-gray-700 mt-2">
                <strong>Word:</strong> {currentWord.word}
              </p>
              <p className="text-gray-700">
                <strong>Definition:</strong> {currentWord.definition}
              </p>
            </div>

            <div className="grid grid-cols-2 gap-4 mb-4">
              <button
                onClick={() => handleAnswer(true)}
                className="bg-green-600 hover:bg-green-700 text-white px-6 py-3 rounded-lg font-semibold"
              >
                ✓ Correct
              </button>
              <button
                onClick={() => handleAnswer(false)}
                className="bg-red-600 hover:bg-red-700 text-white px-6 py-3 rounded-lg font-semibold"
              >
                ✗ Incorrect
              </button>
            </div>

            <button
              onClick={() => setShowAnswerOnly(false)}
              className="w-full bg-gray-600 hover:bg-gray-700 text-white px-6 py-3 rounded-lg font-semibold"
            >
              Hide Answer
            </button>
          </div>
        ) : (
          <div className="mb-8">
            <div className={`p-4 rounded-lg mb-4 ${answers[currentIndex]?.correct ? 'bg-green-100 border-2 border-green-500' : 'bg-red-100 border-2 border-red-500'}`}>
              <p className={`font-semibold ${answers[currentIndex]?.correct ? 'text-green-800' : 'text-red-800'}`}>
                {answers[currentIndex]?.correct ? '✓ Correct!' : '✗ Incorrect'}
              </p>
              <p className="text-gray-700 mt-2">
                <strong>Word:</strong> {currentWord.word}
              </p>
              <p className="text-gray-700">
                <strong>Definition:</strong> {currentWord.definition}
              </p>
            </div>

            <button
              onClick={nextQuestion}
              className="w-full bg-blue-600 hover:bg-blue-700 text-white px-6 py-3 rounded-lg font-semibold"
            >
              {isLast ? 'Finish Game' : 'Next Question'}
            </button>
          </div>
        )}
      </div>
    </div>
  )
}

export default function GamePage() {
  return (
    <Suspense fallback={<div className="flex items-center justify-center min-h-screen">Loading...</div>}>
      <GameContent />
    </Suspense>
  )
}
