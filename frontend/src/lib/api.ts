/**
 * API Client for communicating with the backend
 * 
 * Usage:
 * import { api } from '@/lib/api'
 * 
 * const data = await api.get('/endpoint')
 * const result = await api.post('/endpoint', { payload })
 */

import axios, { AxiosInstance } from 'axios'
import type { 
  Vocabulary, 
  GameSession, 
  GroupMastery, 
  AnswerResponse, 
  DashboardData, 
  SessionReview,
  ImportResponse,
  Word,
  WordProgress,
  VocabularyOverview,
  MasteryHistoryPoint,
  HintResponse,
  LastPlayedVocabulary,
  SkipWordResponse
} from '@/types'

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000'

class APIClient {
  private client: AxiosInstance

  constructor() {
    this.client = axios.create({
      baseURL: API_URL,
      headers: {
        'Content-Type': 'application/json',
      },
    })

    // Add token to requests if available
    this.client.interceptors.request.use((config) => {
      const token = typeof window !== 'undefined' ? localStorage.getItem('authToken') : null
      if (token) {
        config.headers.Authorization = `Bearer ${token}`
      }
      return config
    })
  }

  async get<T = unknown>(url: string) {
    const response = await this.client.get<T>(url)
    return response.data
  }

  async post<T = unknown>(url: string, data?: unknown) {
    const response = await this.client.post<T>(url, data)
    return response.data
  }

  async put<T = unknown>(url: string, data?: unknown) {
    const response = await this.client.put<T>(url, data)
    return response.data
  }

  async delete<T = unknown>(url: string) {
    const response = await this.client.delete<T>(url)
    return response.data
  }

  // ============ Dashboard ============
  async getDashboard(): Promise<DashboardData> {
    return this.get<DashboardData>('/dashboard')
  }

  // ============ Vocabulary Methods ============
  async getVocabularies(): Promise<Vocabulary[]> {
    return this.get<Vocabulary[]>('/vocabularies')
  }

  async getVocabulary(id: string): Promise<Vocabulary> {
    return this.get<Vocabulary>(`/vocabularies/${id}`)
  }

  async createVocabulary(data: { name: string; description?: string }): Promise<Vocabulary> {
    return this.post<Vocabulary>('/vocabularies', data)
  }

  async updateVocabulary(id: string, data: { name?: string; description?: string; isArchived?: boolean }): Promise<Vocabulary> {
    return this.put<Vocabulary>(`/vocabularies/${id}`, data)
  }

  async deleteVocabulary(id: string): Promise<void> {
    return this.delete<void>(`/vocabularies/${id}`)
  }

  async importGoogleSheet(sheetUrl: string, vocabName: string): Promise<ImportResponse> {
    return this.post<ImportResponse>('/vocabularies/import-google-sheet', {
      sheet_url: sheetUrl,
      vocab_name: vocabName,
    })
  }

  async refreshVocabulary(id: string): Promise<Vocabulary> {
    return this.put<Vocabulary>(`/vocabularies/${id}/refresh`)
  }

  async getMasteryByGroup(vocabularyId: string): Promise<GroupMastery[]> {
    return this.get<GroupMastery[]>(`/vocabularies/${vocabularyId}/mastery-by-group`)
  }

  // ============ Word Methods ============
  async updateWord(vocabularyId: string, wordId: string, data: Partial<Word>): Promise<Word> {
    return this.put<Word>(`/vocabularies/${vocabularyId}/words/${wordId}`, data)
  }

  async deleteWord(vocabularyId: string, wordId: string): Promise<void> {
    return this.delete<void>(`/vocabularies/${vocabularyId}/words/${wordId}`)
  }

  // ============ Game Session Methods ============
  async createGameSession(data: {
    vocabulary_id: string
    game_mode: string
    groups_selected?: string[]
  }): Promise<GameSession> {
    return this.post<GameSession>('/game-sessions', data)
  }

  async getGameSession(id: string): Promise<GameSession> {
    return this.get<GameSession>(`/game-sessions/${id}`)
  }

