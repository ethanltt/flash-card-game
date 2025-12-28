from pydantic import BaseModel, EmailStr
from typing import Optional, List, Dict, Any
from datetime import datetime
from enum import Enum


# Enums for API
class CorrectnessLevel(str, Enum):
    CORRECT = "correct"
    PARTIALLY_CORRECT = "partially_correct"
    INCORRECT = "incorrect"
    SKIPPED = "skipped"


class GameSessionStatus(str, Enum):
    IN_PROGRESS = "in_progress"
    PAUSED = "paused"
    COMPLETED = "completed"
    ABANDONED = "abandoned"


# User Schemas
class UserBase(BaseModel):
    username: str


class UserCreate(UserBase):
    password: str


class UserLogin(UserBase):
    password: str


class UserResponse(UserBase):
    id: int
    email: Optional[str] = None
    created_at: datetime
    
    class Config:
        from_attributes = True


# Token Schema
class TokenResponse(BaseModel):
    access_token: str
    token_type: str
    user: UserResponse


# Word Schemas
class WordBase(BaseModel):
    word: str
    definition: str


class WordCreate(WordBase):
    group: Optional[str] = "default"


class WordUpdate(BaseModel):
    word: Optional[str] = None
    definition: Optional[str] = None
    group: Optional[str] = None
    is_active: Optional[bool] = None


class WordResponse(WordBase):
    id: int
    vocabulary_id: int
    group: str = "default"
    is_active: bool = True
    created_at: datetime
    
    class Config:
        from_attributes = True


class WordWithProgress(WordResponse):
    accuracy: Optional[float] = None
    mastery_level: Optional[float] = None


class WordWithMastery(WordResponse):
    mastery_score: float = 0.0


# Vocabulary Schemas
class VocabularyBase(BaseModel):
    name: str
    description: Optional[str] = None


class VocabularyCreate(VocabularyBase):
    words: Optional[List[WordCreate]] = []


class VocabularyUpdate(BaseModel):
    name: Optional[str] = None
    description: Optional[str] = None
    words: Optional[List[WordCreate]] = None


class VocabularyResponse(VocabularyBase):
    id: int
    user_id: int
    google_sheet_url: Optional[str] = None
    is_archived: bool = False
    created_at: datetime
    updated_at: datetime
    
    class Config:
        from_attributes = True


class VocabularyWithWords(VocabularyResponse):
    words: List[WordWithProgress] = []


# Progress Schemas
class ProgressBase(BaseModel):
    correct_count: int = 0
    partially_correct_count: int = 0
    incorrect_count: int = 0
    accuracy: float = 0.0
    mastery_level: float = 0.0


class ProgressResponse(ProgressBase):
    id: int
    user_id: int
    word_id: int
    last_practiced: Optional[datetime] = None
    updated_at: datetime
    
    class Config:
        from_attributes = True


# Game Session Schemas
class GameSessionBase(BaseModel):
    vocabulary_id: int
    game_mode: str  # "definition-to-word", "word-to-definition", "spelling"


class GameSessionCreate(GameSessionBase):
    groups: Optional[List[str]] = None


class GameSessionUpdate(BaseModel):
    score: int
    total_questions: int
    correct_answers: int
    is_completed: bool


class GameSessionResponse(GameSessionBase):
    id: int
    user_id: int
    score: int
    total_questions: int
    correct_answers: int
    groups_selected: Optional[List[str]] = None
    status: str = "in_progress"
    started_at: datetime
    ended_at: Optional[datetime] = None
    is_completed: bool
    
    class Config:
        from_attributes = True


# Word Attempt Schemas
class WordAttemptCreate(BaseModel):
    word_id: int
    user_answer: str


class WordAttemptResponse(BaseModel):
    id: int
    game_session_id: int
    word_id: int
    user_answer: str
    correctness: str
    attempt_number: int
    timestamp: datetime
    
    class Config:
        from_attributes = True


class WordAttemptWithDetails(WordAttemptResponse):
    word: str
    correct_answer: str


# Answer Submission Schema (legacy)
class AnswerSubmission(BaseModel):
    word_id: int
    is_correct: bool
    game_session_id: int


# New Answer Submission Schemas
class AnswerSubmissionRequest(BaseModel):
    word_id: int
    user_answer: str


