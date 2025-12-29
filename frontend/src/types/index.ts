/**
 * Type definitions for the game application
 */

export interface User {
  id: string
  email: string
  username: string
  createdAt: Date
}

export interface Word {
  id: string
  word: string
  definition: string
  group: string
  isActive: boolean
  vocabularyId: string
  masteryScore?: number
  lastPracticed?: Date
  correctCount?: number
  partialCount?: number
  incorrectCount?: number
}

export interface Vocabulary {
  id: string
  name: string
  description?: string
  googleSheetUrl?: string
  isArchived: boolean
  userId: string
  words: Word[]
  createdAt: Date
}

export interface WordAttempt {
  id: string
  gameSessionId: string
  wordId: string
  userAnswer: string
  correctness: 'correct' | 'partially_correct' | 'incorrect' | 'skipped'
  timestamp: Date
  attemptNumber: number
  word?: Word
}

export interface GameSession {
  id: string
  userId: string
  vocabularyId: string
  vocabulary?: Vocabulary
  mode: 'spelling'
  groupsSelected: string[]
  status: 'in_progress' | 'paused' | 'completed' | 'abandoned'
  startedAt: Date
  endedAt?: Date
  totalAttempted: number
  correctCount: number
  partialCount: number
  incorrectCount: number
}

export interface GroupMastery {
  group: string
  averageMastery: number
  wordCount: number
  lastPracticed?: Date
}

export interface AnswerResponse {
  isCorrect: boolean
  isAlmostCorrect: boolean
  correctAnswer: string
  attemptNumber: number
  canRetry: boolean
}

export interface UserProgress {
  userId: string
  wordId: string
  correctCount: number
  incorrectCount: number
  lastAttempted: Date
  masteryLevel: number
}

export interface AuthResponse {
  accessToken: string
  user: User
}

export interface DashboardData {
  lastPlayedVocabulary?: {
    id: string
    name: string
    groupMastery: GroupMastery[]
  }
  pausedSessions: GameSession[]
  overallStats: {
    totalVocabularies: number
    totalWords: number
    averageMastery: number
    totalSessions: number
  }
}

export interface SessionReview {
  session: GameSession
  attempts: WordAttempt[]
  statistics: {
    accuracy: number
    timeTaken: number
    correctCount: number
    partialCount: number
    incorrectCount: number
    totalAttempted: number
  }
}

export interface ImportResponse {
  message: string
  vocabulary_id: number
  vocabulary_name: string
  words_count: number
  groups_found: string[]
  google_sheet_url: string
}

export interface WordProgress {
  wordId: string
  word: string
  definition: string
  group: string
  masteryScore: number
  lastPracticed?: Date
  correctCount: number
  partialCount: number
  incorrectCount: number
  totalAttempts: number
}

export interface VocabularyOverview {
  vocabularyId: string
  vocabularyName: string
  totalWords: number
  overallMastery: number
  masteredCount: number // mastery >= 0.8
  needsPracticeCount: number // mastery < 0.5
  lastPlayed?: Date
  groupMastery: GroupMastery[]
}

export interface MasteryHistoryPoint {
  date: string
  averageMastery: number
  wordsAttempted: number
}

export interface HintResponse {
  wordLength: number
  revealedLetters: string
  hintsUsed: number
  maxHints: number
}

export interface LastPlayedVocabulary {
  id: string
  name: string
  description?: string
  lastPlayedAt: Date
  groupMastery: GroupMastery[]
  suggestedGroup?: string
}

export interface MasteryDataPoint {
  date: string
  averageMastery: number
  wordsPracticed: number
}

export interface MasteryHistory {
  vocabularyId: string
  vocabularyName: string
  history: MasteryDataPoint[]
}

export interface SkipWordResponse {
  message: string
  correctAnswer: string
  wordId: string
  attemptNumber: number
}
