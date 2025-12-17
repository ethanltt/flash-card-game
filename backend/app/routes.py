from fastapi import APIRouter, Depends, HTTPException, status, Header
from sqlalchemy.orm import Session
from typing import List, Optional
from datetime import datetime, timedelta

from app.database import get_db, User, Vocabulary, Word, GameSession, Progress
from app.schemas import (
    UserCreate, UserLogin, UserResponse, TokenResponse,
    VocabularyCreate, VocabularyResponse, VocabularyWithWords,
    WordCreate, WordResponse, WordWithProgress,
    GameSessionCreate, GameSessionUpdate, GameSessionResponse,
    AnswerSubmission, RecommendationResponse, ProgressResponse,
    GoogleSheetsImport
)
from app.utils import (
    hash_password, verify_password, create_access_token,
    decode_token, calculate_accuracy, calculate_mastery_level
)

router = APIRouter()


# Helper function to get current user from token
def get_current_user(authorization: Optional[str] = Header(None, alias="Authorization"), db: Session = Depends(get_db)) -> User:
    """Get current user from JWT token."""
    if not authorization:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Not authenticated"
        )
    
    # Handle both "Bearer token" and just "token" formats
    if authorization.startswith("Bearer "):
        token = authorization.split(" ")[1]
    else:
        token = authorization
    
    payload = decode_token(token)
    
    if not payload:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid token"
        )
    
    user_id = payload.get("sub")
    if not user_id:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid token"
        )
    
    # Convert user_id from string to int
    try:
        user_id = int(user_id)
    except (ValueError, TypeError):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid token"
        )
    
    user = db.query(User).filter(User.id == user_id).first()
    if not user:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="User not found"
        )
    
    return user


# Auth Routes
@router.post("/auth/register", response_model=TokenResponse)
def register(user_data: UserCreate, db: Session = Depends(get_db)):
    """Register a new user."""
    # Check if user exists
    existing_user = db.query(User).filter(User.username == user_data.username).first()
    if existing_user:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Username already exists"
        )
    
    # Create new user
    user = User(
        username=user_data.username,
        password_hash=hash_password(user_data.password)
    )
    db.add(user)
    db.commit()
    db.refresh(user)
    
    # Create token
    access_token = create_access_token(data={"sub": str(user.id)})
    
    return {
        "access_token": access_token,
        "token_type": "bearer",
        "user": UserResponse.from_orm(user)
    }


@router.post("/auth/login", response_model=TokenResponse)
def login(user_data: UserLogin, db: Session = Depends(get_db)):
    """Login user and return JWT token."""
    user = db.query(User).filter(User.username == user_data.username).first()
    
    if not user or not verify_password(user_data.password, user.password_hash):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid username or password"
        )
    
    # Create token
    access_token = create_access_token(data={"sub": str(user.id)})
    
    return {
        "access_token": access_token,
        "token_type": "bearer",
        "user": UserResponse.from_orm(user)
    }


# User Routes
@router.get("/users/me", response_model=UserResponse)
def get_current_user_info(
    current_user: User = Depends(get_current_user)
):
    """Get current user information."""
    return UserResponse.from_orm(current_user)


