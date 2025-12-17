from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from sqlalchemy.orm import Session

from app.database import get_db, User, engine, Base
from app.utils import hash_password
from app.routes import router

# Create all tables
Base.metadata.create_all(bind=engine)

app = FastAPI(
    title="Flash Card Game API",
    description="API for Flash Card Game backend",
    version="0.1.0"
)

# Configure CORS
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:3000", "http://localhost:3001", "http://localhost:3002"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Include routers
app.include_router(router)


@app.on_event("startup")
def startup_event():
    """Create initial user on startup if it doesn't exist."""
    from app.database import SessionLocal
    db = SessionLocal()
    try:
        # Check if user exists
        user = db.query(User).filter(User.username == "ethan").first()
        if not user:
            # Create initial user
            user = User(
                username="ethan",
                password_hash=hash_password("12345")
            )
            db.add(user)
            db.commit()
            print("Initial user 'ethan' created successfully")
    finally:
        db.close()


@app.get("/")
async def root():
    """Hello World endpoint"""
    return JSONResponse(
        status_code=200,
        content={"message": "Hello World from Flash Card Game Backend"}
    )


@app.get("/health")
async def health_check():
    """Health check endpoint"""
    return JSONResponse(
        status_code=200,
        content={"status": "healthy"}
    )
