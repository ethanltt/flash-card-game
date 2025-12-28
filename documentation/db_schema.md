# Database Schema Documentation

## Overview

The Flash Card Game application uses a relational database with five main entities: Users, Vocabularies, Words, Game Sessions, and Progress tracking. The schema is designed to support multiple users, each with their own vocabulary sets, game sessions, and progress tracking.

## Entity Relationship Diagram

```mermaid
erDiagram
    User ||--o{ Vocabulary : "owns"
    User ||--o{ GameSession : "plays"
    User ||--o{ Progress : "tracks"
    Vocabulary ||--o{ Word : "contains"
    Vocabulary ||--o{ GameSession : "used in"
    Word ||--o{ Progress : "tracked by"

    User {
        int id PK
        string username UK
        string password_hash
        string email UK
        datetime created_at
    }

    Vocabulary {
        int id PK
        string name
        text description
        int user_id FK
        datetime created_at
        datetime updated_at
    }

    Word {
        int id PK
        string word
        text definition
        int vocabulary_id FK
        datetime created_at
    }

    GameSession {
        int id PK
        int user_id FK
        int vocabulary_id FK
        string game_mode
        int score
        int total_questions
        int correct_answers
        datetime started_at
        datetime ended_at
        boolean is_completed
    }

    Progress {
        int id PK
        int user_id FK
        int word_id FK
        int correct_count
        int incorrect_count
        float accuracy
        datetime last_practiced
        float mastery_level
        datetime updated_at
    }
```

## Entities

### User
Represents a registered user in the system.

**Fields:**
- `id` (Integer, PK): Unique identifier
- `username` (String, Unique): User's login name
- `password_hash` (String): Hashed password for security
- `email` (String, Unique, Optional): User's email address
- `created_at` (DateTime): Account creation timestamp

**Relationships:**
- One-to-Many with `Vocabulary`: A user can create multiple vocabulary sets
- One-to-Many with `GameSession`: A user can play multiple game sessions
- One-to-Many with `Progress`: A user tracks progress for multiple words

### Vocabulary
Represents a collection of words/flashcards created by a user.

**Fields:**
- `id` (Integer, PK): Unique identifier
- `name` (String): Name of the vocabulary set
- `description` (Text, Optional): Description of the vocabulary set
- `user_id` (Integer, FK): Reference to the owning user
- `created_at` (DateTime): Creation timestamp
- `updated_at` (DateTime): Last update timestamp

**Relationships:**
- Many-to-One with `User`: Each vocabulary belongs to one user
- One-to-Many with `Word`: A vocabulary contains multiple words
- One-to-Many with `GameSession`: A vocabulary can be used in multiple game sessions

**Cascade Behavior:**
- Deleting a vocabulary will cascade delete all associated words

### Word
Represents an individual flashcard with a word and its definition.

**Fields:**
- `id` (Integer, PK): Unique identifier
- `word` (String): The vocabulary word or term
- `definition` (Text): The meaning or translation
- `vocabulary_id` (Integer, FK): Reference to the parent vocabulary
- `created_at` (DateTime): Creation timestamp

**Relationships:**
- Many-to-One with `Vocabulary`: Each word belongs to one vocabulary
- One-to-Many with `Progress`: A word can have progress tracked by multiple users (though typically one)

**Cascade Behavior:**
- Deleting a word will cascade delete all associated progress records

### GameSession
Represents a single game play session where a user practices a vocabulary set.

**Fields:**
- `id` (Integer, PK): Unique identifier
- `user_id` (Integer, FK): Reference to the user playing
- `vocabulary_id` (Integer, FK): Reference to the vocabulary being practiced
- `game_mode` (String): Type of game ("definition-to-word", "word-to-definition", "spelling")
- `score` (Integer): Total score achieved
- `total_questions` (Integer): Total number of questions in the session
- `correct_answers` (Integer): Number of correct answers
- `started_at` (DateTime): When the session started
- `ended_at` (DateTime, Optional): When the session ended
- `is_completed` (Boolean): Whether the session was completed

**Relationships:**
- Many-to-One with `User`: Each session belongs to one user
- Many-to-One with `Vocabulary`: Each session uses one vocabulary set

**Game Modes:**
1. **definition-to-word**: Show definition, user provides word
2. **word-to-definition**: Show word, user provides definition
3. **spelling**: Show definition/audio, user spells the word

### Progress
Tracks individual word mastery for each user-word combination.

**Fields:**
- `id` (Integer, PK): Unique identifier
- `user_id` (Integer, FK): Reference to the user
- `word_id` (Integer, FK): Reference to the word being tracked
- `correct_count` (Integer): Number of times answered correctly
- `incorrect_count` (Integer): Number of times answered incorrectly
- `accuracy` (Float): Calculated accuracy percentage (0.0 - 1.0)
- `last_practiced` (DateTime, Optional): Last time this word was practiced
- `mastery_level` (Float): Calculated mastery score (0.0 - 1.0)
- `updated_at` (DateTime): Last update timestamp

**Relationships:**
- Many-to-One with `User`: Each progress record belongs to one user
- Many-to-One with `Word`: Each progress record tracks one word

**Calculations:**
- `accuracy = correct_count / (correct_count + incorrect_count)`
- `mastery_level`: Based on accuracy, recency, and repetition

## Data Flow

### User Registration & Login
1. User creates account → `User` record created
2. Login → JWT token issued for authentication

### Vocabulary Creation
1. User creates vocabulary → `Vocabulary` record created
2. User adds words → `Word` records created with reference to vocabulary
3. Can import from Google Sheets → Batch create words

### Game Play
1. User starts game → `GameSession` record created
2. User answers questions → Progress updated in real-time
3. For each answer:
   - `Progress` record created/updated for user-word combination
   - Session statistics updated (score, correct_answers, total_questions)
4. Game ends → `GameSession.ended_at` and `is_completed` updated

### Progress Tracking
1. After each answer submission → Update or create `Progress` record
2. Calculate accuracy: `correct_count / (correct_count + incorrect_count)`
3. Update mastery level based on:
   - Accuracy
   - Spaced repetition timing
   - Total practice count

## Indexes

For performance optimization, the following fields are indexed:
- `User.username` (unique)
- `User.email` (unique)
- `User.id` (primary key)
- `Vocabulary.name`
- `Word.word`
- Primary keys on all tables

## Database Technology

- **ORM**: SQLAlchemy
- **Supported Databases**: SQLite (development), PostgreSQL (production recommended)
- **Migration Strategy**: SQLAlchemy's `Base.metadata.create_all()` for initial setup
