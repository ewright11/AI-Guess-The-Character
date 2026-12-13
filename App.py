import json
from pathlib import Path
import re
import shutil
import uuid
from threading import Lock
from flask import Flask, render_template, request, jsonify, session # type: ignore
from Game import GuessWhoGame, VersusGame
from ai import answer_open_question, interpret_question
from character_generation import BoardGenerationError, generate_character_board
from character_schema import build_question_schema

app = Flask(__name__)
app.secret_key = "development-only-change-this-key"

DATA_FILE = Path(__file__).parent / "data" / "Characters.json"
BOARDS_DIR = Path(__file__).parent / "data" / "boards"
GENERATED_IMAGES_DIR = Path(__file__).parent / "static" / "Generated"
BOARD_GENERATION_PROGRESS = {}
BOARD_GENERATION_PROGRESS_LOCK = Lock()

with open(DATA_FILE, encoding="utf-8") as file:
    characters = json.load(file)


VERSUS_FIELDS = (
    "player_character_id", "difficulty", "ai_remaining",
    "ai_questions_asked", "pending_question", "turn", "winner"
)


def make_game(active_characters):
    """Rebuild the right kind of game for this session."""
    versus = session.get("versus")
    if not versus:
        return GuessWhoGame(active_characters)

    game = VersusGame(active_characters, versus["player_character_id"])
    for field in VERSUS_FIELDS:
        setattr(game, field, versus[field])
    return game


def get_game():
    active_characters = get_active_characters()
    game = make_game(active_characters)

    if "secret_id" not in session:
        session["secret_id"] = game.secret["id"]
        session["remaining"] = game.remaining
        session["questions_asked"] = 0
        session["game_over"] = False
    else:
        game.secret = next(
            c for c in active_characters
            if c["id"] == session["secret_id"]
        )
        game.remaining = session["remaining"]
        game.questions_asked = session["questions_asked"]
        game.game_over = session["game_over"]

    return game


def get_active_characters():
    board_id = session.get("board_id")
    if not board_id:
        return characters

    if not re.fullmatch(r"[a-f0-9]{32}", board_id):
        session.clear()
        return characters

    board_path = BOARDS_DIR / f"{board_id}.json"
    try:
        with board_path.open(encoding="utf-8") as file:
            board = json.load(file)
        board_characters = board.get("characters")
        if board.get("id") == board_id and isinstance(board_characters, list):
            return board_characters
    except (OSError, json.JSONDecodeError):
        pass

    session.clear()
    return characters


def get_active_category():
    board_id = session.get("board_id")
    if not board_id:
        return "Practice Characters"
    try:
        with (BOARDS_DIR / f"{board_id}.json").open(encoding="utf-8") as file:
            return json.load(file).get("category", "Custom Board")
    except (OSError, json.JSONDecodeError):
        return "Custom Board"


def save_game(game):
    session["secret_id"] = game.secret["id"]
    session["remaining"] = game.remaining
    session["questions_asked"] = game.questions_asked
    session["game_over"] = game.game_over
    if isinstance(game, VersusGame):
        session["versus"] = {
            field: getattr(game, field) for field in VERSUS_FIELDS
        }


@app.route("/")
def home():
    return render_template("index.html")


@app.route("/api/characters")
def get_characters():
    return jsonify(get_active_characters())


@app.route("/api/state")
def get_state():
    game = get_game()
    return jsonify({
        "remaining": game.remaining,
        "questions_asked": game.questions_asked,
        "game_over": game.game_over,
        "board_id": session.get("board_id", "practice"),
        "category": get_active_category(),
        "versus": versus_state(game)
    })


@app.route("/api/question", methods=["POST"])
def ask_question():
    data = request.get_json(silent=True) or {}
    game = get_game()

    result = game.ask_question(
        data.get("attribute"),
        data.get("value")
    )

    if "error" in result:
        return jsonify(result), 400

    save_game(game)
    return jsonify(result)


@app.route("/api/guess", methods=["POST"])
def guess():
    data = request.get_json(silent=True) or {}
    game = get_game()

    character_id = data.get("character_id")

    active_characters = get_active_characters()
    if type(character_id) is not int or not any(
        c["id"] == character_id for c in active_characters
    ):
        return jsonify({"error": "Invalid character."}), 400

    result = game.guess_character(character_id)

    if "error" in result:
        return jsonify(result), 400

    save_game(game)
    return jsonify(result)


@app.route("/api/restart", methods=["POST"])
def restart():
    session.pop("versus", None)  # New Game returns to the classic mode.
    game = GuessWhoGame(get_active_characters())
    save_game(game)
    return jsonify({
        "remaining": game.remaining,
        "questions_asked": 0,
        "game_over": False
    })

