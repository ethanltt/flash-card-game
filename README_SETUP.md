# Flash Card Game

A full-stack vocabulary learning game built with Next.js and Python.

## Project Structure

```
.
├── frontend/          # Next.js + TypeScript + Tailwind frontend
│   ├── src/
│   │   ├── app/      # Next.js app router pages
│   │   ├── components/
│   │   ├── lib/      # Utilities and API client
│   │   └── types/    # TypeScript type definitions
│   └── package.json
├── backend/          # Python FastAPI backend
│   ├── app/
│   │   ├── main.py
│   │   ├── database.py
│   │   ├── schemas.py
│   │   ├── routes.py
│   │   ├── utils.py
│   │   └── config.py
│   └── pyproject.toml
└── readme.md         # Project requirements
```

## Quick Start

### Prerequisites
- Node.js 18+ (for frontend)
- Python 3.9+ (for backend)
- [uv](https://docs.astral.sh/uv/getting-started/installation/) (for Python package management)

### Frontend Setup

```bash
cd frontend
npm install
npm run dev
```

Frontend runs at `http://localhost:3000`

### Backend Setup

```bash
cd backend
# Install dependencies with uv
uv sync

# Or with dev dependencies:
uv sync --all-extras

# Run the server
uv run uvicorn app.main:app --reload --port 5000
```

Backend API runs at `http://localhost:5000`
API documentation available at `http://localhost:5000/docs`

## Current Status

This is a skeleton project with:
- ✅ Frontend folder structure with Next.js, TypeScript, Tailwind CSS
- ✅ Placeholder pages for all main features (Login, Register, Dashboard, Game, Import)
- ✅ Backend folder structure with FastAPI
- ✅ "Hello World" endpoint on backend
- ⏳ Features not yet implemented (detailed in requirements.md)

## Next Steps

1. Set up database models and ORM
2. Implement authentication system
3. Build Google Sheets integration
4. Implement game logic for each mode
5. Add progress tracking and recommendation engine
6. Create reusable components for cards, forms, etc.