  async getGameSessionWords(sessionId: string, sessionSize?: number, reviewOnly?: boolean): Promise<Word[]> {
    const params = new URLSearchParams()
    if (sessionSize) params.append('session_size', String(sessionSize))
    if (reviewOnly) params.append('review_only', 'true')
    const queryString = params.toString()
    const url = queryString
      ? `/game-sessions/${sessionId}/words?${queryString}`
      : `/game-sessions/${sessionId}/words`
    const response = await this.get<{ session_id: number; words: Word[]; total_available: number }>(url)
    return response.words
  }

  async getReviewStats(): Promise<{ total_review_words: number; vocabularies: { vocabulary_id: number; vocabulary_name: string; review_count: number }[] }> {
    return this.get('/review-stats')
  }

  async submitAnswer(sessionId: string, data: {
    word_id: string
    user_answer: string
  }): Promise<AnswerResponse> {
    const response = await this.post<{
      is_correct: boolean
      is_almost_correct: boolean
      correct_answer: string
      attempt_number: number
      allow_retry: boolean
    }>(`/game-sessions/${sessionId}/submit-answer`, data)

    // Transform snake_case to camelCase
    return {
      isCorrect: response.is_correct,
      isAlmostCorrect: response.is_almost_correct,
      correctAnswer: response.correct_answer,
      attemptNumber: response.attempt_number,
      canRetry: response.allow_retry,
    }
  }

  async pauseSession(sessionId: string): Promise<GameSession> {
    return this.put<GameSession>(`/game-sessions/${sessionId}/pause`)
  }

  async resumeSession(sessionId: string): Promise<GameSession> {
    return this.put<GameSession>(`/game-sessions/${sessionId}/resume`)
  }

  async endSession(sessionId: string): Promise<GameSession> {
    return this.put<GameSession>(`/game-sessions/${sessionId}/end`)
  }

  async abandonSession(sessionId: string): Promise<GameSession> {
    return this.put<GameSession>(`/game-sessions/${sessionId}/abandon`)
  }

  async getSessionReview(sessionId: string): Promise<SessionReview> {
    return this.get<SessionReview>(`/game-sessions/${sessionId}/review`)
  }

  async getPausedSessions(): Promise<GameSession[]> {
    return this.get<GameSession[]>('/game-sessions?status=paused')
  }

  // ============ Progress & Stats Methods ============
  async getWordProgress(wordId: string): Promise<WordProgress> {
    return this.get<WordProgress>(`/words/${wordId}/progress`)
  }

  async getVocabularyOverview(vocabId: string): Promise<VocabularyOverview> {
    return this.get<VocabularyOverview>(`/vocabularies/${vocabId}/overview`)
  }

  async getMasteryHistory(vocabId: string): Promise<MasteryHistoryPoint[]> {
    return this.get<MasteryHistoryPoint[]>(`/vocabularies/${vocabId}/mastery-history`)
  }

  async getLastPlayedVocabulary(): Promise<LastPlayedVocabulary | null> {
    try {
      return this.get<LastPlayedVocabulary>('/vocabularies/last-played')
    } catch {
      return null
    }
  }

  // ============ Hint System ============
  async getHint(sessionId: string, wordId: string): Promise<HintResponse> {
    return this.get<HintResponse>(`/game-sessions/${sessionId}/hint/${wordId}`)
  }

  // ============ Vocabulary Management ============
  async archiveVocabulary(vocabId: string): Promise<Vocabulary> {
    return this.put<Vocabulary>(`/vocabularies/${vocabId}/archive`)
  }

  async unarchiveVocabulary(vocabId: string): Promise<Vocabulary> {
    return this.put<Vocabulary>(`/vocabularies/${vocabId}/unarchive`)
  }

  // ============ Session Management ============
  async listGameSessions(status?: string): Promise<GameSession[]> {
    const url = status ? `/game-sessions?status=${status}` : '/game-sessions'
    return this.get<GameSession[]>(url)
  }

  async abandonStaleSessions(): Promise<{ abandonedCount: number }> {
    return this.post<{ abandonedCount: number }>('/game-sessions/abandon-stale')
  }

  async skipWord(sessionId: string, wordId: string): Promise<SkipWordResponse> {
    return this.post<SkipWordResponse>(`/game-sessions/${sessionId}/skip-word`, { word_id: wordId })
  }
}

export const api = new APIClient()
