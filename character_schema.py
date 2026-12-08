"""Shared attribute helpers for practice and generated character boards."""

PRACTICE_ATTRIBUTES = {
    "gender": ["male", "female"],
    "hair": ["black", "brown", "blonde", "red"],
    "eye_color": ["brown", "blue", "green", "hazel"],
    "clothing_color": [
        "red", "blue", "green", "yellow",
        "purple", "orange", "black", "white"
    ],
    "hair_length": ["short", "medium", "long"],
    "face_shape": ["round", "oval", "square"],
    "glasses": [True, False],
    "hat": [True, False],
    "beard": [True, False],
    "earrings": [True, False]
}


def character_traits(character):
    """Return only facts that can be used to answer game questions."""
    traits = character.get("traits")
    if isinstance(traits, dict):
        return traits

    return {
        name: character[name]
        for name in PRACTICE_ATTRIBUTES
        if name in character
    }


def build_question_schema(characters):
    """Build each attribute's possible values from the active board."""
    schema = {}

    for character in characters:
        for name, value in character_traits(character).items():
            if not isinstance(name, str) or not name:
                continue
            if type(value) not in (str, bool, int, float):
                continue
            if isinstance(value, str) and not value.strip():
                continue

            values = schema.setdefault(name, [])
            if not any(
                type(existing) is type(value) and existing == value
                for existing in values
            ):
                values.append(value)

    return schema
