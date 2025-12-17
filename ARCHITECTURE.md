# Architecture Overview

## Frontend (Next.js + TypeScript + Tailwind)

### Directory Structure
```
frontend/src/
├── app/                    # Next.js App Router pages
│   ├── layout.tsx         # Root layout with metadata
│   ├── page.tsx           # Home page
│   ├── globals.css        # Global Tailwind styles
│   ├── auth/
│   │   ├── login/page.tsx
│   │   └── register/page.tsx
│   ├── dashboard/page.tsx  # User dashboard
│   ├── game/page.tsx       # Game mode selector and game container
│   └── import/page.tsx     # Google Sheets import
├── components/            # Reusable React components
│   ├── FlashCard.tsx
│   ├── GameCard.tsx
│   ├── ProgressBar.tsx
│   └── ...
├── lib/                   # Utility functions
│   ├── api.ts            # API client
│   └── constants.ts
└── types/                # TypeScript type definitions
    ├── game.ts
    ├── user.ts
    └── ...
```

### Key Pages (Placeholder)
- `/` - Home page with intro and auth buttons
- `/auth/login` - Login form
- `/auth/register` - Registration form
- `/dashboard` - User progress and recommendations
- `/game` - Game mode selector and game interface
- `/import` - Google Sheets import form

## Backend (Python FastAPI)

### Directory Structure
```
backend/
├── app/
│   ├── main.py           # FastAPI app setup, CORS, routes
│   ├── config.py         # Configuration and environment variables
│   ├── database.py       # Database connection and setup
│   ├── schemas.py        # Pydantic models for validation
│   ├── routes.py         # API route handlers (routers)
│   └── utils.py          # Utility functions
├── tests/                # Unit and integration tests
├── pyproject.toml        # Poetry dependencies
└── .env.example          # Environment variables template
```

### Current Endpoints
- `GET /` - Hello World test endpoint
- `GET /health` - Health check

### TODO Endpoints
- Authentication: login, register, refresh token
- Users: profile, settings
- Vocabularies: CRUD operations
- Words: CRUD operations  
- Game: start session, submit answer, end session
- Progress: get statistics
- Recommendations: get recommended sets

## Technology Stack

| Component | Technology |
|-----------|-----------|
| Frontend | Next.js 14, React 18, TypeScript 5, Tailwind CSS |
| Backend | Python 3.9+, FastAPI, SQLAlchemy, uv |
| Package Management | npm (frontend), uv (backend) |
| Database | PostgreSQL (recommended) or SQLite |
| Auth | JWT tokens |
| External | Google Sheets API |

## Development Workflow

1. **Frontend changes**: Edit files in `frontend/src/`, changes auto-reload at http://localhost:3000
2. **Backend changes**: Edit files in `backend/app/`, changes auto-reload at http://localhost:5000/docs
3. **Database changes**: Update schemas in `backend/app/schemas.py` and models
4. **API communication**: Use the client in `frontend/src/lib/api.ts` to call backend

## API Communication Pattern

```typescript
// Frontend
import { api } from '@/lib/api'

// Call backend
const data = await api.get('/endpoint')
```

```python
# Backend
from fastapi import APIRouter

router = APIRouter(prefix="/api")

@router.get("/endpoint")
async def get_data():
    return {"data": "response"}
```
