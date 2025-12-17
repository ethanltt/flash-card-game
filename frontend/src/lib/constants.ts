/**
 * Constants used throughout the application
 */

export const GAME_MODES = {
  DEFINITION: 'definition' as const,
  WORD: 'word' as const,
  SPELLING: 'spelling' as const,
}

export const API_ENDPOINTS = {
  // Auth
  LOGIN: '/auth/login',
  REGISTER: '/auth/register',
  LOGOUT: '/auth/logout',
  
  // Users
  PROFILE: '/users/profile',
  
  // Vocabularies
  VOCABULARIES: '/vocabularies',
  VOCABULARY: (id: string) => `/vocabularies/${id}`,
  
  // Words
  WORDS: (vocabularyId: string) => `/vocabularies/${vocabularyId}/words`,
  
  // Game
  GAME_SESSION: '/game/session',
  SUBMIT_ANSWER: (sessionId: string) => `/game/session/${sessionId}/answer`,
  
  // Progress
  PROGRESS: '/progress',
  STATISTICS: '/progress/statistics',
  
  // Recommendations
  RECOMMENDATIONS: '/recommendations',
}

export const POINTS = {
  DEFINITION_MODE: 10,
  WORD_MODE: 10,
  SPELLING_MODE: 15,
  CORRECT_STREAK_BONUS: 5,
}
