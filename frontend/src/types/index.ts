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
  vocabularyId: string
}

export interface Vocabulary {
  id: string
  name: string
  description?: string
  userId: string
  words: Word[]
  createdAt: Date
}

export interface GameSession {
  id: string
  userId: string
  vocabularyId: string
  mode: 'definition' | 'word' | 'spelling'
  startedAt: Date
  endedAt?: Date
  score: number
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
