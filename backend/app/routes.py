from fastapi import APIRouter, Depends, HTTPException, status, Header, Query
from sqlalchemy.orm import Session
from sqlalchemy import func
from typing import List, Optional
from datetime import datetime, timedelta

from app.database import (
    get_db, User, Vocabulary, Word, GameSession, Progress, WordAttempt,
    GameSessionStatus, CorrectnessLevel
)
from app.schemas import (
    UserCreate, UserLogin, UserResponse, TokenResponse,
    VocabularyCreate, VocabularyUpdate, VocabularyResponse, VocabularyWithWords,
    WordCreate, WordUpdate, WordResponse, WordWithProgress, WordWithMastery,
    GameSessionCreate, GameSessionUpdate, GameSessionResponse, GameSessionWithAttempts,
    AnswerSubmission, AnswerSubmissionRequest, AnswerSubmissionResponse,
    RecommendationResponse, ProgressResponse,
    GoogleSheetsImport, GoogleSheetsImportResponse, RefreshWordListResponse,
    WordAttemptResponse, WordAttemptWithDetails, SessionReviewResponse,
    GroupMastery, MasteryByGroupResponse, DashboardResponse, QuickStartData,
    PrioritizedWordsResponse, SkipWordRequest, SkipWordResponse, HintResponse,
    WordProgressResponse, VocabularyOverviewResponse, DailyMasteryData,
    MasteryHistoryResponse, GameSessionsListResponse, StaleSessionsResponse
)
from app.utils import (
    hash_password, verify_password, create_access_token,
    decode_token, calculate_accuracy, calculate_mastery_level,
    calculate_mastery_score, is_almost_correct, is_exact_match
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
    include_archived: bool = False,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """List all vocabularies for current user."""
    query = db.query(Vocabulary).filter(Vocabulary.user_id == current_user.id)
    
    if not include_archived:
        query = query.filter(Vocabulary.is_archived == False)
    
    vocabularies = query.all()
    
    result = []
    for vocab in vocabularies:
        vocab_data = VocabularyResponse.from_orm(vocab)
        words = []
        
        for word in vocab.words:
            if not word.is_active:
                continue
            progress = db.query(Progress).filter(
                Progress.word_id == word.id,
                Progress.user_id == current_user.id
            ).first()
            
            word_data = WordWithProgress(
                id=word.id,
                word=word.word,
                definition=word.definition,
                vocabulary_id=word.vocabulary_id,
                group=word.group,
                is_active=word.is_active,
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


@router.get("/vocabularies/last-played")
def get_last_played_vocabulary(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """Get the last played vocabulary with group mastery data."""
    # Find the most recent game session
    last_session = db.query(GameSession).filter(
        GameSession.user_id == current_user.id
    ).order_by(GameSession.started_at.desc()).first()

    if not last_session:
        return None

    vocabulary = db.query(Vocabulary).filter(
        Vocabulary.id == last_session.vocabulary_id
    ).first()

    if not vocabulary:
        return None

    # Get group mastery for this vocabulary
    words = db.query(Word).filter(Word.vocabulary_id == vocabulary.id, Word.is_active == True).all()
    groups = {}

    for word in words:
        group = word.group or 'default'
        if group not in groups:
            groups[group] = {'total_mastery': 0.0, 'count': 0, 'last_practiced': None}

        progress = db.query(Progress).filter(
            Progress.word_id == word.id,
            Progress.user_id == current_user.id
        ).first()

        if progress:
            groups[group]['total_mastery'] += progress.mastery_level
            if progress.last_practiced:
                if groups[group]['last_practiced'] is None or progress.last_practiced > groups[group]['last_practiced']:
                    groups[group]['last_practiced'] = progress.last_practiced
        groups[group]['count'] += 1

    group_mastery = []
    for group_name, data in groups.items():
        avg_mastery = data['total_mastery'] / data['count'] if data['count'] > 0 else 0.0
        group_mastery.append({
            'group': group_name,
            'averageMastery': avg_mastery,
            'wordCount': data['count'],
            'lastPracticed': data['last_practiced']
        })

    return {
        'id': str(vocabulary.id),
        'name': vocabulary.name,
        'description': vocabulary.description,
        'lastPlayedAt': last_session.started_at,
        'groupMastery': group_mastery
    }


@router.get("/review-stats")
def get_review_stats(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """Get count of words needing review (partial or incorrect answers)."""
    # Get all user's vocabularies
    vocabularies = db.query(Vocabulary).filter(
        Vocabulary.user_id == current_user.id,
        Vocabulary.is_archived == False
    ).all()

    total_review_words = 0
    vocab_review_counts = []

    for vocab in vocabularies:
        words = db.query(Word).filter(
            Word.vocabulary_id == vocab.id,
            Word.is_active == True
        ).all()

        review_count = 0
        for word in words:
            progress = db.query(Progress).filter(
                Progress.user_id == current_user.id,
                Progress.word_id == word.id
            ).first()

            if progress and (progress.partially_correct_count > 0 or progress.incorrect_count > 0):
                review_count += 1

        if review_count > 0:
            vocab_review_counts.append({
                'vocabulary_id': vocab.id,
                'vocabulary_name': vocab.name,
                'review_count': review_count
            })
            total_review_words += review_count

    return {
        'total_review_words': total_review_words,
        'vocabularies': vocab_review_counts
    }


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
            group=word.group,
            is_active=word.is_active,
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
        group=word_data.group or "default",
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
        game_mode=session_data.game_mode,
        groups_selected=session_data.groups,
        status=GameSessionStatus.IN_PROGRESS.value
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
    """Submit an answer and update progress (legacy endpoint)."""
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
    total_attempts = progress.correct_count + progress.partially_correct_count + progress.incorrect_count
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
                priority=int(100 - avg_accuracy) if avg_accuracy > 0 else 100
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
    """Import vocabulary from a public Google Sheet (legacy endpoint)."""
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
        user_id=current_user.id,
        google_sheet_url=import_data.sheet_url
    )
    db.add(vocabulary)
    db.commit()
    db.refresh(vocabulary)
    
    # Add words with group metadata
    groups_found = set()
    for item in sheet_data:
        group = item.get('group', 'default')
        groups_found.add(group)
        word = Word(
            word=item.get('word', ''),
            definition=item.get('definition', ''),
            group=group,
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


# New Google Sheets Import endpoint
@router.post("/vocabularies/import-google-sheet", response_model=GoogleSheetsImportResponse)
def import_vocabulary_from_google_sheet(
    import_data: GoogleSheetsImport,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """Import vocabulary from a public Google Sheet with group support."""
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
            detail="Could not fetch data from sheet. Make sure it's publicly accessible and has 'word' and 'definition' columns."
        )
    
    # Create vocabulary with google_sheet_url stored
    vocabulary = Vocabulary(
        name=import_data.vocab_name,
        description=f"Imported from Google Sheets",
        user_id=current_user.id,
        google_sheet_url=import_data.sheet_url
    )
    db.add(vocabulary)
    db.commit()
    db.refresh(vocabulary)
    
    # Track groups found and handle duplicates (use most recent)
    groups_found = set()
    word_dict = {}  # Use dict to handle duplicates - last one wins
    
    for item in sheet_data:
        word_text = item.get('word', '').strip()
        definition = item.get('definition', '').strip()
        group = item.get('group', 'default').strip() or 'default'
        
        # Skip words without definitions
        if not word_text or not definition:
            continue
        
        groups_found.add(group)
        word_dict[word_text.lower()] = {
            'word': word_text,
            'definition': definition,
            'group': group
        }
    
    # Add words
    for word_data in word_dict.values():
        word = Word(
            word=word_data['word'],
            definition=word_data['definition'],
            group=word_data['group'],
            vocabulary_id=vocabulary.id
        )
        db.add(word)
    
    db.commit()
    
    return GoogleSheetsImportResponse(
        message=f"Successfully imported {len(word_dict)} words",
        vocabulary_id=vocabulary.id,
        vocabulary_name=import_data.vocab_name,
        words_count=len(word_dict),
        groups_found=list(groups_found),
        google_sheet_url=import_data.sheet_url
    )


# Refresh word list from Google Sheets
@router.put("/vocabularies/{vocab_id}/refresh", response_model=RefreshWordListResponse)
def refresh_vocabulary_from_sheet(
    vocab_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """Refresh vocabulary words from the stored Google Sheet URL."""
    from app.utils import extract_sheet_id, fetch_google_sheet_data
    
    vocabulary = db.query(Vocabulary).filter(
        Vocabulary.id == vocab_id,
        Vocabulary.user_id == current_user.id
    ).first()
    
    if not vocabulary:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Vocabulary not found"
        )
    
    if not vocabulary.google_sheet_url:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="This vocabulary was not imported from Google Sheets"
        )
    
    # Fetch data from sheet
    sheet_id = extract_sheet_id(vocabulary.google_sheet_url)
    sheet_data = fetch_google_sheet_data(sheet_id)
    
    if not sheet_data:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Could not fetch data from sheet"
        )
    
    # Build a dict of new words (handle duplicates)
    new_words_dict = {}
    for item in sheet_data:
        word_text = item.get('word', '').strip()
        definition = item.get('definition', '').strip()
        group = item.get('group', 'default').strip() or 'default'
        
        if not word_text or not definition:
            continue
        
        new_words_dict[word_text.lower()] = {
            'word': word_text,
            'definition': definition,
            'group': group
        }
    
    # Get existing active words
    existing_words = db.query(Word).filter(
        Word.vocabulary_id == vocab_id,
        Word.is_active == True
    ).all()
    
    existing_word_map = {w.word.lower(): w for w in existing_words}
    
    words_added = 0
    words_updated = 0
    words_deactivated = 0
    
    # Upsert words from sheet
    for word_key, word_data in new_words_dict.items():
        if word_key in existing_word_map:
            # Update existing word
            existing_word = existing_word_map[word_key]
            if existing_word.definition != word_data['definition'] or existing_word.group != word_data['group']:
                existing_word.definition = word_data['definition']
                existing_word.group = word_data['group']
                words_updated += 1
        else:
            # Add new word
            word = Word(
                word=word_data['word'],
                definition=word_data['definition'],
                group=word_data['group'],
                vocabulary_id=vocab_id
            )
            db.add(word)
            words_added += 1
    
    # Mark words as inactive if removed from source
    for word_key, existing_word in existing_word_map.items():
        if word_key not in new_words_dict:
            existing_word.is_active = False
            words_deactivated += 1
    
    vocabulary.updated_at = datetime.utcnow()
    db.commit()
    
    return RefreshWordListResponse(
        message=f"Vocabulary refreshed successfully",
        words_added=words_added,
        words_updated=words_updated,
        words_deactivated=words_deactivated
    )


# Update vocabulary
@router.put("/vocabularies/{vocab_id}", response_model=VocabularyResponse)
def update_vocabulary(
    vocab_id: int,
    vocab_data: VocabularyUpdate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """Update a vocabulary and optionally its words."""
    vocabulary = db.query(Vocabulary).filter(
        Vocabulary.id == vocab_id,
        Vocabulary.user_id == current_user.id
    ).first()
    
    if not vocabulary:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Vocabulary not found"
        )
    
    if vocab_data.name is not None:
        vocabulary.name = vocab_data.name
    if vocab_data.description is not None:
        vocabulary.description = vocab_data.description
    
    # If words are provided, update them
    if vocab_data.words is not None:
        # Mark all existing words as inactive
        for word in vocabulary.words:
            word.is_active = False
        
        # Add/update words from the request
        for word_data in vocab_data.words:
            # Check if word already exists
            existing_word = db.query(Word).filter(
                Word.vocabulary_id == vocab_id,
                func.lower(Word.word) == word_data.word.lower()
            ).first()
            
            if existing_word:
                existing_word.definition = word_data.definition
                existing_word.group = word_data.group or "default"
                existing_word.is_active = True
            else:
                new_word = Word(
                    word=word_data.word,
                    definition=word_data.definition,
                    group=word_data.group or "default",
                    vocabulary_id=vocab_id
                )
                db.add(new_word)
    
    vocabulary.updated_at = datetime.utcnow()
    db.commit()
    db.refresh(vocabulary)
    
    return VocabularyResponse.from_orm(vocabulary)


# Archive/unarchive vocabulary
@router.put("/vocabularies/{vocab_id}/archive")
def toggle_vocabulary_archive(
    vocab_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """Archive or unarchive a vocabulary."""
    vocabulary = db.query(Vocabulary).filter(
        Vocabulary.id == vocab_id,
        Vocabulary.user_id == current_user.id
    ).first()
    
    if not vocabulary:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Vocabulary not found"
        )
    
    vocabulary.is_archived = not vocabulary.is_archived
    vocabulary.updated_at = datetime.utcnow()
    db.commit()
    
    return {
        "message": f"Vocabulary {'archived' if vocabulary.is_archived else 'unarchived'} successfully",
        "is_archived": vocabulary.is_archived
    }


# Delete vocabulary
@router.delete("/vocabularies/{vocab_id}")
def delete_vocabulary(
    vocab_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """Delete a vocabulary and all associated data."""
    vocabulary = db.query(Vocabulary).filter(
        Vocabulary.id == vocab_id,
        Vocabulary.user_id == current_user.id
    ).first()
    
    if not vocabulary:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Vocabulary not found"
        )
    
    # Delete associated game sessions and their word attempts
    game_sessions = db.query(GameSession).filter(
        GameSession.vocabulary_id == vocab_id
    ).all()
    
    for session in game_sessions:
        db.query(WordAttempt).filter(WordAttempt.game_session_id == session.id).delete()
    
    db.query(GameSession).filter(GameSession.vocabulary_id == vocab_id).delete()
    
    # Delete associated progress records for words in this vocabulary
    word_ids = [w.id for w in vocabulary.words]
    if word_ids:
        db.query(Progress).filter(Progress.word_id.in_(word_ids)).delete(synchronize_session=False)
    
    # Delete vocabulary (cascade will delete words)
    db.delete(vocabulary)
    db.commit()
    
    return {"message": "Vocabulary deleted successfully"}


# New submit answer endpoint with Levenshtein support
@router.post("/game-sessions/{session_id}/submit-answer", response_model=AnswerSubmissionResponse)
def submit_answer_with_check(
    session_id: int,
    answer: AnswerSubmissionRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """Submit an answer with automatic correctness checking."""
    game_session = db.query(GameSession).filter(
        GameSession.id == session_id,
        GameSession.user_id == current_user.id
    ).first()
    
    if not game_session:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Game session not found"
        )
    
    if game_session.status not in [GameSessionStatus.IN_PROGRESS.value, "in_progress"]:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Game session is not in progress"
        )
    
    # Get the word
    word = db.query(Word).filter(Word.id == answer.word_id).first()
    if not word:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Word not found"
        )
    
    # Get the correct answer based on game mode
    if game_session.game_mode in ["definition-to-word", "spelling"]:
        correct_answer = word.word
    else:
        correct_answer = word.definition
    
    # Count existing attempts for this word in this session
    existing_attempts = db.query(WordAttempt).filter(
        WordAttempt.game_session_id == session_id,
        WordAttempt.word_id == answer.word_id
    ).count()
    
    attempt_number = existing_attempts + 1
    
    # Check correctness
    is_correct = is_exact_match(answer.user_answer, correct_answer)
    is_almost = False
    allow_retry = False
    correctness = CorrectnessLevel.INCORRECT.value
    
    if is_correct:
        correctness = CorrectnessLevel.CORRECT.value
    elif is_almost_correct(answer.user_answer, correct_answer):
        is_almost = True
        if attempt_number == 1:
            # First attempt and almost correct - allow retry
            correctness = CorrectnessLevel.PARTIALLY_CORRECT.value
            allow_retry = True
        else:
            # Second attempt - still counts as partially correct
            correctness = CorrectnessLevel.PARTIALLY_CORRECT.value
    
    # Create word attempt record
    word_attempt = WordAttempt(
        game_session_id=session_id,
        word_id=answer.word_id,
        user_answer=answer.user_answer,
        correctness=correctness,
        attempt_number=attempt_number
    )
    db.add(word_attempt)
    
    # Update progress (only on final attempt or correct answer)
    if is_correct or not allow_retry:
        progress = db.query(Progress).filter(
            Progress.user_id == current_user.id,
            Progress.word_id == answer.word_id
        ).first()
        
        if not progress:
            progress = Progress(
                user_id=current_user.id,
                word_id=answer.word_id,
                correct_count=0,
                partially_correct_count=0,
                incorrect_count=0
            )
            db.add(progress)

        # Ensure counts are not None before incrementing
        if progress.correct_count is None:
            progress.correct_count = 0
        if progress.partially_correct_count is None:
            progress.partially_correct_count = 0
        if progress.incorrect_count is None:
            progress.incorrect_count = 0

        if is_correct:
            progress.correct_count += 1
        elif is_almost:
            progress.partially_correct_count += 1
        else:
            progress.incorrect_count += 1
        
        progress.last_practiced = datetime.utcnow()
        total = progress.correct_count + progress.partially_correct_count + progress.incorrect_count
        progress.accuracy = calculate_accuracy(progress.correct_count, total)
        progress.mastery_level = calculate_mastery_score(
            progress.correct_count,
            progress.partially_correct_count,
            progress.incorrect_count,
            progress.last_practiced
        ) * 100  # Convert to percentage
        
        # Update game session stats
        game_session.total_questions += 1
        if is_correct:
            game_session.correct_answers += 1
            game_session.score += 10
        elif is_almost:
            game_session.score += 5
    
    db.commit()
    
    return AnswerSubmissionResponse(
        is_correct=is_correct,
        is_almost_correct=is_almost,
        correct_answer=correct_answer,
        attempt_number=attempt_number,
        allow_retry=allow_retry
    )


