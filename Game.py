
import random
from character_schema import build_question_schema, character_traits
from ai_opponent import pick_best_question, phrase_question

class GuessWhoGame:
    def __init__(self, characters):
        self.characters = characters
        self.restart()

    def restart(self):
        self.secret = random.choice(self.characters)
        self.remaining = [
            character["id"] for character in self.characters
        ]
        self.questions_asked = 0
        self.game_over = False

    def ask_question(self, attribute, value):
        if self.game_over:
            return {"error": "The game is over."}

        allowed = build_question_schema(self.characters)

        if attribute not in allowed:
            return {"error": "Invalid attribute."}

        if not any(
            type(candidate) is type(value) and candidate == value
            for candidate in allowed[attribute]
        ):
            return {"error": "Invalid value."}

        answer = character_traits(self.secret).get(attribute) == value
        self.questions_asked += 1

        self.remaining = [
            character["id"]
            for character in self.characters
            if character["id"] in self.remaining
            and (character_traits(character).get(attribute) == value) == answer
        ]

        return {
            "answer": answer,
            "remaining": self.remaining,
            "questions_asked": self.questions_asked
        }

    def record_open_question(self):
        """Count a question Gemini answered directly. No characters are
        eliminated, because only the secret character was checked."""
        if self.game_over:
            return {"error": "The game is over."}

        self.questions_asked += 1
        return {
            "remaining": self.remaining,
            "questions_asked": self.questions_asked
        }

    def guess_character(self, character_id):
        if self.game_over:
            return {"error": "The game is over."}

        self.game_over = True
        correct = character_id == self.secret["id"]

        return {
            "correct": correct,
            "secret_name": self.secret["name"],
            "questions_asked": self.questions_asked
        }

class VersusGame(GuessWhoGame):
    """The player and the AI each have a secret character and take turns
    asking yes/no questions. The inherited fields track the player's side;
    the ai_* fields track the AI's side."""

    def __init__(self, characters, player_character_id, difficulty=3):
        super().__init__(characters)  # Picks the AI's secret character.
        self.player_character_id = player_character_id
        self.difficulty = difficulty
        self.ai_remaining = [character["id"] for character in characters]
        self.ai_questions_asked = 0
        self.pending_question = None
        self.turn = "player"
        self.winner = None

    def ask_question(self, attribute, value):
        if self.turn != "player":
            return {"error": "It's the AI's turn."}

        result = super().ask_question(attribute, value)
        if "error" not in result:
            self.turn = "ai"
        return result

    def record_open_question(self):
        if self.turn != "player":
            return {"error": "It's the AI's turn."}

        result = super().record_open_question()
        if "error" not in result:
            self.turn = "ai"
        return result

    def guess_character(self, character_id):
        if self.turn != "player":
            return {"error": "It's the AI's turn."}

        result = super().guess_character(character_id)
        if "error" not in result:
            self.winner = "player" if result["correct"] else "ai"
        return result

    def ai_take_turn(self, category=""):
        """Have the AI ask a question, or guess once it has narrowed
        things down as far as its questions can go."""
        if self.game_over:
            return {"error": "The game is over."}
        if self.turn != "ai":
            return {"error": "It's your turn."}
        if self.pending_question:
            return {"type": "question", "text": self.pending_question["text"]}

        question = pick_best_question(
            self.characters, self.ai_remaining, self.difficulty
        )

        if question is None:
            guess_id = random.choice(self.ai_remaining)
            correct = guess_id == self.player_character_id
            self.game_over = True
            self.winner = "ai" if correct else "player"
            return {
                "type": "guess",
                "character_id": guess_id,
                "correct": correct
            }

        attribute, value = question
        self.pending_question = {
            "attribute": attribute,
            "value": value,
            "text": phrase_question(attribute, value, category),
            # "none" traits are asked positively ("Does your character have
            # a weapon?"), so a yes means the trait is NOT "none".
            "inverted": value == "none"
        }
        return {"type": "question", "text": self.pending_question["text"]}

    def answer_ai_question(self, answer):
        """Apply the player's yes/no answer to the AI's pending question."""
        if self.game_over:
            return {"error": "The game is over."}
        if not self.pending_question:
            return {"error": "The AI hasn't asked a question."}
        if type(answer) is not bool:
            return {"error": "Answer must be yes or no."}

        attribute = self.pending_question["attribute"]
        value = self.pending_question["value"]
        if self.pending_question.get("inverted"):
            answer = not answer

        self.ai_remaining = [
            character["id"]
            for character in self.characters
            if character["id"] in self.ai_remaining
            and (character_traits(character).get(attribute) == value) == answer
        ]
        self.ai_questions_asked += 1
        self.pending_question = None
        self.turn = "player"

        return {
            "ai_remaining_count": len(self.ai_remaining),
            "ai_questions_asked": self.ai_questions_asked
        }