class AnswerSubmissionResponse(BaseModel):
    is_correct: bool
    is_almost_correct: bool
    correct_answer: str
    attempt_number: int
    allow_retry: bool = False


# Game Session with Attempts
class GameSessionWithAttempts(GameSessionResponse):
    word_attempts: List[WordAttemptResponse] = []


# Session Review Schema
class SessionReviewResponse(BaseModel):
    session_id: int
    vocabulary_name: str
    game_mode: str
    attempts: List[WordAttemptWithDetails]
    total_attempted: int
    correct_count: int
    partial_count: int
    incorrect_count: int
    skipped_count: int
    time_taken_seconds: Optional[int] = None
    started_at: datetime
    ended_at: Optional[datetime] = None


# Recommendation Schema
class RecommendationResponse(BaseModel):
    vocabulary_id: int
    vocabulary_name: str
    reason: str  # "low_accuracy", "spaced_repetition", "weak_area"
    priority: int  # 1 = highest priority


# Import Schemas
class GoogleSheetsImport(BaseModel):
    sheet_url: str
    vocab_name: str


class GoogleSheetsImportResponse(BaseModel):
    message: str
    vocabulary_id: int
    vocabulary_name: str
    words_count: int
    groups_found: List[str]
    google_sheet_url: str


class RefreshWordListResponse(BaseModel):
    message: str
    words_added: int
    words_updated: int
    words_deactivated: int


# Mastery By Group Schema
class GroupMastery(BaseModel):
    group: str
    average_mastery: float
    word_count: int
    last_practiced: Optional[datetime] = None


class MasteryByGroupResponse(BaseModel):
    vocabulary_id: int
    vocabulary_name: str
    groups: List[GroupMastery]


# Dashboard Schema
class QuickStartData(BaseModel):
    vocabulary_id: int
    vocabulary_name: str
    groups: List[str]
    suggested_group: Optional[str] = None


class DashboardResponse(BaseModel):
    last_played_vocabulary: Optional[VocabularyResponse] = None
    mastery_by_group: Optional[MasteryByGroupResponse] = None
    quick_start: Optional[QuickStartData] = None
    recent_sessions: List[GameSessionResponse] = []
    total_words_practiced: int = 0
    overall_accuracy: float = 0.0


# Prioritized Words Schema
class PrioritizedWordsResponse(BaseModel):
    session_id: int
    words: List[WordWithMastery]
    total_available: int


# Skip Word Schemas
class SkipWordRequest(BaseModel):
    word_id: int


class SkipWordResponse(BaseModel):
    message: str
    correct_answer: str
    word_id: int
    attempt_number: int


# Hint Schemas
class HintResponse(BaseModel):
    word_id: int
    first_letter: str
    word_length: int
    revealed_letters: List[str]  # List of revealed letter positions and characters
    hint_count: int  # Number of hints used for this word
    max_hints: int  # Maximum hints allowed (50% of word length)


# Word Progress Schema (FR-009-01)
class WordProgressResponse(BaseModel):
    word_id: int
    word: str
    definition: str
    current_mastery_score: float
    last_practiced: Optional[datetime] = None
    total_attempts: int
    correct_count: int
    partially_correct_count: int
    incorrect_count: int
    skipped_count: int = 0


# Vocabulary Overview Schema (FR-009-02)
class VocabularyOverviewResponse(BaseModel):
    vocabulary_id: int
    vocabulary_name: str
    total_words: int
    overall_mastery_percentage: float
    mastered_words_count: int  # mastery >= 0.8
    needs_practice_count: int  # mastery < 0.5
    last_played_date: Optional[datetime] = None


# Mastery History Schema (FR-009-03)
class DailyMasteryData(BaseModel):
    date: str  # YYYY-MM-DD format
    average_mastery: float
    words_practiced: int


class MasteryHistoryResponse(BaseModel):
    vocabulary_id: int
    vocabulary_name: str
    history: List[DailyMasteryData]
    total_days: int


# Game Sessions List Response
class GameSessionsListResponse(BaseModel):
    sessions: List[GameSessionResponse]
    total: int


# Stale Sessions Response (FR-006-04)
class StaleSessionsResponse(BaseModel):
    abandoned_count: int
    abandoned_session_ids: List[int]