# Pause game session
@router.put("/game-sessions/{session_id}/pause")
def pause_game_session(
    session_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """Pause a game session."""
    game_session = db.query(GameSession).filter(
        GameSession.id == session_id,
        GameSession.user_id == current_user.id
    ).first()
    
    if not game_session:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Game session not found"
        )
    
    game_session.status = GameSessionStatus.PAUSED.value
    db.commit()
    
    return {"message": "Game session paused", "status": game_session.status}


# Resume game session
@router.put("/game-sessions/{session_id}/resume")
def resume_game_session(
    session_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """Resume a paused game session."""
    game_session = db.query(GameSession).filter(
        GameSession.id == session_id,
        GameSession.user_id == current_user.id
    ).first()
    
    if not game_session:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Game session not found"
        )
    
    if game_session.status != GameSessionStatus.PAUSED.value:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Game session is not paused"
        )
    
    game_session.status = GameSessionStatus.IN_PROGRESS.value
    db.commit()
    
    return {"message": "Game session resumed", "status": game_session.status}


# Complete game session
@router.put("/game-sessions/{session_id}/complete")
def complete_game_session(
    session_id: int,
    abandoned: bool = False,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """Complete or abandon a game session."""
    game_session = db.query(GameSession).filter(
        GameSession.id == session_id,
        GameSession.user_id == current_user.id
    ).first()
    
    if not game_session:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Game session not found"
        )
    
    game_session.status = GameSessionStatus.ABANDONED.value if abandoned else GameSessionStatus.COMPLETED.value
    game_session.is_completed = True
    game_session.ended_at = datetime.utcnow()
    db.commit()
    
    return {
        "message": f"Game session {'abandoned' if abandoned else 'completed'}",
        "status": game_session.status
    }


