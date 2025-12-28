# Requirements

## REQ-001
Import from Google Sheets

### FR-001-01
The system shall allow a user to create a new word list, by pasting in a google sheet URL. The system shall import the list from the google sheet into its own internal database. Each word list should be represented in the database using a Vocabulary --hasMany--> Words

Words should have a "group" metadata. The Google Sheet must be formatted as CSV with the following headers:
- word
- definition
- group

The Vocabulary model should store the integration URL for the google sheet.

Note: Only Google Sheets import is supported. CSV file upload and other import methods are not supported.

### FR-001-02: Refresh Word List
Once a Vocabulary list is created, the user can trigger a refresh of the list from the original source. If the words exist, do an upsert to update the definition and group. If words are removed from the source sheet, mark them as inactive in the database but do not delete them, preserving all associated game history and progress data.


## REQ-002: Game Mode: Spelling
To initiate a game, the user can select a Vocabulary list from their collection. The user can choose which `group` the words will be pulled from. By default, all groups are seledted. 

The system will then present words from the selected list in a randomized order. For each word, the user will be shown the definition, and be asked to provide the correct word. As a hint, the first letter of the word will be shown.

If the user doesn't know, he clicks "I don't know" to see the correct answer. After each response, the system will indicate whether the answer was correct or incorrect, and move on to the next word.

If the user knows, he can input the word and submit. The system will check the answer and provide feedback. If the word is close, but just spelled incorrectly, the system will indicate that the answer was "almost correct", and give the user a second chance. On the second try, the system will record the result and move on to the next word. 

If the gets the word almost correct on the final try, the answer will be marked as partially correct for scoring purposes. If the user gets the word exactly correct on the first try, it is marked as fully correct. If the user gets the word wrong, it is marked as incorrect.

### FR-002-01: Almost Correct
Almost correct is defined as having a Levenshtein distance of 1 from the correct answer. Spell checking shall be case-insensitive; case differences are ignored when calculating Levenshtein distance and determining correctness.

### FR-002-02: Feedback Display
After each answer is submitted, the system shall display feedback (correct/incorrect/almost correct) for 3 seconds before automatically advancing to the next word.

### FR-002-03: Keyboard Navigation Optimizations
The system shall default input to the text box for user answer entry, and allow submission via the Enter key to streamline gameplay.


## REQ-003: Game Mode - Spelling Mastery
The goal is to master the vocabulary list by playing games. For each word, track the user's progress by counting the number of correct, partially correct, and incorrect responses. For each Word, Calculate a mastery score based on accuracy and recency of practice. Mastery score is defined as a float between 0.0 and 1.0, and is calculated as follows:
mastery_score = (accuracy * 0.7) + (recency_factor * 0.3)

Where:
- accuracy = (fully_correct_answers + (partially_correct_answers * 0.5)) / total_answers
- recency_factor = 1.0 if practiced within last 3 days, 0.5 if practiced within last week, 0.0 otherwise
- total_answers = fully_correct_answers + partially_correct_answers + incorrect_answers
- fully_correct_answers = answers that were correct on the first
- partially_correct_answers = answers marked as "almost correct" (Levenshtein distance of 1)
- incorrect_answers = answers that were wrong or marked as "I don't know"

### FR-003-01: Mastery Score Edge Cases
- Words with zero total attempts shall have a mastery score of 0.0 to avoid division by zero
- First-time words (never practiced) start with mastery score of 0.0

## REQ-004: Game Mode - Spelling Mastery by Group
For each Vocabulary list, track the user's overall mastery by group. Calculate the average mastery score for all words in each group within the vocabulary. Display this information to the user after each game session, showing which groups they have mastered and which need more practice.

On the Landing Page of the app, fetch the last Vocabulary played by the user, and display the mastery scores for each group within that vocabulary. This will help users quickly see their progress and identify areas for improvement. Have a button to quickly launch into a new game session with that vocabulary and group selection.

### FR-004-01: Multiple Group Selection
Users can select multiple groups when starting a game session. By default, all groups are selected. Users can toggle individual groups on/off to customize their practice session.

## REQ-005: User Management

### FR-005-01: User Authentication
The system shall support user authentication to maintain individual vocabulary lists and track personal progress.

### FR-005-02: User-Vocabulary Association
Each Vocabulary list shall be associated with a specific user. Users can only access their own vocabulary lists.

## REQ-006: Game Session Management

### FR-006-01: Session Tracking
The system shall create a GameSession record each time a user starts a game, tracking:
- Start timestamp
- End timestamp
- Vocabulary used
- Groups selected
- Total words attempted
- Session completion status

### FR-006-02: Word Attempt History
For each word attempted during a game session, the system shall record:
- Word ID
- Game Session ID
- User's answer
- Correctness (correct, partially_correct, incorrect, skipped)
- Timestamp
- Attempt number (for multi-try scenarios)

### FR-006-03: Pause and Resume
The system shall allow users to pause a game session and resume later without losing progress.

### FR-006-04: Session End Conditions
A game session ends when:
- User completes all selected words
- User explicitly exits the game
- Session is abandoned for 24 hours

### FR-006-05: Session Review
At the end of a game session, the system shall display a summary screen showing:
- All words attempted in the session
- User's answer for each word
- Correct answer for each word
- Result for each attempt (correct/partially correct/incorrect/skipped)
- Overall session statistics (correct rate, time taken)

## REQ-007: Data Validation and Error Handling

### FR-007-01: Google Sheets Validation
When importing from Google Sheets, the system shall:
- Validate URL format
- Check for required headers (word, definition, group)
- Provide clear error messages for malformed data
- Handle empty rows gracefully

### FR-007-02: Duplicate Word Handling
During import/refresh, if duplicate words exist within the same vocabulary, the system shall use the most recently imported version.

### FR-007-03: Missing Data Handling
If a word lacks a definition or group during import, the system shall:
- Set default group to "default" if missing
- Reject words without definitions

## REQ-008: Game Configuration

### FR-008-01: Word Selection Strategy
The system shall prioritize words with lower mastery scores when generating game sessions, ensuring users practice difficult words more frequently.

### FR-008-02: Session Size Limits
Users can specify the number of words per game session (default: 20, min: 5, max: 50).

### FR-008-03: Hint System
Beyond showing the first letter, add optional hints:
- Word length display (number of characters)
- Additional letter reveals (max 50% of word)

## REQ-009: Progress Visualization

### FR-009-01: Individual Word Progress
For each word, display:
- Current mastery score
- Last practiced date
- Total attempts (correct/partial/incorrect breakdown)

### FR-009-02: Vocabulary Overview
For each vocabulary list, display:
- Overall mastery percentage
- Number of mastered words (mastery ≥ 0.8)
- Number of words needing practice (mastery < 0.5)
- Last played date

### FR-009-03: Historical Trends
Display mastery score trends over time using a simple line chart.

## REQ-010: Vocabulary Management

### FR-010-01: Edit Vocabulary
Users can manually edit word definitions and groups within their vocabulary lists.

### FR-010-02: Delete Vocabulary
Users can delete entire vocabulary lists, including all associated game history.

### FR-010-03: Archive Vocabulary
Users can archive vocabulary lists to hide them from active view without deleting progress data.