def versus_state(game):
    """The versus details the page needs, or None in classic mode."""
    if not isinstance(game, VersusGame):
        return None

    state = {
        "player_character_id": game.player_character_id,
        "difficulty": game.difficulty,
        "turn": game.turn,
        "ai_question": (
            game.pending_question["text"] if game.pending_question else None
        ),
        "ai_remaining_count": len(game.ai_remaining),
        "ai_questions_asked": game.ai_questions_asked,
        "winner": game.winner
    }
    if game.game_over:
        state["ai_secret_name"] = game.secret["name"]
    return state


@app.route("/api/versus/start", methods=["POST"])
def start_versus():
    data = request.get_json(silent=True) or {}
    character_id = data.get("character_id")
    difficulty = data.get("difficulty", 3)

    active_characters = get_active_characters()
    if type(character_id) is not int or not any(
        c["id"] == character_id for c in active_characters
    ):
        return jsonify({"error": "Choose a character from the board."}), 400

    if type(difficulty) is not int or not 0 <= difficulty <= 5:
        return jsonify({"error": "Difficulty must be 0 to 5."}), 400

    game = VersusGame(active_characters, character_id, difficulty)
    save_game(game)
    return jsonify(versus_state(game))


@app.route("/api/versus/ai-turn", methods=["POST"])
def ai_turn():
    game = get_game()
    if not isinstance(game, VersusGame):
        return jsonify({"error": "Start a versus game first."}), 400

    result = game.ai_take_turn(get_active_category())
    if "error" in result:
        return jsonify(result), 400

    save_game(game)
    return jsonify({**result, "state": versus_state(game)})


@app.route("/api/versus/answer", methods=["POST"])
def answer_ai():
    data = request.get_json(silent=True) or {}
    game = get_game()
    if not isinstance(game, VersusGame):
        return jsonify({"error": "Start a versus game first."}), 400

    result = game.answer_ai_question(data.get("answer"))
    if "error" in result:
        return jsonify(result), 400

    save_game(game)
    return jsonify({**result, "state": versus_state(game)})

@app.route("/api/question/open", methods=["POST"])
def ask_open_question():
    data = request.get_json(silent=True) or {}
    question = data.get("question", "")
    if not isinstance(question, str) or not question.strip():
        return jsonify({"error": "Please enter a question."}), 400
    if len(question) > 300:
        return jsonify({"error": "Please ask a shorter question."}), 400

    game = get_game()

    # Check whose turn it is before spending a Gemini call.
    if game.game_over:
        return jsonify({"error": "The game is over."}), 400
    if isinstance(game, VersusGame) and game.turn != "player":
        return jsonify({"error": "It's the AI's turn."}), 400

    image = game.secret.get("image")
    image_path = (
        Path(__file__).parent / "static" / image if image else None
    )
    result = answer_open_question(
        question.strip(), game.secret, get_active_category(), image_path
    )
    if "answer" not in result:
        return jsonify(result), 503 if result.get("unavailable") else 422

    recorded = game.record_open_question()
    if "error" in recorded:
        return jsonify(recorded), 400

    save_game(game)
    return jsonify({**recorded, "answer": result["answer"]})
    
@app.route("/api/debug/secret")
def debug_secret():
    """Demo helper: view or set the secret character.
    Only works while Flask is running in debug mode."""
    if not app.debug:
        return jsonify({"error": "Not found."}), 404

    game = get_game()
    name = request.args.get("name", "").strip().casefold()
    if name:
        match = next(
            (c for c in game.characters if c["name"].casefold() == name),
            None
        )
        if match is None:
            return jsonify({"error": "No character with that name."}), 404
        game.secret = match
        save_game(game)

    return jsonify({"secret": game.secret["name"]})

@app.route("/api/interpret", methods=["POST"])
def interpret():
    data = request.get_json(silent=True)

    if not isinstance(data, dict):
        return jsonify({
            "valid": False,
            "message": "Invalid request."
        }), 400

    question = data.get("question", "")

    schema = build_question_schema(get_active_characters())
    result = interpret_question(question, schema)

    return jsonify(result)


@app.route("/api/boards", methods=["GET"])
def list_boards():
    saved_boards = []
    if BOARDS_DIR.exists():
        for board_path in sorted(BOARDS_DIR.glob("*.json")):
            try:
                with board_path.open(encoding="utf-8") as file:
                    board = json.load(file)
                saved_boards.append({
                    "id": board.get("id"),
                    "category": board.get("category"),
                    "character_count": len(board.get("characters", []))
                })
            except (OSError, json.JSONDecodeError):
                continue
    return jsonify(saved_boards)


def activate_board(board):
    session.clear()
    session["board_id"] = board["id"]
    game = GuessWhoGame(board["characters"])
    save_game(game)


@app.route("/api/boards/load", methods=["POST"])
def load_board():
    data = request.get_json(silent=True) or {}
    board_id = data.get("board_id")
    if not isinstance(board_id, str) or not re.fullmatch(
            r"[a-f0-9]{32}", board_id):
        return jsonify({"error": "Choose a valid saved board."}), 400

    try:
        with (BOARDS_DIR / f"{board_id}.json").open(encoding="utf-8") as file:
            board = json.load(file)
    except (OSError, json.JSONDecodeError):
        return jsonify({"error": "That saved board could not be loaded."}), 404

    if board.get("id") != board_id or not isinstance(
            board.get("characters"), list):
        return jsonify({"error": "That saved board is invalid."}), 400

    activate_board(board)
    return jsonify({"board_id": board_id, "category": board["category"]})