# Get prioritized words for a game session
@router.get("/game-sessions/{session_id}/words", response_model=PrioritizedWordsResponse)
def get_session_words(
    session_id: int,
    session_size: int = Query(default=20, ge=5, le=50),
    review_only: bool = Query(default=False),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """Get prioritized words for a game session based on mastery scores."""
    game_session = db.query(GameSession).filter(
        GameSession.id == session_id,
        GameSession.user_id == current_user.id
    ).first()

    if not game_session:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Game session not found"
        )

    # Get words from the vocabulary
    words_query = db.query(Word).filter(
        Word.vocabulary_id == game_session.vocabulary_id,
        Word.is_active == True
    )

    # Filter by selected groups if specified
    if game_session.groups_selected:
        words_query = words_query.filter(Word.group.in_(game_session.groups_selected))

    words = words_query.all()

    # Calculate mastery score for each word
    words_with_mastery = []
    for word in words:
        progress = db.query(Progress).filter(
            Progress.user_id == current_user.id,
            Progress.word_id == word.id
        ).first()

        if progress:
            mastery = calculate_mastery_score(
                progress.correct_count,
                progress.partially_correct_count,
                progress.incorrect_count,
                progress.last_practiced
            )
            # For review_only mode, only include words with partial or incorrect answers
            if review_only:
                if progress.partially_correct_count > 0 or progress.incorrect_count > 0:
                    words_with_mastery.append({
                        'word': word,
                        'mastery_score': mastery
                    })
            else:
                words_with_mastery.append({
                    'word': word,
                    'mastery_score': mastery
                })
        else:
            # No progress yet - include in regular mode, skip in review mode
            if not review_only:
                words_with_mastery.append({
                    'word': word,
                    'mastery_score': 0.0
                })

    # Sort by mastery score (lowest first for prioritization)
    words_with_mastery.sort(key=lambda x: x['mastery_score'])
    
    # Limit to session size
    limited_words = words_with_mastery[:session_size]
    
    result_words = []
    for item in limited_words:
        word = item['word']
        result_words.append(WordWithMastery(
            id=word.id,
            word=word.word,
            definition=word.definition,
            vocabulary_id=word.vocabulary_id,
            group=word.group,
            is_active=word.is_active,
            created_at=word.created_at,
            mastery_score=item['mastery_score']
        ))
    
    return PrioritizedWordsResponse(
        session_id=session_id,
        words=result_words,
        total_available=len(words)
    )


