# FastAPI Backend

## Setup

This project uses `uv` for fast Python package management. [Install uv](https://docs.astral.sh/uv/getting-started/installation/)

```bash
cd backend

# Install dependencies
uv sync

# Or install with dev dependencies
uv sync --all-extras
```

## Running

```bash
# Run the development server
uv run uvicorn app.main:app --reload --port 5000
```

## API Documentation

Once running, visit http://localhost:5000/docs for interactive API documentation.