# Vocabulary Routes
@router.post("/vocabularies", response_model=VocabularyResponse)
def create_vocabulary(
    vocab_data: VocabularyCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """Create a new vocabulary set."""
    vocabulary = Vocabulary(
        name=vocab_data.name,
        description=vocab_data.description,
        user_id=current_user.id
    )
    db.add(vocabulary)
    db.commit()
    db.refresh(vocabulary)
    
    return VocabularyResponse.from_orm(vocabulary)


@router.get("/vocabularies", response_model=List[VocabularyWithWords])
def list_vocabularies(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """List all vocabularies for current user."""
    vocabularies = db.query(Vocabulary).filter(Vocabulary.user_id == current_user.id).all()
    
    result = []
    for vocab in vocabularies:
        vocab_data = VocabularyResponse.from_orm(vocab)
        words = []
        
        for word in vocab.words:
            progress = db.query(Progress).filter(
                Progress.word_id == word.id,
                Progress.user_id == current_user.id
            ).first()
            
            word_data = WordWithProgress(
                id=word.id,
                word=word.word,
                definition=word.definition,
                vocabulary_id=word.vocabulary_id,
                created_at=word.created_at,
                accuracy=progress.accuracy if progress else 0.0,
                mastery_level=progress.mastery_level if progress else 0.0
            )
            words.append(word_data)
        
        result.append(VocabularyWithWords(
            **vocab_data.dict(),
            words=words
        ))
    
    return result


@router.get("/vocabularies/{vocab_id}", response_model=VocabularyWithWords)
def get_vocabulary(
    vocab_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """Get a specific vocabulary with all words."""
    # User already injected as current_user
    
    vocabulary = db.query(Vocabulary).filter(
        Vocabulary.id == vocab_id,
        Vocabulary.user_id == current_user.id
    ).first()
    
    if not vocabulary:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Vocabulary not found"
        )
    
    vocab_data = VocabularyResponse.from_orm(vocabulary)
    words = []
    
    for word in vocabulary.words:
        progress = db.query(Progress).filter(
            Progress.word_id == word.id,
            Progress.user_id == current_user.id
        ).first()
        
        word_data = WordWithProgress(
            id=word.id,
            word=word.word,
            definition=word.definition,
            vocabulary_id=word.vocabulary_id,
            created_at=word.created_at,
            accuracy=progress.accuracy if progress else 0.0,
            mastery_level=progress.mastery_level if progress else 0.0
        )
        words.append(word_data)
    
    return VocabularyWithWords(
        **vocab_data.dict(),
        words=words
    )


# Word Routes
@router.post("/vocabularies/{vocab_id}/words", response_model=WordResponse)
def add_word(
    vocab_id: int,
    word_data: WordCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """Add a word to a vocabulary."""
    # User already injected as current_user
    
    vocabulary = db.query(Vocabulary).filter(
        Vocabulary.id == vocab_id,
        Vocabulary.user_id == current_user.id
    ).first()
    
    if not vocabulary:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Vocabulary not found"
        )
    
    word = Word(
        word=word_data.word,
        definition=word_data.definition,
        vocabulary_id=vocab_id
    )
    db.add(word)
    db.commit()
    db.refresh(word)
    
    return WordResponse.from_orm(word)


# Game Session Routes
@router.post("/game-sessions", response_model=GameSessionResponse)
def start_game_session(
    session_data: GameSessionCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """Start a new game session."""
    # User already injected as current_user
    
    vocabulary = db.query(Vocabulary).filter(
        Vocabulary.id == session_data.vocabulary_id,
        Vocabulary.user_id == current_user.id
    ).first()
    
    if not vocabulary:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Vocabulary not found"
        )
    
    game_session = GameSession(
        user_id=current_user.id,
        vocabulary_id=session_data.vocabulary_id,
        game_mode=session_data.game_mode
    )
    db.add(game_session)
    db.commit()
    db.refresh(game_session)
    
    return GameSessionResponse.from_orm(game_session)


@router.get("/game-sessions/{session_id}", response_model=GameSessionResponse)
def get_game_session(
    session_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """Get a game session."""
    # User already injected as current_user
    
    game_session = db.query(GameSession).filter(
        GameSession.id == session_id,
        GameSession.user_id == current_user.id
    ).first()
    
    if not game_session:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Game session not found"
        )
    
    return GameSessionResponse.from_orm(game_session)


@router.put("/game-sessions/{session_id}", response_model=GameSessionResponse)
def update_game_session(
    session_id: int,
    session_update: GameSessionUpdate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """Update a game session."""
    # User already injected as current_user
    
    game_session = db.query(GameSession).filter(
        GameSession.id == session_id,
        GameSession.user_id == current_user.id
    ).first()
    
    if not game_session:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Game session not found"
        )
    
    game_session.score = session_update.score
    game_session.total_questions = session_update.total_questions
    game_session.correct_answers = session_update.correct_answers
    game_session.is_completed = session_update.is_completed
    
    if session_update.is_completed:
        game_session.ended_at = datetime.utcnow()
    
    db.commit()
    db.refresh(game_session)
    
    return GameSessionResponse.from_orm(game_session)


@router.post("/game-sessions/{session_id}/answer")
def submit_answer(
    session_id: int,
    answer: AnswerSubmission,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """Submit an answer and update progress."""
    # User already injected as current_user
    
    game_session = db.query(GameSession).filter(
        GameSession.id == session_id,
        GameSession.user_id == current_user.id
    ).first()
    
    if not game_session:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Game session not found"
        )
    
    # Get or create progress record
    progress = db.query(Progress).filter(
        Progress.user_id == current_user.id,
        Progress.word_id == answer.word_id
    ).first()
    
    if not progress:
        progress = Progress(user_id=current_user.id, word_id=answer.word_id)
        db.add(progress)
    
    # Update progress
    if answer.is_correct:
        progress.correct_count += 1
    else:
        progress.incorrect_count += 1
    
    progress.last_practiced = datetime.utcnow()
    total_attempts = progress.correct_count + progress.incorrect_count
    progress.accuracy = calculate_accuracy(progress.correct_count, total_attempts)
    progress.mastery_level = calculate_mastery_level(progress.correct_count, progress.incorrect_count)
    
    db.commit()
    
    return {"status": "success", "progress": ProgressResponse.from_orm(progress)}


# Progress Routes
@router.get("/progress", response_model=List[ProgressResponse])
def get_user_progress(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """Get all progress records for current user."""
    # User already injected as current_user
    progress_records = db.query(Progress).filter(Progress.user_id == current_user.id).all()
    return [ProgressResponse.from_orm(p) for p in progress_records]


@router.get("/progress/word/{word_id}", response_model=ProgressResponse)
def get_word_progress(
    word_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """Get progress for a specific word."""
    # User already injected as current_user
    
    progress = db.query(Progress).filter(
        Progress.user_id == current_user.id,
        Progress.word_id == word_id
    ).first()
    
    if not progress:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Progress not found"
        )
    
    return ProgressResponse.from_orm(progress)


# Recommendations Routes
@router.get("/recommendations", response_model=List[RecommendationResponse])
def get_recommendations(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """Get recommended vocabularies based on performance."""
    # User already injected as current_user
    
    recommendations = []
    
    # Get all vocabularies for the user
    vocabularies = db.query(Vocabulary).filter(Vocabulary.user_id == current_user.id).all()
    
    for vocab in vocabularies:
        # Calculate average accuracy
        words = vocab.words
        if not words:
            continue
        
        total_accuracy = 0
        total_words = 0
        
        for word in words:
            progress = db.query(Progress).filter(
                Progress.user_id == current_user.id,
                Progress.word_id == word.id
            ).first()
            
            if progress:
                total_accuracy += progress.accuracy
                total_words += 1
        
        avg_accuracy = total_accuracy / total_words if total_words > 0 else 0
        
        # Check if should recommend
        if avg_accuracy < 75:  # Low accuracy
            recommendation = RecommendationResponse(
                vocabulary_id=vocab.id,
                vocabulary_name=vocab.name,
                reason="low_accuracy" if avg_accuracy > 0 else "not_started",
                priority=100 - avg_accuracy if avg_accuracy > 0 else 100
            )
            recommendations.append(recommendation)
        elif avg_accuracy >= 75:  # Check for spaced repetition
            # Check last practice time
            latest_practice = db.query(Progress).filter(
                Progress.user_id == current_user.id,
                Progress.word_id.in_([w.id for w in words])
            ).order_by(Progress.last_practiced.desc()).first()
            
            if latest_practice and latest_practice.last_practiced:
                days_since = (datetime.utcnow() - latest_practice.last_practiced).days
                if days_since > 1:  # More than 1 day
                    recommendation = RecommendationResponse(
                        vocabulary_id=vocab.id,
                        vocabulary_name=vocab.name,
                        reason="spaced_repetition",
                        priority=days_since * 10
                    )
                    recommendations.append(recommendation)
    
    # Sort by priority
    recommendations.sort(key=lambda x: x.priority, reverse=True)
    
    return recommendations[:5]  # Return top 5 recommendations


# Import Routes
@router.post("/import/google-sheets")
def import_from_google_sheets(
    import_data: GoogleSheetsImport,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """Import vocabulary from a public Google Sheet."""
    from app.utils import extract_sheet_id, fetch_google_sheet_data
    
    # Extract sheet ID from URL
    sheet_id = extract_sheet_id(import_data.sheet_url)
    if not sheet_id:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid Google Sheets URL"
        )
    
    # Fetch data from sheet
    sheet_data = fetch_google_sheet_data(sheet_id)
    if not sheet_data:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Could not fetch data from sheet. Make sure it's publicly accessible and has 'Word' and 'Definition' columns."
        )
    
    # Create vocabulary
    vocabulary = Vocabulary(
        name=import_data.vocab_name,
        description=f"Imported from Google Sheets",
        user_id=current_user.id
    )
    db.add(vocabulary)
    db.commit()
    db.refresh(vocabulary)
    
    # Add words
    for item in sheet_data:
        word = Word(
            word=item.get('word', ''),
            definition=item.get('definition', ''),
            vocabulary_id=vocabulary.id
        )
        db.add(word)
    
    db.commit()
    
    return {
        "message": f"Successfully imported {len(sheet_data)} words",
        "vocabulary_id": vocabulary.id,
        "vocabulary_name": import_data.vocab_name,
        "words_count": len(sheet_data)
    }