# Edit word
@router.put("/words/{word_id}", response_model=WordResponse)
def update_word(
    word_id: int,
    word_data: WordUpdate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """Update a word's definition or group (FR-010-01)."""
    # Find the word and verify ownership through vocabulary
    word = db.query(Word).filter(Word.id == word_id).first()
    
    if not word:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Word not found"
        )
    
    # Verify user owns the vocabulary
    vocabulary = db.query(Vocabulary).filter(
        Vocabulary.id == word.vocabulary_id,
        Vocabulary.user_id == current_user.id
    ).first()
    
    if not vocabulary:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="You don't have permission to edit this word"
        )
    
    # Update fields if provided
    if word_data.word is not None:
        word.word = word_data.word
    if word_data.definition is not None:
        word.definition = word_data.definition
    if word_data.group is not None:
        word.group = word_data.group
    if word_data.is_active is not None:
        word.is_active = word_data.is_active
    
    db.commit()
    db.refresh(word)
    
    return WordResponse.from_orm(word)


# Get prioritized words for vocabulary
@router.get("/vocabularies/{vocab_id}/prioritized-words", response_model=PrioritizedWordsResponse)
def get_prioritized_words(
    vocab_id: int,
    limit: int = Query(default=20, ge=5, le=50, description="Number of words to return (5-50)"),
    groups: Optional[List[str]] = Query(default=None, description="Filter by groups"),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """Get words sorted by mastery score (lowest first) for prioritized practice (FR-008-01)."""
    vocabulary = db.query(Vocabulary).filter(
        Vocabulary.id == vocab_id,
        Vocabulary.user_id == current_user.id
    ).first()
    
    if not vocabulary:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Vocabulary not found"
        )
    
    # Get words from the vocabulary
    words_query = db.query(Word).filter(
        Word.vocabulary_id == vocab_id,
        Word.is_active == True
    )
    
    # Filter by selected groups if specified
    if groups:
        words_query = words_query.filter(Word.group.in_(groups))
    
    words = words_query.all()
    
    # Calculate mastery score for each word
    words_with_mastery = []
    for word in words:
        progress = db.query(Progress).filter(
            Progress.user_id == current_user.id,
            Progress.word_id == word.id
        ).first()
        
        if progress:
            mastery = calculate_mastery_score(
                progress.correct_count,
                progress.partially_correct_count,
                progress.incorrect_count,
                progress.last_practiced
            )
        else:
            mastery = 0.0
        
        words_with_mastery.append({
            'word': word,
            'mastery_score': mastery
        })
    
    # Sort by mastery score (lowest first for prioritization)
    words_with_mastery.sort(key=lambda x: x['mastery_score'])
    
    # Limit results
    total_available = len(words_with_mastery)
    limited_words = words_with_mastery[:limit]
    
    result_words = []
    for item in limited_words:
        word = item['word']
        result_words.append(WordWithMastery(
            id=word.id,
            word=word.word,
            definition=word.definition,
            vocabulary_id=word.vocabulary_id,
            group=word.group,
            is_active=word.is_active,
            created_at=word.created_at,
            mastery_score=item['mastery_score']
        ))
    
    return PrioritizedWordsResponse(
        session_id=0,  # 0 indicates vocabulary-level query, not session
        words=result_words,
        total_available=total_available
    )


