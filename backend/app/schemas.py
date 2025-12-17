from pydantic import BaseModel, EmailStr
from typing import Optional, List
from datetime import datetime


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
    pass


class WordResponse(WordBase):
    id: int
    vocabulary_id: int
    created_at: datetime
    
    class Config:
        from_attributes = True


class WordWithProgress(WordResponse):
    accuracy: Optional[float] = None
    mastery_level: Optional[float] = None


# Vocabulary Schemas
class VocabularyBase(BaseModel):
    name: str
    description: Optional[str] = None


class VocabularyCreate(VocabularyBase):
    words: Optional[List[WordCreate]] = []


class VocabularyResponse(VocabularyBase):
    id: int
    user_id: int
    created_at: datetime
    updated_at: datetime
    
    class Config:
        from_attributes = True


class VocabularyWithWords(VocabularyResponse):
    words: List[WordWithProgress] = []


# Progress Schemas
class ProgressBase(BaseModel):
    correct_count: int = 0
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
    pass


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
    started_at: datetime
    ended_at: Optional[datetime] = None
    is_completed: bool
    
    class Config:
        from_attributes = True


# Answer Submission Schema
class AnswerSubmission(BaseModel):
    word_id: int
    is_correct: bool
    game_session_id: int


# Recommendation Schema
class RecommendationResponse(BaseModel):
    vocabulary_id: int
    vocabulary_name: str
    reason: str  # "low_accuracy", "spaced_repetition", "weak_area"
    priority: int  # 1 = highest priority


# Import Schema
class GoogleSheetsImport(BaseModel):
    sheet_url: str
    vocab_name: str
