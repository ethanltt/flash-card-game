.PHONY: help install dev backend frontend clean

help:
	@echo "Flash Card Game - Available Commands"
	@echo "===================================="
	@echo "make install    - Install dependencies for both frontend and backend"
	@echo "make dev        - Run both backend and frontend concurrently"
	@echo "make backend    - Run backend only"
	@echo "make frontend   - Run frontend only"
	@echo "make clean      - Clean up node_modules and Python cache"

install:
	@echo "Installing backend dependencies..."
	cd backend && uv sync
	@echo "Installing frontend dependencies..."
	cd frontend && npm install
	@echo "✓ All dependencies installed"

dev:
	@echo "Starting backend and frontend..."
	npm run dev

backend:
	@echo "Starting backend server..."
	cd backend && uv run uvicorn app.main:app --reload --port 5000

frontend:
	@echo "Starting frontend server..."
	cd frontend && npm run dev

clean:
	@echo "Cleaning up..."
	rm -rf frontend/node_modules
	rm -rf frontend/.next
	find backend -type d -name __pycache__ -exec rm -rf {} + 2>/dev/null || true
	find backend -type f -name "*.pyc" -delete 2>/dev/null || true
	@echo "✓ Cleanup complete"