# Get session review
@router.get("/game-sessions/{session_id}/review", response_model=SessionReviewResponse)
def get_session_review(
    session_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """Get review of all attempts in a game session."""
    game_session = db.query(GameSession).filter(
        GameSession.id == session_id,
        GameSession.user_id == current_user.id
    ).first()
    
    if not game_session:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Game session not found"
        )
    
    vocabulary = db.query(Vocabulary).filter(Vocabulary.id == game_session.vocabulary_id).first()
    
    # Get all word attempts
    attempts = db.query(WordAttempt).filter(
        WordAttempt.game_session_id == session_id
    ).order_by(WordAttempt.timestamp).all()
    
    attempts_with_details = []
    correct_count = 0
    partial_count = 0
    incorrect_count = 0
    skipped_count = 0
    
    for attempt in attempts:
        word = db.query(Word).filter(Word.id == attempt.word_id).first()
        if not word:
            continue
        
        # Get correct answer based on game mode
        if game_session.game_mode in ["definition-to-word", "spelling"]:
            correct_answer = word.word
        else:
            correct_answer = word.definition
        
        attempts_with_details.append(WordAttemptWithDetails(
            id=attempt.id,
            game_session_id=attempt.game_session_id,
            word_id=attempt.word_id,
            user_answer=attempt.user_answer,
            correctness=attempt.correctness,
            attempt_number=attempt.attempt_number,
            timestamp=attempt.timestamp,
            word=word.word,
            correct_answer=correct_answer
        ))
        
        if attempt.correctness == CorrectnessLevel.CORRECT.value:
            correct_count += 1
        elif attempt.correctness == CorrectnessLevel.PARTIALLY_CORRECT.value:
            partial_count += 1
        elif attempt.correctness == CorrectnessLevel.SKIPPED.value:
            skipped_count += 1
        else:
            incorrect_count += 1
    
    # Calculate time taken
    time_taken = None
    if game_session.ended_at:
        time_taken = int((game_session.ended_at - game_session.started_at).total_seconds())
    
    return SessionReviewResponse(
        session_id=session_id,
        vocabulary_name=vocabulary.name if vocabulary else "Unknown",
        game_mode=game_session.game_mode,
        attempts=attempts_with_details,
        total_attempted=len(set(a.word_id for a in attempts)),  # Unique words attempted
        correct_count=correct_count,
        partial_count=partial_count,
        incorrect_count=incorrect_count,
        skipped_count=skipped_count,
        time_taken_seconds=time_taken,
        started_at=game_session.started_at,
        ended_at=game_session.ended_at
    )


# Get mastery by group
@router.get("/vocabularies/{vocab_id}/mastery-by-group", response_model=MasteryByGroupResponse)
def get_mastery_by_group(
    vocab_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """Get average mastery score for each group in a vocabulary."""
    vocabulary = db.query(Vocabulary).filter(
        Vocabulary.id == vocab_id,
        Vocabulary.user_id == current_user.id
    ).first()
    
    if not vocabulary:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Vocabulary not found"
        )
    
    # Get all active words grouped by group
    words = db.query(Word).filter(
        Word.vocabulary_id == vocab_id,
        Word.is_active == True
    ).all()
    
    # Group words by their group field
    groups_data = {}
    for word in words:
        group = word.group or "default"
        if group not in groups_data:
            groups_data[group] = {
                'words': [],
                'mastery_scores': [],
                'last_practiced': None
            }
        
        groups_data[group]['words'].append(word)
        
        # Get progress for this word
        progress = db.query(Progress).filter(
            Progress.user_id == current_user.id,
            Progress.word_id == word.id
        ).first()
        
        if progress:
            mastery = calculate_mastery_score(
                progress.correct_count,
                progress.partially_correct_count,
                progress.incorrect_count,
                progress.last_practiced
            )
            groups_data[group]['mastery_scores'].append(mastery)
            
            if progress.last_practiced:
                if groups_data[group]['last_practiced'] is None:
                    groups_data[group]['last_practiced'] = progress.last_practiced
                elif progress.last_practiced > groups_data[group]['last_practiced']:
                    groups_data[group]['last_practiced'] = progress.last_practiced
        else:
            groups_data[group]['mastery_scores'].append(0.0)
    
    # Calculate averages
    group_masteries = []
    for group_name, data in groups_data.items():
        avg_mastery = sum(data['mastery_scores']) / len(data['mastery_scores']) if data['mastery_scores'] else 0.0
        group_masteries.append(GroupMastery(
            group=group_name,
            average_mastery=round(avg_mastery, 4),
            word_count=len(data['words']),
            last_practiced=data['last_practiced']
        ))
    
    # Sort by group name
    group_masteries.sort(key=lambda x: x.group)
    
    return MasteryByGroupResponse(
        vocabulary_id=vocab_id,
        vocabulary_name=vocabulary.name,
        groups=group_masteries
    )


