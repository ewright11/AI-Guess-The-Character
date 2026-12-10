from dotenv import load_dotenv
from ai_opponent import fallback_question_text, phrase_question

load_dotenv()

# (category, trait, value) - one of each kind of trait on the saved boards.
cases = [
    # Booleans, true and false
    ("Greek mythology", "has_beard", True),
    ("Greek mythology", "has_beard", False),
    ("One Piece", "wears_hat", True),
    ("One Piece", "wears_glasses", False),

    # "yes" / "no" strings
    ("Greek mythology", "olympian", "yes"),
    ("Greek mythology", "immortal", "no"),
    ("Supernatural the TV show", "died_on_show", "yes"),
    ("Supernatural the TV show", "has_soul", "no"),

    # "none" values - easy to word backwards
    ("Greek mythology", "primary_weapon", "none"),
    ("One Piece", "devil_fruit", "none"),

    # Plain descriptive values
    ("Greek mythology", "hair_color", "auburn"),
    ("Greek mythology", "species", "titan"),
    ("Greek mythology", "domain", "underworld"),
    ("Greek mythology", "role", "goddess of the hunt"),

    # Proper nouns and odd values
    ("One Piece", "affiliation", "Straw Hat Pirates"),
    ("One Piece", "devil_fruit", "Gomu Gomu no Mi"),
    ("One Piece", "bounty", "3,000,000,000 Berries"),
    ("Supernatural the TV show", "role", "King of Hell"),
]

for category, trait, value in cases:
    print(f"\n{category} | {trait} = {value!r}")
    print("  Fallback:", fallback_question_text(trait, value))
    print("  Gemini:  ", phrase_question(trait, value, category))