# Flash Card Game - Requirements

## Project Overview
A full-stack web application built with Next.js (frontend) and Python (backend) that gamifies vocabulary learning through interactive flashcards with multiple game modes, progress tracking, and AI-powered practice recommendations.

---

## Functional Requirements

### 1. Data Integration
- **Google Sheets Integration**
  - Accept word lists with definitions from Google Sheets
  - Support bulk import of vocabulary sets
  - Auto-sync functionality to pull updates from sheets
  - Validate data format and handle errors gracefully

### 2. User Authentication & Management
- User registration and login
- User profile management
- Secure session management

### 3. Word & Definition Management
- Store words and definitions in database
- Organize words into practice sets/collections
- Support multiple language pairs or custom vocabulary sets

### 4. Game Modes

#### Mode 1A: Definition-to-Word Guessing
- Display a definition to the user
- User attempts to guess the corresponding word
- Card click reveals the word
- User indicates if they got it correct or incorrect
- Track correct/incorrect attempts

#### Mode 1B: Word-to-Definition Guessing
- Display a word to the user
- User attempts to guess the corresponding definition
- Card click reveals the definition
- User indicates if they got it correct or incorrect
- Track correct/incorrect attempts

#### Mode 2: Spelling Practice
- Display definition and first two letters of the word
- User must type the complete word with correct spelling
- Validate spelling accuracy (case-insensitive)
- Award points only for correctly spelled words
- Provide feedback on spelling errors

### 5. Progress Tracking
- Record user performance on each word (correct/incorrect attempts)
- Track accuracy rate per word
- Store session history and timestamps
- Calculate mastery level for each word/set
- Maintain overall learning statistics

### 6. Recommendation Engine
- Analyze prior performance data
- Recommend practice sets based on:
  - Words with low accuracy rates
  - Recently studied words (spaced repetition)
  - Weak areas identified from past sessions
- Personalize recommendations per user

### 7. Scoring & Gamification
- Award points for correct answers
- Bonus points for consecutive correct answers (streaks)
- Different point values for different game modes (spelling worth more)
- Leaderboard/progress visualization
- Achievement badges or milestones

### 8. User Interface
- Responsive design (mobile, tablet, desktop)
- Smooth card animations/transitions
- Clear feedback on user actions
- Progress indicator during game sessions
- Settings/preferences page

---

## Technical Requirements

### Frontend (Next.js)
- Built with Next.js (React framework)
- TypeScript for type safety
- Tailwind CSS for styling
- Responsive UI/UX
- State management for game logic
- API integration with backend

### Backend (Python)
- RESTful API or GraphQL
- Authentication & authorization
- Google Sheets API integration
- Database models for users, words, performance data
- Recommendation algorithm
- Data validation

### Database
- Store: Users, vocabularies, words, definitions, user performance
- Track: Game sessions, scores, timestamps

### Security
- Secure authentication (JWT or similar)
- Protected API endpoints
- Input validation and sanitization
- Secure Google Sheets API credential handling

---

## Non-Functional Requirements

### Performance
- Fast card reveal animations
- Quick recommendation calculation
- Minimal latency for API calls

### Scalability
- Support multiple concurrent users
- Efficient database queries

### Reliability
- Error handling and recovery
- Data persistence

### Usability
- Intuitive game interface
- Clear instructions
- Accessible design (WCAG compliance)

---

## User Stories

1. **User Registration**: As a student, I want to create an account to save my progress
2. **Import Vocabulary**: As a student, I want to import words from a Google Sheet so I can practice custom vocabulary
3. **Play Definition Mode**: As a student, I want to guess words from definitions to improve my vocabulary
4. **Play Word Mode**: As a student, I want to guess definitions from words to reinforce my understanding
5. **Play Spelling Mode**: As a student, I want to practice spelling to improve my written accuracy
6. **Track Progress**: As a student, I want to see my learning progress and statistics
7. **Get Recommendations**: As a student, I want the system to recommend sets I need to practice based on my weak areas
8. **View Achievements**: As a student, I want to earn badges and see my improvement over time

---

## Success Metrics

- User can import and play with custom word sets within 5 minutes
- Recommendation algorithm improves accuracy with each session
- Game modes are responsive and engaging
- User progress is accurately tracked and displayed

---

## Full Stack Architecture Prompt

**Use this prompt to bootstrap a new full-stack application with Next.js, TypeScript, Tailwind CSS, Python, FastAPI, and uv.**

### Prompt Template:

```
Create a functional skeleton app for [APP_NAME] with the following architecture:

FRONTEND:
- Next.js 14 with App Router
- TypeScript with strict mode
- Tailwind CSS for styling
- Axios API client
- Type definitions for data models
- Folder structure: src/app, src/components, src/lib, src/types

BACKEND:
- Python 3.9+ with FastAPI
- CORS configured for localhost:3000
- uv for package management (pyproject.toml format)
- Folder structure: app/main.py, app/config.py, app/database.py, app/schemas.py, app/routes.py, app/utils.py, tests/

ROOT CONFIGURATION:
- Monorepo structure with frontend/ and backend/ folders
- Root package.json for workspace management
- Comprehensive documentation: README.md, GETTING_STARTED.md, ARCHITECTURE.md, PROJECT_STATUS.md, PROJECT_TREE.md
- .gitignore for both frontend and backend
- Environment templates: frontend/.env.example, backend/.env.example

REQUIREMENTS:
- Do NOT implement features, only create the skeleton structure
- Include placeholder pages for all major routes
- Create an API client ready for backend communication
- Include a "Hello World" endpoint on the backend
- All configuration files should be production-ready
- Follow industry best practices for full-stack development

DELIVERABLES:
1. Complete folder structure following best practices
2. All configuration files (tsconfig, tailwind, next.config, pyproject.toml)
3. Frontend pages with UI templates (no functionality)
4. Backend endpoints (hello world only)
5. API communication layer ready to use
6. Type definitions and constants
7. Comprehensive setup and development guides
```

### How to Use:

1. Replace `[APP_NAME]` with your application name
2. Customize any frontend/backend requirements as needed
3. Adjust port numbers if desired (frontend: 3000, backend: 5000)
4. Add any specific libraries or frameworks to the requirements section
5. Include any special configuration needs (database, auth, external APIs, etc.)

### Example Usage:

```
Create a functional skeleton app for "Video Game Library" with the following architecture:

FRONTEND:
- Next.js 14 with App Router
- TypeScript with strict mode
- Tailwind CSS for styling
- Axios API client
- Type definitions for Game, User, Review data models
- Folder structure: src/app, src/components, src/lib, src/types

BACKEND:
- Python 3.9+ with FastAPI
- CORS configured for localhost:3000
- uv for package management (pyproject.toml format)
- Database models for users, games, reviews
- Folder structure: app/main.py, app/config.py, app/database.py, app/schemas.py, app/routes.py, app/utils.py, tests/

ROOT CONFIGURATION:
- Monorepo structure with frontend/ and backend/ folders
- Root package.json for workspace management
- Comprehensive documentation
- .gitignore for both frontend and backend
- Environment templates

REQUIREMENTS:
- Do NOT implement features, only create the skeleton structure
- Include placeholder pages: /, /auth/login, /auth/register, /games, /profile
- Create an API client ready for backend communication
- Include a "Hello World" endpoint on the backend
- All configuration files should be production-ready

DELIVERABLES:
1. Complete folder structure
2. All configuration files
3. Frontend pages with UI templates
4. Backend endpoints (hello world only)
5. API communication layer
6. Type definitions for Game, User, Review
7. Setup guides
```

### Key Features of This Stack:

- **Frontend**: Modern React with Next.js, fully typed with TypeScript, styled with Tailwind CSS
- **Backend**: Fast async API with FastAPI, type-safe with Pydantic
- **Package Management**: uv for Python (faster than pip), npm for JavaScript
- **Structure**: Monorepo setup ready for scaling
- **Documentation**: Comprehensive guides for setup and development
- **Production Ready**: Best practices throughout (CORS, environment variables, error handling scaffolding)

---

## Backend Dependencies

### Required Dependencies

The backend uses the following key dependencies via `uv` package manager:

**Core Framework:**
- `fastapi>=0.104.1` - Web framework for API
- `uvicorn[standard]>=0.24.0` - ASGI server
- `pydantic>=2.9.0` - Data validation and settings management
- `sqlalchemy>=2.0.23` - Database ORM

**Authentication:**
- `PyJWT>=2.9.0` - JWT token handling
- `passlib[bcrypt]>=1.7.4` - Password hashing

**Database:**
- `psycopg2-binary>=2.9.10` - PostgreSQL adapter

**Google Integration:**
- `google-auth-oauthlib>=1.1.0` - OAuth authentication
- `google-auth-httplib2>=0.2.0` - HTTP client for Google APIs
- `google-api-python-client>=2.107.0` - Google Sheets API client

**Utilities:**
- `python-dotenv>=1.0.0` - Environment variable management
- `python-multipart>=0.0.6` - Multipart form parsing

**Development:**
- `pytest>=7.4.3` - Testing framework
- `pytest-cov>=4.1.0` - Coverage reporting
- `black>=23.12.0` - Code formatting
- `flake8>=6.1.0` - Linting
- `mypy>=1.7.1` - Type checking

**Installation:**
```bash
cd backend
uv sync
```

All 48 packages with proper prebuilt wheels are automatically resolved and installed.