# Dashboard endpoint
@router.get("/dashboard", response_model=DashboardResponse)
def get_dashboard(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """Get dashboard data for the current user."""
    # Get last played vocabulary (from most recent game session)
    last_session = db.query(GameSession).filter(
        GameSession.user_id == current_user.id
    ).order_by(GameSession.started_at.desc()).first()
    
    last_played_vocabulary = None
    mastery_by_group = None
    quick_start = None
    
    if last_session:
        vocabulary = db.query(Vocabulary).filter(
            Vocabulary.id == last_session.vocabulary_id
        ).first()
        
        if vocabulary:
            last_played_vocabulary = VocabularyResponse.from_orm(vocabulary)
            
            # Get mastery by group for this vocabulary
            mastery_data = get_mastery_by_group(vocabulary.id, current_user, db)
            mastery_by_group = mastery_data
            
            # Build quick start data
            groups = list(set(w.group for w in vocabulary.words if w.is_active))
            
            # Find the group with lowest mastery for suggestion
            suggested_group = None
            if mastery_data.groups:
                lowest = min(mastery_data.groups, key=lambda x: x.average_mastery)
                suggested_group = lowest.group
            
            quick_start = QuickStartData(
                vocabulary_id=vocabulary.id,
                vocabulary_name=vocabulary.name,
                groups=groups,
                suggested_group=suggested_group
            )
    
    # Get recent sessions
    recent_sessions = db.query(GameSession).filter(
        GameSession.user_id == current_user.id
    ).order_by(GameSession.started_at.desc()).limit(5).all()
    
    # Calculate total words practiced
    total_words = db.query(Progress).filter(
        Progress.user_id == current_user.id
    ).count()
    
    # Calculate overall accuracy
    progress_records = db.query(Progress).filter(
        Progress.user_id == current_user.id
    ).all()
    
    total_correct = sum(p.correct_count for p in progress_records)
    total_attempts = sum(p.correct_count + p.partially_correct_count + p.incorrect_count for p in progress_records)
    overall_accuracy = (total_correct / total_attempts * 100) if total_attempts > 0 else 0.0
    
    return DashboardResponse(
        last_played_vocabulary=last_played_vocabulary,
        mastery_by_group=mastery_by_group,
        quick_start=quick_start,
        recent_sessions=[GameSessionResponse.from_orm(s) for s in recent_sessions],
        total_words_practiced=total_words,
        overall_accuracy=round(overall_accuracy, 2)
    )


# Skip/I Don't Know endpoint
@router.post("/game-sessions/{session_id}/skip-word", response_model=SkipWordResponse)
def skip_word(
    session_id: int,
    skip_data: SkipWordRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """Skip a word (I Don't Know) - marks word as skipped and returns correct answer."""
    # Get game session
    game_session = db.query(GameSession).filter(
        GameSession.id == session_id,
        GameSession.user_id == current_user.id
    ).first()
    
    if not game_session:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Game session not found"
        )
    
    if game_session.status not in [GameSessionStatus.IN_PROGRESS.value, "in_progress"]:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Game session is not in progress"
        )
    
    # Get the word
    word = db.query(Word).filter(Word.id == skip_data.word_id).first()
    if not word:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Word not found"
        )
    
    # Get the correct answer based on game mode
    if game_session.game_mode in ["definition-to-word", "spelling"]:
        correct_answer = word.word
    else:
        correct_answer = word.definition
    
    # Count existing attempts for this word in this session
    existing_attempts = db.query(WordAttempt).filter(
        WordAttempt.game_session_id == session_id,
        WordAttempt.word_id == skip_data.word_id
    ).count()
    
    attempt_number = existing_attempts + 1
    
    # Create word attempt record with skipped status
    word_attempt = WordAttempt(
        game_session_id=session_id,
        word_id=skip_data.word_id,
        user_answer="",  # Empty answer for skipped
        correctness=CorrectnessLevel.SKIPPED.value,
        attempt_number=attempt_number
    )
    db.add(word_attempt)
    
    # Update progress - increment incorrect_count for skipped words
    progress = db.query(Progress).filter(
        Progress.user_id == current_user.id,
        Progress.word_id == skip_data.word_id
    ).first()
    
    if not progress:
        progress = Progress(user_id=current_user.id, word_id=skip_data.word_id)
        db.add(progress)
    
    progress.incorrect_count += 1
    progress.last_practiced = datetime.utcnow()
    total = progress.correct_count + progress.partially_correct_count + progress.incorrect_count
    progress.accuracy = calculate_accuracy(progress.correct_count, total)
    progress.mastery_level = calculate_mastery_score(
        progress.correct_count,
        progress.partially_correct_count,
        progress.incorrect_count,
        progress.last_practiced
    ) * 100  # Convert to percentage
    
    # Update game session stats
    game_session.total_questions += 1
    # No score for skipped words
    
    db.commit()
    
    return SkipWordResponse(
        message="Word skipped",
        correct_answer=correct_answer,
        word_id=skip_data.word_id,
        attempt_number=attempt_number
    )


