# Flash Card Game - Getting Started

## Overview

This is a monorepo containing a full-stack vocabulary learning application:
- **Frontend**: Next.js 14 with TypeScript and Tailwind CSS
- **Backend**: Python FastAPI with SQLAlchemy ORM

## Prerequisites

### For Docker Setup (Recommended)
- **Docker** 20.10+ 
- **Docker Compose** v2.0+

### For Local Development
- **Node.js** 18+ (for frontend)
- **npm** or **yarn** (for frontend)
- **Python** 3.9+ (for backend)
- **pip** or **poetry** (for backend dependencies)

---

## Quick Start with Docker Compose (Recommended)

The easiest way to run the entire application is using Docker Compose, which will start the database, backend, and frontend with a single command.

### 1. Start All Services

```bash
cd flash-card-game

# Start all services (database, backend, frontend)
docker-compose up -d
```

This will start:
- **PostgreSQL Database** on port 5432
- **Backend API** on http://localhost:5000
- **Frontend** on http://localhost:3000

### 2. View Logs

```bash
# View all logs
docker-compose logs -f

# View specific service logs
docker-compose logs -f backend
docker-compose logs -f frontend
```

### 3. Stop All Services

```bash
docker-compose down
```

### 4. Stop and Remove Data

```bash
# Stop and remove all data (including database)
docker-compose down -v
```

### Docker Environment Variables

Create a `.env` file in the project root to customize settings:

```env
# Database
DB_USER=flash_card_user
DB_PASSWORD=flash_card_password
DB_NAME=flash_card_db
DB_PORT=5432

# Backend
SECRET_KEY=your-secret-key-change-in-production
API_PORT=5000

# Frontend
NEXT_PUBLIC_API_URL=http://localhost:5000
FRONTEND_PORT=3000
NODE_ENV=development
```

### Docker Useful Commands

```bash
# Rebuild containers after code changes
docker-compose up -d --build

# Restart a specific service
docker-compose restart backend

# Access backend container shell
docker exec -it flash-card-backend bash

# Access database
docker exec -it flash-card-db psql -U flash_card_user -d flash_card_db

# Check container status
docker-compose ps
```

---

## Quick Start (Local Development)

### 1. Clone and Navigate

```bash
cd flash-card-game
```

### 2. Start the Backend

```bash
cd backend

# Install dependencies (creates virtual environment automatically)
uv sync

# Run the server
uv run uvicorn app.main:app --reload --port 5000
```

Backend will be available at: **http://localhost:5000**
- API Documentation: http://localhost:5000/docs
- Hello World endpoint: http://localhost:5000/

### 3. Start the Frontend

In a **new terminal**:

```bash
cd frontend

# Install dependencies
npm install

# Run development server
npm run dev
```

Frontend will be available at: **http://localhost:3000**

## Project Structure

```
flash-card-game/
├── frontend/                    # Next.js frontend
│   ├── src/
│   │   ├── app/               # Pages and layouts
│   │   ├── components/        # React components (to be built)
│   │   ├── lib/
│   │   │   ├── api.ts         # API client
│   │   │   └── constants.ts   # App constants
│   │   ├── types/             # TypeScript type definitions
│   │   └── styles/
│   ├── package.json
│   ├── tsconfig.json
│   ├── tailwind.config.js
│   └── next.config.js
│
├── backend/                     # Python FastAPI backend
│   ├── app/
│   │   ├── main.py            # FastAPI setup (Hello World endpoint)
│   │   ├── config.py          # Configuration
│   │   ├── database.py        # Database setup (TODO)
│   │   ├── schemas.py         # Pydantic models (TODO)
│   │   ├── routes.py          # API routes (TODO)
│   │   └── utils.py           # Utilities (TODO)
│   ├── tests/                 # Tests (TODO)
│   ├── pyproject.toml
│   ├── requirements.txt
│   └── .env.example
│
├── readme.md                    # Project requirements
├── ARCHITECTURE.md              # Architecture documentation
├── README_SETUP.md              # This file
├── package.json                 # Root workspace package.json
└── .gitignore
```

