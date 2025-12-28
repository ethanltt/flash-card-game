from sqlalchemy import create_engine, Column, Integer, String, Text, Float, DateTime, ForeignKey, Boolean, JSON, Enum
from sqlalchemy.ext.declarative import declarative_base
from sqlalchemy.orm import sessionmaker, relationship
from datetime import datetime
import enum
from app.config import DATABASE_URL

# Create database engine
engine = create_engine(
    DATABASE_URL,
    connect_args={"check_same_thread": False} if "sqlite" in DATABASE_URL else {}
)

SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)
Base = declarative_base()


# Enum for game session status
class GameSessionStatus(str, enum.Enum):
    IN_PROGRESS = "in_progress"
    PAUSED = "paused"
    COMPLETED = "completed"
    ABANDONED = "abandoned"


# Enum for word attempt correctness
class CorrectnessLevel(str, enum.Enum):
    CORRECT = "correct"
    PARTIALLY_CORRECT = "partially_correct"
    INCORRECT = "incorrect"
    SKIPPED = "skipped"


class User(Base):
    __tablename__ = "users"
    
    id = Column(Integer, primary_key=True, index=True)
    username = Column(String, unique=True, index=True)
    password_hash = Column(String)
    email = Column(String, unique=True, index=True, nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow)
    
    # Relationships
    vocabularies = relationship("Vocabulary", back_populates="user")
    game_sessions = relationship("GameSession", back_populates="user")
    progress = relationship("Progress", back_populates="user")


class Vocabulary(Base):
    __tablename__ = "vocabularies"
    
    id = Column(Integer, primary_key=True, index=True)
    name = Column(String, index=True)
    description = Column(Text, nullable=True)
    user_id = Column(Integer, ForeignKey("users.id"))
    google_sheet_url = Column(String, nullable=True)
    is_archived = Column(Boolean, default=False)
    created_at = Column(DateTime, default=datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)
    
    # Relationships
    user = relationship("User", back_populates="vocabularies")
    words = relationship("Word", back_populates="vocabulary", cascade="all, delete-orphan")
    game_sessions = relationship("GameSession", back_populates="vocabulary")


class Word(Base):
    __tablename__ = "words"
    
    id = Column(Integer, primary_key=True, index=True)
    word = Column(String, index=True)
    definition = Column(Text)
    group = Column(String, default="default")
    is_active = Column(Boolean, default=True)
    vocabulary_id = Column(Integer, ForeignKey("vocabularies.id"))
    created_at = Column(DateTime, default=datetime.utcnow)
    
    # Relationships
    vocabulary = relationship("Vocabulary", back_populates="words")
    progress = relationship("Progress", back_populates="word", cascade="all, delete-orphan")
    word_attempts = relationship("WordAttempt", back_populates="word", cascade="all, delete-orphan")


class GameSession(Base):
    __tablename__ = "game_sessions"
    
    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id"))
    vocabulary_id = Column(Integer, ForeignKey("vocabularies.id"))
    game_mode = Column(String)  # "definition-to-word", "word-to-definition", "spelling"
    score = Column(Integer, default=0)
    total_questions = Column(Integer, default=0)
    correct_answers = Column(Integer, default=0)
    groups_selected = Column(JSON, nullable=True)  # List of group names
    status = Column(String, default=GameSessionStatus.IN_PROGRESS.value)
    started_at = Column(DateTime, default=datetime.utcnow)
    ended_at = Column(DateTime, nullable=True)
    is_completed = Column(Boolean, default=False)
    
    # Relationships
    user = relationship("User", back_populates="game_sessions")
    vocabulary = relationship("Vocabulary", back_populates="game_sessions")
    word_attempts = relationship("WordAttempt", back_populates="game_session", cascade="all, delete-orphan")


class Progress(Base):
    __tablename__ = "progress"
    
    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id"))
    word_id = Column(Integer, ForeignKey("words.id"))
    correct_count = Column(Integer, default=0)
    partially_correct_count = Column(Integer, default=0)
    incorrect_count = Column(Integer, default=0)
    accuracy = Column(Float, default=0.0)
    last_practiced = Column(DateTime, nullable=True)
    mastery_level = Column(Float, default=0.0)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)
    
    # Relationships
    user = relationship("User", back_populates="progress")
    word = relationship("Word", back_populates="progress")


class WordAttempt(Base):
    __tablename__ = "word_attempts"
    
    id = Column(Integer, primary_key=True, index=True)
    game_session_id = Column(Integer, ForeignKey("game_sessions.id"))
    word_id = Column(Integer, ForeignKey("words.id"))
    user_answer = Column(String)
    correctness = Column(String, default=CorrectnessLevel.INCORRECT.value)
    attempt_number = Column(Integer, default=1)
    timestamp = Column(DateTime, default=datetime.utcnow)
    
    # Relationships
    game_session = relationship("GameSession", back_populates="word_attempts")
    word = relationship("Word", back_populates="word_attempts")


# Create all tables
Base.metadata.create_all(bind=engine)


def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()