# Hints endpoint
@router.get("/game-sessions/{session_id}/hint/{word_id}", response_model=HintResponse)
def get_hint(
    session_id: int,
    word_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """Get a hint for a word - reveals letters progressively (max 50% of word)."""
    # Get game session
    game_session = db.query(GameSession).filter(
        GameSession.id == session_id,
        GameSession.user_id == current_user.id
    ).first()
    
    if not game_session:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Game session not found"
        )
    
    if game_session.status not in [GameSessionStatus.IN_PROGRESS.value, "in_progress"]:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Game session is not in progress"
        )
    
    # Get the word
    word = db.query(Word).filter(Word.id == word_id).first()
    if not word:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Word not found"
        )
    
    # Get the answer to hint based on game mode
    if game_session.game_mode in ["definition-to-word", "spelling"]:
        answer_text = word.word
    else:
        answer_text = word.definition
    
    word_length = len(answer_text)
    max_hints = word_length // 2  # Max 50% of word length
    
    # Track hint count in session using word attempts with a special marker
    # We use user_answer starting with "__HINT__" to track hint requests
    hint_attempts = db.query(WordAttempt).filter(
        WordAttempt.game_session_id == session_id,
        WordAttempt.word_id == word_id,
        WordAttempt.user_answer.like("__HINT__%")
    ).count()
    
    current_hint_count = hint_attempts + 1  # This request is the next hint
    
    if hint_attempts >= max_hints:
        # Already at max hints, return current state without adding more
        current_hint_count = max_hints
    else:
        # Record this hint request
        hint_record = WordAttempt(
            game_session_id=session_id,
            word_id=word_id,
            user_answer=f"__HINT__{current_hint_count}",
            correctness=CorrectnessLevel.INCORRECT.value,  # Hints don't count as correct
            attempt_number=0  # Special attempt number for hints
        )
        db.add(hint_record)
        db.commit()
    
    # Build revealed letters list
    # First letter is always shown, then reveal additional letters based on hint count
    revealed_letters = []
    
    # Always include first letter
    if word_length > 0:
        revealed_letters.append(f"1:{answer_text[0]}")
    
    # Reveal additional letters (spread evenly through the word)
    if current_hint_count > 0 and word_length > 1:
        # Calculate positions to reveal (excluding first letter which is always shown)
        positions_to_reveal = min(current_hint_count, max_hints)
        
        # Spread reveals evenly through remaining positions
        remaining_positions = list(range(1, word_length))
        step = max(1, len(remaining_positions) // (max_hints if max_hints > 0 else 1))
        
        for i in range(positions_to_reveal):
            if i < len(remaining_positions):
                pos = remaining_positions[min(i * step, len(remaining_positions) - 1)]
                revealed_letters.append(f"{pos + 1}:{answer_text[pos]}")
    
    return HintResponse(
        word_id=word_id,
        first_letter=answer_text[0] if word_length > 0 else "",
        word_length=word_length,
        revealed_letters=revealed_letters,
        hint_count=current_hint_count,
        max_hints=max(max_hints, 1)  # At least 1 hint allowed
    )


# ============== NEW ENDPOINTS ==============

# List game sessions with optional status filter
@router.get("/game-sessions", response_model=GameSessionsListResponse)
def list_game_sessions(
    status: Optional[str] = Query(default=None, description="Filter by status: in_progress, paused, completed, abandoned"),
    vocabulary_id: Optional[int] = Query(default=None, description="Filter by vocabulary ID"),
    limit: int = Query(default=20, ge=1, le=100),
    offset: int = Query(default=0, ge=0),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """List game sessions with optional filters (supports getting paused sessions)."""
    query = db.query(GameSession).filter(GameSession.user_id == current_user.id)
    
    if status:
        query = query.filter(GameSession.status == status)
    
    if vocabulary_id:
        query = query.filter(GameSession.vocabulary_id == vocabulary_id)
    
    total = query.count()
    sessions = query.order_by(GameSession.started_at.desc()).offset(offset).limit(limit).all()
    
    return GameSessionsListResponse(
        sessions=[GameSessionResponse.from_orm(s) for s in sessions],
        total=total
    )


# End game session (FR-006-03)
@router.put("/game-sessions/{session_id}/end", response_model=GameSessionResponse)
def end_game_session(
    session_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """End a game session properly (mark as completed)."""
    game_session = db.query(GameSession).filter(
        GameSession.id == session_id,
        GameSession.user_id == current_user.id
    ).first()
    
    if not game_session:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Game session not found"
        )
    
    if game_session.status in [GameSessionStatus.COMPLETED.value, GameSessionStatus.ABANDONED.value]:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Game session is already {game_session.status}"
        )
    
    game_session.status = GameSessionStatus.COMPLETED.value
    game_session.is_completed = True
    game_session.ended_at = datetime.utcnow()
    db.commit()
    db.refresh(game_session)
    
    return GameSessionResponse.from_orm(game_session)


# Abandon game session
@router.put("/game-sessions/{session_id}/abandon", response_model=GameSessionResponse)
def abandon_game_session(
    session_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """Abandon a game session."""
    game_session = db.query(GameSession).filter(
        GameSession.id == session_id,
        GameSession.user_id == current_user.id
    ).first()
    
    if not game_session:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Game session not found"
        )
    
    if game_session.status in [GameSessionStatus.COMPLETED.value, GameSessionStatus.ABANDONED.value]:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Game session is already {game_session.status}"
        )
    
    game_session.status = GameSessionStatus.ABANDONED.value
    game_session.is_completed = True
    game_session.ended_at = datetime.utcnow()
    db.commit()
    db.refresh(game_session)
    
    return GameSessionResponse.from_orm(game_session)


# Abandon stale sessions (FR-006-04) - sessions older than 24 hours
@router.post("/game-sessions/abandon-stale", response_model=StaleSessionsResponse)
def abandon_stale_sessions(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """Abandon all in_progress or paused sessions older than 24 hours."""
    cutoff_time = datetime.utcnow() - timedelta(hours=24)
    
    # Find stale sessions for this user
    stale_sessions = db.query(GameSession).filter(
        GameSession.user_id == current_user.id,
        GameSession.status.in_([GameSessionStatus.IN_PROGRESS.value, GameSessionStatus.PAUSED.value]),
        GameSession.started_at < cutoff_time
    ).all()
    
    abandoned_ids = []
    for session in stale_sessions:
        session.status = GameSessionStatus.ABANDONED.value
        session.is_completed = True
        session.ended_at = datetime.utcnow()
        abandoned_ids.append(session.id)
    
    db.commit()
    
    return StaleSessionsResponse(
        abandoned_count=len(abandoned_ids),
        abandoned_session_ids=abandoned_ids
    )


# Word progress endpoint (FR-009-01)
@router.get("/words/{word_id}/progress", response_model=WordProgressResponse)
def get_word_progress_details(
    word_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """Get individual word progress with mastery score and attempt breakdown."""
    # Get the word
    word = db.query(Word).filter(Word.id == word_id).first()
    
    if not word:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Word not found"
        )
    
    # Verify user owns the vocabulary
    vocabulary = db.query(Vocabulary).filter(
        Vocabulary.id == word.vocabulary_id,
        Vocabulary.user_id == current_user.id
    ).first()
    
    if not vocabulary:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="You don't have permission to view this word"
        )
    
    # Get progress record
    progress = db.query(Progress).filter(
        Progress.user_id == current_user.id,
        Progress.word_id == word_id
    ).first()
    
    # Count skipped attempts from WordAttempt table
    skipped_count = db.query(WordAttempt).filter(
        WordAttempt.word_id == word_id,
        WordAttempt.correctness == CorrectnessLevel.SKIPPED.value
    ).join(GameSession).filter(
        GameSession.user_id == current_user.id
    ).count()
    
    if progress:
        mastery_score = calculate_mastery_score(
            progress.correct_count,
            progress.partially_correct_count,
            progress.incorrect_count,
            progress.last_practiced
        )
        return WordProgressResponse(
            word_id=word.id,
            word=word.word,
            definition=word.definition,
            current_mastery_score=round(mastery_score, 4),
            last_practiced=progress.last_practiced,
            total_attempts=progress.correct_count + progress.partially_correct_count + progress.incorrect_count,
            correct_count=progress.correct_count,
            partially_correct_count=progress.partially_correct_count,
            incorrect_count=progress.incorrect_count,
            skipped_count=skipped_count
        )
    else:
        return WordProgressResponse(
            word_id=word.id,
            word=word.word,
            definition=word.definition,
            current_mastery_score=0.0,
            last_practiced=None,
            total_attempts=0,
            correct_count=0,
            partially_correct_count=0,
            incorrect_count=0,
            skipped_count=skipped_count
        )


