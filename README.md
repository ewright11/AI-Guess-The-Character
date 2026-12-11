# AI Guess Who — Team 10

## How to Run

Make sure Python 3 is installed. Open this project folder in VS Code and open a terminal in the project folder. The Flask entry point is `App.py` (capital A).

### 1. Create a virtual environment

```bash
python -m venv .venv-ai
```

Activate it:

**Windows (PowerShell):**
```powershell
.\.venv-ai\Scripts\Activate.ps1
```

**macOS / Linux:**
```bash
source .venv-ai/bin/activate
```

### 2. Install dependencies

```bash
python -m pip install -r requirements.txt
```

### 3. Start the game

**Windows (PowerShell):**
```powershell
.\.venv-ai\Scripts\python.exe App.py
```

**macOS / Linux (after activating `.venv-ai`):**
```bash
python App.py
```

### 4. Open the website

Visit http://127.0.0.1:5000 in your browser.

Keep the terminal running while playing. Press `Ctrl+C` to stop the server.

**Note:** If `python` is not recognized, try `py` on Windows or `python3` on macOS/Linux when creating the virtual environment. If `requirements.txt` is missing, install Flask with `python -m pip install flask` instead.

If Gemini reports `cannot import name 'ArgsKwargs' from 'pydantic_core'`, the Python environment running Flask has a damaged Pydantic install. Stop Flask with **Ctrl+C**, then from the project folder launch with the project environment directly:

```powershell
.\.venv-ai\Scripts\python.exe App.py
```

If that environment is missing, recreate it using the setup steps above and make sure you activate `.venv-ai` before installing dependencies and starting Flask.

The base game can run without AI keys. Gemini uses `GEMINI_API_KEY` and `GEMINI_MODEL` for question interpretation and category rosters. Temporary Gemini 503 high-demand responses are retried up to two times. OpenAI uses `OPENAI_API_KEY` and `OPENAI_MODEL` for character portraits. The current image model is `gpt-image-2.6-flare`; if `OPENAI_MODEL` is blank, the app uses that model by default. Portraits use low quality and 1024×1024 JPEG output. See `.env.example` for the variable names and `PROJECT_PLAN.md` for the current feature status.

## Generate a category board

Enter a category such as `One Piece` in the board creator and choose **Generate Board**. Gemini creates a 20-character roster with question traits, restricted to the exact film, show, or franchise the player named. OpenAI generates text-free portraits from each character's visible features. Portraits are requested two at a time, and the page shows how many have completed and how many requests are active. If OpenAI blocks both safe portrait prompts for a character, Gemini selects a distinct canon replacement from the same category, excluding all names already in the roster. This can run for up to two replacement rounds; if a portrait still cannot be generated, the board fails instead of saving a placeholder. Replacement attempts can add image-generation charges. Saved boards appear in the selector so they can be loaded again without generating another set of portraits.

Image generation uses the OpenAI API and consumes paid API credits. The model field can be left blank; the app defaults to OpenAI's `gpt-image-2.6-flare` model with low quality and 1024×1024 JPEG output. Portrait generation stops if the OpenAI API key or account has no available access or balance. Pricing can change; check [OpenAI API pricing](https://developers.openai.com/api/docs/pricing) before generating a board.


for the new code you might need to do these steps in the terminal to run it 

deactivate
py --version
py -m venv .venv-ai
.\.venv-ai\Scripts\Activate.ps1
python -m pip install --upgrade pip
python -m pip install -r requirements.txt
python App.py
