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

## Frontend Debugging with Playwright

Use the Playwright Docker container to debug frontend issues with a headless browser. This captures console errors, page content, and can simulate user interactions.

### Basic Usage
```bash
docker run --rm --network host -w /work mcr.microsoft.com/playwright:v1.57.0-jammy sh -c '
npm init -y >/dev/null 2>&1
npm install playwright >/dev/null 2>&1

cat > test.js << "SCRIPT"
const { chromium } = require("playwright");

(async () => {
  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage();

  // Capture console messages and errors
  page.on("console", msg => console.log("CONSOLE [" + msg.type() + "]:", msg.text()));
  page.on("pageerror", err => console.log("PAGE ERROR:", err.message));

  try {
    // Navigate to a page
    await page.goto("http://localhost:3000/your-page", { timeout: 30000 });
    await page.waitForTimeout(3000);

    // Get page content
    const bodyText = await page.locator("body").innerText();
    console.log("Content:", bodyText.substring(0, 2000));

  } catch (err) {
    console.log("ERROR:", err.message);
  }

  await browser.close();
})();
SCRIPT

node test.js
'
```

### With Authentication
```bash
docker run --rm --network host -w /work mcr.microsoft.com/playwright:v1.57.0-jammy sh -c '
npm init -y >/dev/null 2>&1
npm install playwright >/dev/null 2>&1

cat > test.js << "SCRIPT"
const { chromium } = require("playwright");

(async () => {
  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage();

  page.on("console", msg => console.log("CONSOLE [" + msg.type() + "]:", msg.text()));
  page.on("pageerror", err => console.log("PAGE ERROR:", err.message));

  try {
    // Login first
    await page.goto("http://localhost:3000/auth/login", { timeout: 30000 });
    await page.waitForTimeout(2000);
    await page.fill("input[type=\"text\"]", "ethan");
    await page.fill("input[type=\"password\"]", "12345");
    await page.click("button[type=\"submit\"]");
    await page.waitForTimeout(3000);

    // Now navigate to authenticated page
    await page.goto("http://localhost:3000/vocabularies/1", { timeout: 30000 });
    await page.waitForTimeout(3000);

    const bodyText = await page.locator("body").innerText();
    console.log("Content:", bodyText.substring(0, 2000));

  } catch (err) {
    console.log("ERROR:", err.message);
  }

  await browser.close();
})();
SCRIPT

node test.js
'
```

### What This Helps Debug
- Console errors and warnings
- JavaScript runtime errors
- Page content rendering issues
- Authentication flow problems
- API call failures (visible in console)
