from datetime import datetime, timedelta
import jwt
from typing import Optional, List, Dict
import hashlib
from app.config import SECRET_KEY
import requests
import re
import csv
from io import StringIO

# JWT Configuration
ALGORITHM = "HS256"
ACCESS_TOKEN_EXPIRE_MINUTES = 1440  # 24 hours


def hash_password(password: str) -> str:
    """Hash a password for storage using SHA256."""
    return hashlib.sha256(password.encode()).hexdigest()


def verify_password(plain_password: str, hashed_password: str) -> bool:
    """Verify a password against its hash."""
    return hash_password(plain_password) == hashed_password


def create_access_token(data: dict, expires_delta: Optional[timedelta] = None) -> str:
    """Create a JWT access token."""
    to_encode = data.copy()
    if expires_delta:
        expire = datetime.utcnow() + expires_delta
    else:
        expire = datetime.utcnow() + timedelta(minutes=ACCESS_TOKEN_EXPIRE_MINUTES)
    
    to_encode.update({"exp": expire})
    encoded_jwt = jwt.encode(to_encode, SECRET_KEY, algorithm=ALGORITHM)
    return encoded_jwt


def decode_token(token: str) -> Optional[dict]:
    """Decode and validate a JWT token."""
    try:
        payload = jwt.decode(token, SECRET_KEY, algorithms=[ALGORITHM])
        return payload
    except jwt.InvalidTokenError as e:
        return None


def calculate_accuracy(correct_count: int, total_count: int) -> float:
    """Calculate accuracy percentage."""
    if total_count == 0:
        return 0.0
    return round((correct_count / total_count) * 100, 2)


def calculate_mastery_level(correct_count: int, incorrect_count: int) -> float:
    """Calculate mastery level (0-100)."""
    total = correct_count + incorrect_count
    if total == 0:
        return 0.0
    
    # Simple mastery: 100 * (correct / total)
    mastery = (correct_count / total) * 100
    return round(min(mastery, 100.0), 2)


def extract_sheet_id(url: str) -> Optional[str]:
    """Extract Google Sheet ID from URL or return the full URL if it's already a CSV export URL."""
    # If it's already a full CSV URL, return it as-is
    if 'output=csv' in url or url.startswith('https://'):
        return url
    
    # Otherwise extract the ID from various URL formats
    patterns = [
        r'/spreadsheets/d/([a-zA-Z0-9-_]+)',  # Standard URL format
        r'/spreadsheets/d/e/([a-zA-Z0-9-_]+)',  # Published URL format
        r'key=([a-zA-Z0-9-_]+)',  # Key parameter
    ]
    for pattern in patterns:
        match = re.search(pattern, url)
        if match:
            return match.group(1)
    return None


def fetch_google_sheet_data(sheet_id: str, sheet_name: str = "Sheet1") -> Optional[List[Dict[str, str]]]:
    """Fetch data from a public Google Sheet."""
    try:
        # Try direct CSV export URLs
        urls_to_try = [
            sheet_id,  # If it's already a full URL
            f"https://docs.google.com/spreadsheets/d/e/{sheet_id}/pub?gid=0&single=true&output=csv",
            f"https://docs.google.com/spreadsheets/d/{sheet_id}/export?format=csv",
            f"https://docs.google.com/spreadsheets/d/{sheet_id}/gviz/tq?tqx=out:csv&sheet={sheet_name}",
        ]
        
        data_found = None
        
        for url in urls_to_try:
            try:
                # Skip empty URLs
                if not url or url.startswith("http") is False and "PACX" not in url:
                    continue
                    
                response = requests.get(url, timeout=10, allow_redirects=True)
                response.raise_for_status()
                
                # Check if response is CSV (not HTML error page)
                if response.text.startswith('<HTML') or response.text.startswith('<html'):
                    continue
                
                # Parse CSV
                csv_reader = csv.DictReader(StringIO(response.text))
                rows = list(csv_reader)
                
                if not rows or len(rows) == 0:
                    continue
                
                # Find columns with word/definition data
                headers = list(rows[0].keys())
                word_col = None
                def_col = None
                
                for header in headers:
                    header_lower = header.lower().strip()
                    if 'word' in header_lower or 'english' in header_lower:
                        word_col = header
                    elif 'definition' in header_lower or 'meaning' in header_lower or 'translation' in header_lower or 'spanish' in header_lower:
                        def_col = header
                
                if not word_col or not def_col:
                    continue
                
                # Extract data
                data = []
                for row in rows:
                    word = row.get(word_col, '').strip()
                    definition = row.get(def_col, '').strip()
                    if word and definition:
                        data.append({
                            'word': word,
                            'definition': definition
                        })
                
                if data:
                    return data
                    
            except Exception as e:
                continue
        
        return None
    except Exception as e:
        print(f"Error fetching Google Sheet: {str(e)}")
        return None
