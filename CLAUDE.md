# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

A full-stack vocabulary learning flashcard game with Next.js frontend and Python FastAPI backend.

## Development Commands

### Run Both Services (from root)
```bash
npm run dev          # Starts frontend (localhost:3000) + backend (localhost:5000)
```

### Frontend Only
```bash
cd frontend
npm run dev          # Dev server at localhost:3000
npm run build        # Production build
npm run lint         # ESLint
npm run type-check   # TypeScript type checking
```

### Backend Only
```bash
cd backend
uv sync              # Install dependencies
uv sync --all-extras # Install with dev dependencies
uv run uvicorn app.main:app --reload --port 5000
```

### Backend Testing & Linting
```bash
cd backend
uv run pytest                    # Run tests
uv run pytest tests/test_x.py    # Single test file
uv run black app/                # Format code
uv run flake8 app/               # Lint
uv run mypy app/                 # Type check
```

## Architecture

### Monorepo Structure
- `frontend/` - Next.js 14 with App Router, TypeScript, Tailwind CSS
- `backend/` - FastAPI with SQLAlchemy ORM

### Frontend Key Paths
- `frontend/src/app/` - Next.js App Router pages
- `frontend/src/components/` - Reusable React components
- `frontend/src/lib/api.ts` - API client with typed methods for all backend endpoints
- `frontend/src/types/index.ts` - TypeScript type definitions shared across the app

### Backend Key Paths
- `backend/app/main.py` - FastAPI app setup, CORS, startup events
- `backend/app/routes.py` - All API route handlers
- `backend/app/database.py` - SQLAlchemy models and database connection
- `backend/app/schemas.py` - Pydantic request/response models

### API Communication
Frontend uses the `api` client from `@/lib/api.ts`:
```typescript
import { api } from '@/lib/api'
const data = await api.getVocabularies()
```

The API client automatically:
- Adds JWT auth token from localStorage
- Points to `NEXT_PUBLIC_API_URL` or `http://localhost:5000`

### Main Data Flow
1. User imports vocabulary from Google Sheets → `/vocabularies/import-google-sheet`
2. User starts game session → `/game-sessions` with vocabulary_id and game_mode
3. Game presents words → `/game-sessions/{id}/words`
4. User submits answers → `/game-sessions/{id}/submit-answer`
5. Progress tracked → mastery levels updated per word

### Database
Uses SQLite locally (or PostgreSQL in production). Tables auto-created on backend startup. Initial user "ethan" with password "12345" is created on first run.