@app.route("/api/boards/<board_id>", methods=["DELETE"])
def delete_board(board_id):
    if not re.fullmatch(r"[a-f0-9]{32}", board_id):
        return jsonify({"error": "Choose a valid saved board."}), 400

    board_path = BOARDS_DIR / f"{board_id}.json"
    try:
        with board_path.open(encoding="utf-8") as file:
            board = json.load(file)
    except (OSError, json.JSONDecodeError):
        return jsonify({"error": "That saved board could not be found."}), 404

    if board.get("id") != board_id:
        return jsonify({"error": "That saved board is invalid."}), 400

    image_dir = GENERATED_IMAGES_DIR / board_id
    if image_dir.exists():
        resolved_root = GENERATED_IMAGES_DIR.resolve()
        resolved_image_dir = image_dir.resolve()
        if resolved_image_dir.parent != resolved_root:
            return jsonify({"error": "The board image path is invalid."}), 400
        try:
            shutil.rmtree(resolved_image_dir)
        except OSError:
            app.logger.exception("Could not remove generated images for board %s", board_id)
            return jsonify({"error": "Could not delete this board's images."}), 500

    try:
        board_path.unlink()
    except OSError:
        app.logger.exception("Could not remove saved board %s", board_id)
        return jsonify({"error": "Could not delete this saved board."}), 500

    active_board_deleted = session.get("board_id") == board_id
    if active_board_deleted:
        session.clear()
        save_game(GuessWhoGame(characters))

    return jsonify({
        "deleted": True,
        "category": board.get("category", "Saved board"),
        "active_board_reset": active_board_deleted
    })


@app.route("/api/boards/generate", methods=["POST"])
def create_board():
    data = request.get_json(silent=True) or {}
    category = data.get("category", "")
    if not isinstance(category, str) or not category.strip():
        return jsonify({"error": "Enter a category first."}), 400
    if len(category.strip()) > 80:
        return jsonify({"error": "Keep the category to 80 characters or less."}), 400

    request_id = data.get("request_id") or uuid.uuid4().hex
    if not isinstance(request_id, str) or not re.fullmatch(
            r"[a-f0-9]{32}", request_id):
        return jsonify({"error": "Invalid generation request."}), 400

    with BOARD_GENERATION_PROGRESS_LOCK:
        BOARD_GENERATION_PROGRESS[request_id] = {
            "completed": 0,
            "total": 20,
            "phase": "roster",
            "done": False
        }

    def update_progress(completed, total, started=0):
        with BOARD_GENERATION_PROGRESS_LOCK:
            BOARD_GENERATION_PROGRESS[request_id] = {
                "completed": completed,
                "total": total,
                "started": started,
                "phase": "portraits",
                "done": False
            }

    board_id = uuid.uuid4().hex
    try:
        board = generate_character_board(
            category,
            board_id,
            BOARDS_DIR,
            GENERATED_IMAGES_DIR,
            progress_callback=update_progress
        )
    except BoardGenerationError as error:
        with BOARD_GENERATION_PROGRESS_LOCK:
            BOARD_GENERATION_PROGRESS[request_id]["done"] = True
            BOARD_GENERATION_PROGRESS[request_id]["phase"] = "error"
        return jsonify({"error": str(error)}), 502
    except Exception as error:
        print("Character board generation failed:", type(error).__name__)
        with BOARD_GENERATION_PROGRESS_LOCK:
            BOARD_GENERATION_PROGRESS[request_id]["done"] = True
            BOARD_GENERATION_PROGRESS[request_id]["phase"] = "error"
        return jsonify({
            "error": "Character generation failed. Please try again."
        }), 502

    activate_board(board)
    with BOARD_GENERATION_PROGRESS_LOCK:
        BOARD_GENERATION_PROGRESS[request_id] = {
            "completed": len(board["characters"]),
            "total": len(board["characters"]),
            "phase": "complete",
            "done": True
        }
    return jsonify({
        "board_id": board_id,
        "category": board["category"],
        "character_count": len(board["characters"])
    })


@app.route("/api/boards/progress/<request_id>")
def board_generation_progress(request_id):
    if not re.fullmatch(r"[a-f0-9]{32}", request_id):
        return jsonify({"error": "Invalid generation request."}), 400
    with BOARD_GENERATION_PROGRESS_LOCK:
        progress = BOARD_GENERATION_PROGRESS.get(request_id)
    if progress is None:
        return jsonify({"error": "Generation request not found."}), 404
    return jsonify(progress)


if __name__ == "__main__":
    app.run(debug=True)