# Vocabulary overview endpoint (FR-009-02)
@router.get("/vocabularies/{vocab_id}/overview", response_model=VocabularyOverviewResponse)
def get_vocabulary_overview(
    vocab_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """Get vocabulary overview with mastery percentage and word counts."""
    vocabulary = db.query(Vocabulary).filter(
        Vocabulary.id == vocab_id,
        Vocabulary.user_id == current_user.id
    ).first()
    
    if not vocabulary:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Vocabulary not found"
        )
    
    # Get all active words
    words = db.query(Word).filter(
        Word.vocabulary_id == vocab_id,
        Word.is_active == True
    ).all()
    
    total_words = len(words)
    if total_words == 0:
        return VocabularyOverviewResponse(
            vocabulary_id=vocab_id,
            vocabulary_name=vocabulary.name,
            total_words=0,
            overall_mastery_percentage=0.0,
            mastered_words_count=0,
            needs_practice_count=0,
            last_played_date=None
        )
    
    mastered_count = 0
    needs_practice_count = 0
    total_mastery = 0.0
    last_practiced_overall = None
    
    for word in words:
        progress = db.query(Progress).filter(
            Progress.user_id == current_user.id,
            Progress.word_id == word.id
        ).first()
        
        if progress:
            mastery = calculate_mastery_score(
                progress.correct_count,
                progress.partially_correct_count,
                progress.incorrect_count,
                progress.last_practiced
            )
            total_mastery += mastery
            
            if mastery >= 0.8:
                mastered_count += 1
            elif mastery < 0.5:
                needs_practice_count += 1
            
            if progress.last_practiced:
                if last_practiced_overall is None or progress.last_practiced > last_practiced_overall:
                    last_practiced_overall = progress.last_practiced
        else:
            # No progress means mastery is 0, needs practice
            needs_practice_count += 1
    
    overall_mastery = (total_mastery / total_words) * 100
    
    # Also check last game session for this vocabulary
    last_session = db.query(GameSession).filter(
        GameSession.user_id == current_user.id,
        GameSession.vocabulary_id == vocab_id
    ).order_by(GameSession.started_at.desc()).first()
    
    last_played = last_practiced_overall
    if last_session and (last_played is None or last_session.started_at > last_played):
        last_played = last_session.started_at
    
    return VocabularyOverviewResponse(
        vocabulary_id=vocab_id,
        vocabulary_name=vocabulary.name,
        total_words=total_words,
        overall_mastery_percentage=round(overall_mastery, 2),
        mastered_words_count=mastered_count,
        needs_practice_count=needs_practice_count,
        last_played_date=last_played
    )


# Mastery history endpoint (FR-009-03)
@router.get("/vocabularies/{vocab_id}/mastery-history", response_model=MasteryHistoryResponse)
def get_mastery_history(
    vocab_id: int,
    days: int = Query(default=30, ge=1, le=365, description="Number of days of history to return"),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """Get mastery score trends over time (daily averages from word attempts)."""
    vocabulary = db.query(Vocabulary).filter(
        Vocabulary.id == vocab_id,
        Vocabulary.user_id == current_user.id
    ).first()
    
    if not vocabulary:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Vocabulary not found"
        )
    
    # Get word IDs for this vocabulary
    word_ids = [w.id for w in vocabulary.words if w.is_active]
    
    if not word_ids:
        return MasteryHistoryResponse(
            vocabulary_id=vocab_id,
            vocabulary_name=vocabulary.name,
            history=[],
            total_days=0
        )
    
    # Calculate date range
    end_date = datetime.utcnow().date()
    start_date = end_date - timedelta(days=days - 1)
    
    # Get all attempts for this vocabulary's words within the date range
    attempts = db.query(WordAttempt).filter(
        WordAttempt.word_id.in_(word_ids),
        WordAttempt.timestamp >= datetime.combine(start_date, datetime.min.time()),
        WordAttempt.timestamp <= datetime.combine(end_date, datetime.max.time()),
        WordAttempt.attempt_number > 0  # Exclude hint attempts
    ).join(GameSession).filter(
        GameSession.user_id == current_user.id
    ).all()
    
    # Group attempts by date and calculate daily stats
    daily_data = {}
    for attempt in attempts:
        date_key = attempt.timestamp.date().isoformat()
        
        if date_key not in daily_data:
            daily_data[date_key] = {
                'correct': 0,
                'partial': 0,
                'incorrect': 0,
                'words': set()
            }
        
        daily_data[date_key]['words'].add(attempt.word_id)
        
        if attempt.correctness == CorrectnessLevel.CORRECT.value:
            daily_data[date_key]['correct'] += 1
        elif attempt.correctness == CorrectnessLevel.PARTIALLY_CORRECT.value:
            daily_data[date_key]['partial'] += 1
        else:
            daily_data[date_key]['incorrect'] += 1
    
    # Build history list with daily mastery averages
    history = []
    for date_str, data in sorted(daily_data.items()):
        total = data['correct'] + data['partial'] + data['incorrect']
        if total > 0:
            # Calculate mastery as weighted score (correct=1, partial=0.5, incorrect=0)
            mastery = (data['correct'] + data['partial'] * 0.5) / total
        else:
            mastery = 0.0
        
        history.append(DailyMasteryData(
            date=date_str,
            average_mastery=round(mastery, 4),
            words_practiced=len(data['words'])
        ))
    
    return MasteryHistoryResponse(
        vocabulary_id=vocab_id,
        vocabulary_name=vocabulary.name,
        history=history,
        total_days=len(history)
    )
