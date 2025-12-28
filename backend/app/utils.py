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


def calculate_mastery_score(
    fully_correct: int,
    partially_correct: int,
    incorrect: int,
    last_practiced: Optional[datetime]
) -> float:
    """
    Calculate mastery score combining accuracy and recency.
    
    Args:
        fully_correct: Number of fully correct answers
        partially_correct: Number of partially correct answers
        incorrect: Number of incorrect answers
        last_practiced: Datetime when word was last practiced
        
    Returns:
        Mastery score between 0.0 and 1.0
    """
    total = fully_correct + partially_correct + incorrect
    if total == 0:
        return 0.0
    
    # Calculate accuracy component (partial correct counts as 0.5)
    accuracy = (fully_correct + (partially_correct * 0.5)) / total
    
    # Calculate recency factor
    if last_practiced is None:
        recency_factor = 0.0
    else:
        days_since = (datetime.utcnow() - last_practiced).days
        if days_since <= 3:
            recency_factor = 1.0
        elif days_since <= 7:
            recency_factor = 0.5
        else:
            recency_factor = 0.0
    
    return round((accuracy * 0.7) + (recency_factor * 0.3), 4)


def levenshtein_distance(s1: str, s2: str) -> int:
    """
    Calculate the Levenshtein distance between two strings.
    
    The Levenshtein distance is the minimum number of single-character edits
    (insertions, deletions, or substitutions) required to change one string into another.
    
    Args:
        s1: First string
        s2: Second string
        
    Returns:
        The Levenshtein distance as an integer
    """
    if len(s1) < len(s2):
        return levenshtein_distance(s2, s1)
    
    if len(s2) == 0:
        return len(s1)
    
    previous_row = range(len(s2) + 1)
    
    for i, c1 in enumerate(s1):
        current_row = [i + 1]
        for j, c2 in enumerate(s2):
            # Cost is 0 if characters match, 1 otherwise
            insertions = previous_row[j + 1] + 1
            deletions = current_row[j] + 1
            substitutions = previous_row[j] + (c1 != c2)
            current_row.append(min(insertions, deletions, substitutions))
        previous_row = current_row
    
    return previous_row[-1]


def is_almost_correct(user_answer: str, correct_answer: str) -> bool:
    """
    Check if user's answer is "almost correct" (Levenshtein distance of exactly 1).
    
    Args:
        user_answer: The answer provided by the user
        correct_answer: The correct answer
        
    Returns:
        True if Levenshtein distance is exactly 1, False otherwise
    """
    # Case-insensitive comparison
    user_lower = user_answer.strip().lower()
    correct_lower = correct_answer.strip().lower()
    
    # Calculate Levenshtein distance
    distance = levenshtein_distance(user_lower, correct_lower)
    
    return distance == 1


def is_exact_match(user_answer: str, correct_answer: str) -> bool:
    """
    Check if user's answer matches exactly (case-insensitive, trimmed).
    
    Args:
        user_answer: The answer provided by the user
        correct_answer: The correct answer
        
    Returns:
        True if answers match exactly, False otherwise
    """
    return user_answer.strip().lower() == correct_answer.strip().lower()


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
                
                # Find columns with word/definition/group data
                headers = list(rows[0].keys())
                word_col = None
                def_col = None
                group_col = None
                
                for header in headers:
                    header_lower = header.lower().strip()
                    if 'word' in header_lower or 'english' in header_lower:
                        word_col = header
                    elif 'definition' in header_lower or 'meaning' in header_lower or 'translation' in header_lower or 'spanish' in header_lower:
                        def_col = header
                    elif 'group' in header_lower or 'category' in header_lower or 'chapter' in header_lower:
                        group_col = header
                
                if not word_col or not def_col:
                    continue
                
                # Extract data
                data = []
                for row in rows:
                    word = row.get(word_col, '').strip()
                    definition = row.get(def_col, '').strip()
                    group = row.get(group_col, 'default').strip() if group_col else 'default'
                    
                    # Use default group if group is empty
                    if not group:
                        group = 'default'
                    
                    if word and definition:
                        data.append({
                            'word': word,
                            'definition': definition,
                            'group': group
                        })
                
                if data:
                    return data
                    
            except Exception as e:
                continue
        
        return None
    except Exception as e:
        print(f"Error fetching Google Sheet: {str(e)}")
        return None
