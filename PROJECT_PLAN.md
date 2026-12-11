# AI Guess Who — Team 10 Project Plan

## Current state

- Flask serves a 20-character practice board from `data/Characters.json`.
- A player can ask a supported yes/no question, receive an answer from the secret character's saved attributes, eliminate cards manually or automatically, make a final guess, and restart.
- The browser now sends typed questions to `/api/interpret`. Python validates the AI's attribute/value before the game answers from saved character data. A limited phrase fallback keeps practice questions working if AI is unavailable.
- Category boards use Gemini (`GEMINI_MODEL`) to create a roster and traits from the exact named source, then OpenAI (`OPENAI_MODEL`) to generate text-free portraits. The current image model is `gpt-image-2.6-flare`; blank model settings fall back to this model. Portraits use low quality, 1024×1024 JPEG output, and two concurrent image requests.
- Gemini roster generation retries temporary HTTP 503 errors up to two times. OpenAI moderation refusals get one alternate family-friendly portrait prompt. If both prompts are blocked, Gemini selects distinct canon replacements from the same category, excluding every name already used. The app allows up to two replacement rounds and fails the board clearly if portraits still cannot be generated; it does not save placeholders.
- A user-generated One Piece board completed and worked with typed questions. A Supernatural board was also attempted; seven portraits were blocked before the safe-prompt and canon-replacement workflow was added. Recheck that workflow on a newly generated board.
- The AI opponent is not implemented yet. The 27/30 question interpretation target and full player-versus-AI end-to-end evaluation have not been recorded.

## Recommended build order

### 1. Stabilize the playable base

- Keep Flask as the source of truth for secret characters, answers, remaining candidates, turns, and win/loss state.
- Check every supported question attribute against all 20 practice characters.
- Confirm manual and automatic elimination stay consistent after questions and restarts.
- Keep the app usable without an AI key.

**Done when:** a complete round can be played repeatedly without broken state or contradictory answers.

### 2. Finish question interpretation

- Use the AI to map a player's wording to one supported yes/no attribute and value.
- If a question is vague, unsupported, or combines traits, show a short clarification or suggestion without consuming a turn.
- Validate the returned attribute/value on the server. Python compares saved metadata to the secret and determines yes/no; the model does not decide game facts.
- Measure the proposal's target of 27/30 correctly interpreted or appropriately rejected questions and under five seconds average response time.

**Done when:** paraphrases work, unclear questions use no turn, answers stay consistent, and the evaluation results are recorded.

### 3. Generate reusable boards from a player-entered category

- Add a category field such as “One Piece” and generate a roster of about 20 characters for that category.
- Have a language model return structured character names, board-specific yes/no attributes, short descriptions, and portrait prompts. Generate portraits from those prompts with an image model.
- Validate the roster: each character needs a unique ID, supported attribute values, and a usable portrait whose visible details match its saved metadata. Flag duplicates or unclear portraits for review.
- Save completed boards locally so players can reuse them instead of regenerating portraits. Show progress and a useful error if a provider fails.
- Pass the selected board's attribute schema to question interpretation so questions can cover traits such as crew or powers, rather than only hair and glasses.

**Done when:** a player can enter a category, get a reviewed board of named characters with generated portraits and matching saved traits, and start a game from it.

The core flow is implemented. Remaining work: manually review a new board generated with the safer portrait prompts, track portrait/trait mismatches and moderation fallbacks, and document generation costs. Image generation uses OpenAI; costs vary with model, quality, and retries. Check [OpenAI API pricing](https://developers.openai.com/api/docs/pricing) before generating a board.

### 4. Add the AI opponent

- Make it a true two-sided game: the human and AI each choose a secret character and keep separate remaining-candidate lists.
- Alternate turns. The AI asks the human about the human's secret; the human asks the AI about the AI's secret.
- Let the AI choose questions that split its candidates well. Python validates moves and updates state, with a deterministic question strategy as fallback.
- Keep opponent strategy separate from question interpretation and board generation.

**Done when:** both sides can ask questions and make a final guess, with valid turns and victory logic even when AI calls fail.

### 5. Evaluate and polish

- Track portrait/metadata mismatches, duplicates, unclear features, question interpretation results, and response times.
- Play full games on the practice board and at least one custom category board; verify there are no contradictory answers or invalid turns.
- Record the actual evaluation results and known limitations.

**Done when:** end-to-end play meets the proposal's success criteria and results are documented.

## Suggested ownership

Split work by deliverable, with one person integrating and reviewing each shared interface:

- **Question flow:** `/api/interpret`, browser integration, ambiguity handling, and the 30-question evaluation.
- **Custom boards:** category roster, portrait prompts and generation, metadata format, duplicate/readability review, and saved-board loading.
- **Opponent logic:** separate secrets and candidate lists, turn flow, validated questions, and rule-based fallback.
- **Integration lead:** Flask state/routes, end-to-end play, README, and final acceptance checklist.

There are three teammates, so combine or rotate these work areas. Agree on JSON shapes between the browser, Flask, and AI services before splitting implementation. Keep model jobs separate: interpret wording, create board content/images, or choose an opponent move. Python owns game rules and yes/no answers.

## Run locally

From the project folder, activate the existing environment and start Flask:

```powershell
.\.venv-ai\Scripts\Activate.ps1
python App.py
```

Then open <http://127.0.0.1:5000>. Keep the terminal open while playing; press `Ctrl+C` to stop Flask. For a fresh checkout, create `.venv-ai`, activate it, and install packages with `python -m pip install -r requirements.txt`. The base game can run without AI keys. Gemini features use `GEMINI_API_KEY`; generated portraits also require `OPENAI_API_KEY`. See `.env.example` for configuration names.

## Open decisions

- Which language model and question strategy should power the AI opponent?
- What difficulty and deterministic fallback should the AI opponent use when a model call fails?
- Should completed boards remain JSON and image files for the course demo, or move to a small database?
- How often do replacement rounds produce a complete board without placeholders, and what generation cost do they add?