## Pages Available

### Frontend Routes

| Route | Status | Description |
|-------|--------|-------------|
| `/` | ✅ | Home page with intro |
| `/auth/login` | ✅ | Login form (UI only) |
| `/auth/register` | ✅ | Registration form (UI only) |
| `/dashboard` | ✅ | User dashboard (placeholder) |
| `/game` | ✅ | Game mode selector |
| `/import` | ✅ | Google Sheets import (UI only) |

### Backend Routes

| Endpoint | Method | Status | Description |
|----------|--------|--------|-------------|
| `/` | GET | ✅ | Hello World test endpoint |
| `/health` | GET | ✅ | Health check |

## Development

### Common Tasks

**Run both frontend and backend together:**
```bash
npm run dev
# This uses concurrently to run both servers
# (requires npm install at root level)
```

**Type check frontend:**
```bash
cd frontend
npm run type-check
```

**Build frontend:**
```bash
cd frontend
npm run build
```

**Format backend code:**
```bash
cd backend
uv run black app/
```

**Lint backend code:**
```bash
cd backend
uv run flake8 app/
```

## Environment Variables

### Frontend (.env.local)
```
NEXT_PUBLIC_API_URL=http://localhost:5000
```

### Backend (.env)
```
DATABASE_URL=sqlite:///./flash_card.db
SECRET_KEY=your-secret-key-here
API_PORT=5000
API_HOST=0.0.0.0
```

## API Communication Example

### Frontend (TypeScript/React)
```typescript
import { api } from '@/lib/api'

// Call backend endpoint
const data = await api.get('/health')
console.log(data) // { status: "healthy" }
```

### Backend (Python/FastAPI)
```python
from fastapi import FastAPI

app = FastAPI()

@app.get("/health")
async def health_check():
    return {"status": "healthy"}
```

## Next Steps

1. **Database Setup**: Configure PostgreSQL or SQLite in `backend/app/database.py`
2. **User Authentication**: Implement JWT-based auth in backend and integrate with frontend
3. **Implement Features**: Build features outlined in `readme.md`
4. **Component Development**: Create reusable React components for:
   - FlashCard display
   - Game UI
   - Progress tracking
   - etc.
5. **Testing**: Add unit and integration tests

## Troubleshooting

### Frontend won't start
```bash
cd frontend
rm -rf node_modules
npm install
npm run dev
```

### Backend import errors
```bash
cd backend
uv sync --all-extras
```

### Port already in use
- Frontend: Change port in `next.config.js` or use `npm run dev -- -p 3001`
- Backend: Use `uvicorn app.main:app --port 5001`

### CORS errors
Make sure backend CORS is configured to allow your frontend URL in `backend/app/main.py`

## Using `uv` for Python Development

`uv` is a fast Python package installer and resolver. [Learn more](https://docs.astral.sh/uv/)

### Common uv commands:

```bash
# Install dependencies
uv sync

# Install with dev dependencies
uv sync --all-extras

# Run a command in the virtual environment
uv run <command>

# Example: run tests
uv run pytest

# Example: format code
uv run black app/
```

## Technology Stack Details

| Technology | Version | Purpose |
|-----------|---------|---------|
| Next.js | 14.0 | Frontend framework |
| React | 18.2 | UI library |
| TypeScript | 5.3 | Type safety |
| Tailwind CSS | 3.3 | Styling |
| FastAPI | 0.104 | Backend framework |
| SQLAlchemy | 2.0 | ORM |
| Pydantic | 2.4 | Data validation |
| Axios | 1.6 | HTTP client |

## Resources

- [Next.js Documentation](https://nextjs.org/docs)
- [FastAPI Documentation](https://fastapi.tiangolo.com/)
- [Tailwind CSS Documentation](https://tailwindcss.com/docs)
- [SQLAlchemy Documentation](https://docs.sqlalchemy.org/)

## Support

For issues or questions, refer to:
- `readme.md` - Project requirements
- `ARCHITECTURE.md` - Architecture overview
- Individual README files in `frontend/` and `backend/`
